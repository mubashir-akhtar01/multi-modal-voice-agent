import { Pinecone } from '@pinecone-database/pinecone';
import { GoogleGenerativeAI } from '@google/generative-ai';
import * as cheerio from 'cheerio';
import { RecursiveCharacterTextSplitter } from '@langchain/textsplitters';
import dotenv from 'dotenv';


dotenv.config({ path: '.env.local' });

const PINECONE_API_KEY = process.env.PINECONE_API_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME || 'virtuans-index';
const GOOGLE_API_KEY = process.env.GOOGLE_API_KEY;

if (!PINECONE_API_KEY || !GOOGLE_API_KEY) {
    console.error('Missing API Keys in .env.local');
    process.exit(1);
}

const pc = new Pinecone({ apiKey: PINECONE_API_KEY });
const genAI = new GoogleGenerativeAI(GOOGLE_API_KEY);
const embeddingModel = genAI.getGenerativeModel({ model: "text-embedding-004" });

const TARGET_DOMAIN = 'https://www.sunmarke.com';

// Relevant paths to prioritize
const START_PATHS = [
    '/',
    '/admissions/fees-overview',
    '/admissions/admissions-process',
    '/academics/british-curriculum',
    '/school-life/facilities',
    '/about-us/contact-us'
];

async function getEmbeddings(text: string) {
    // Clean text slightly
    const cleanText = text.replace(/\n/g, ' ').substring(0, 8000); // Limit size for API
    try {
        const result = await embeddingModel.embedContent(cleanText);
        return result.embedding.values;
    } catch (e) {
        console.error('Error embedding text:', e);
        return null;
    }
}

async function scrapePage(url: string): Promise<string> {
    try {
        console.log(`Scraping: ${url}`);
        const response = await fetch(url);
        const html = await response.text();
        const $ = cheerio.load(html);

        // Remove scripts, styles, navs that might be clutter (optional, but good)
        $('script').remove();
        $('style').remove();
        $('nav').remove();
        $('footer').remove();
        $('header').remove();

        // Extract main content
        const content = $('body').text();
        // Clean up whitespace
        return content.replace(/\s+/g, ' ').trim();
    } catch (e) {
        console.error(`Failed to scrape ${url}`, e);
        return '';
    }
}

async function getLinks(url: string): Promise<string[]> {
    try {
        const response = await fetch(url);
        const html = await response.text();
        const $ = cheerio.load(html);
        const links: string[] = [];
        $('a').each((_, el) => {
            const href = $(el).attr('href');
            if (href && href.startsWith('/') && !href.startsWith('//')) {
                links.push(`${TARGET_DOMAIN}${href}`);
            } else if (href && href.startsWith(TARGET_DOMAIN)) {
                links.push(href);
            }
        });
        return [...new Set(links)]; // Dedupe
    } catch (e) {
        return [];
    }
}

async function run() {
    console.log('Starting Ingestion...');

    // 1. Initialize Index (Check if exists)
    try {
        const idx = pc.index(PINECONE_INDEX_NAME);
        // Verify stats to see if we can connect
        await idx.describeIndexStats();
    } catch (e) {
        console.log(`Index ${PINECONE_INDEX_NAME} mostly likely does not exist or error connecting. Creating...`);
        // Creating index via code can take time, usually better to ask user.
        // But for "Assessment", we can try creating.
        try {
            await pc.createIndex({
                name: PINECONE_INDEX_NAME,
                dimension: 768, // Gemini embedding-004
                metric: 'cosine',
                spec: {
                    serverless: { cloud: 'aws', region: 'us-east-1' }
                }
            });
            console.log('Index created. Waiting for initialization...');
            await new Promise(r => setTimeout(r, 10000));
        } catch (createError) {
            console.error('Failed to create index. Please ensure it exists.', createError);
        }
    }

    const index = pc.index(PINECONE_INDEX_NAME);

    // 2. Queue URLs
    let visited = new Set<string>();
    let queue = [...START_PATHS.map(p => p.startsWith('http') ? p : `${TARGET_DOMAIN}${p}`)];

    // Also discover generic links from homepage
    const homeLinks = await getLinks(TARGET_DOMAIN);
    // Filter for key sections
    const keywords = ['admission', 'fee', 'curriculum', 'year', 'facility', 'sport', 'music', 'art', 'faq'];
    const relevantLinks = homeLinks.filter(l => keywords.some(k => l.toLowerCase().includes(k)));

    queue.push(...relevantLinks);

    // Dedupe queue
    queue = [...new Set(queue)];
    console.log(`Found ${queue.length} pages to process.`);

    // 3. Process
    const splitter = new RecursiveCharacterTextSplitter({
        chunkSize: 1000,
        chunkOverlap: 200,
    });

    let totalVectors = 0;

    for (const url of queue) {
        if (visited.has(url)) continue;
        visited.add(url);

        const text = await scrapePage(url);
        if (text.length < 500) {
            console.log(`Skipping ${url}, content too short.`);
            continue;
        }

        const chunks = await splitter.createDocuments([text]);

        // Batch upsert
        const vectors = [];
        for (let i = 0; i < chunks.length; i++) {
            const chunk = chunks[i];
            const embedding = await getEmbeddings(chunk.pageContent);
            if (embedding) {
                vectors.push({
                    id: `${url}-${i}`,
                    values: embedding,
                    metadata: {
                        url: url,
                        text: chunk.pageContent
                    }
                });
            }
            // Rate limit helper
            await new Promise(r => setTimeout(r, 200));
        }

        if (vectors.length > 0) {
            // Upsert in batches of 20
            for (let j = 0; j < vectors.length; j += 20) {
                const batch = vectors.slice(j, j + 20);
                await index.upsert(batch);
                console.log(`Upserted ${batch.length} chunks from ${url}`);
                totalVectors += batch.length;
            }
        }
    }

    console.log(`Ingestion Complete. Total Vectors: ${totalVectors}`);
}

run();
