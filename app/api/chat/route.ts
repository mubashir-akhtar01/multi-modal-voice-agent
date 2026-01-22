import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenerativeAI } from '@google/generative-ai';
import { Pinecone } from '@pinecone-database/pinecone';
import OpenAI from 'openai';

// Initialize Clients (Lazy init inside handler to avoid build time errors if keys missing)
const getClients = () => {
    const googleKey = process.env.GOOGLE_API_KEY;
    const pineconeKey = process.env.PINECONE_API_KEY;
    const deepseekKey = process.env.DEEPSEEK_API_KEY;
    const moonshotKey = process.env.MOONSHOT_API_KEY;

    // Check critical keys for RAG
    if (!googleKey || !pineconeKey) {
        throw new Error('Missing Google or Pinecone API keys');
    }

    const genAI = new GoogleGenerativeAI(googleKey);
    const pinecone = new Pinecone({ apiKey: pineconeKey });

    // Optional LLM keys (graceful degradation if missing)
    const deepseek = deepseekKey ? new OpenAI({
        apiKey: deepseekKey,
        baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com',
    }) : null;

    const moonshot = moonshotKey ? new OpenAI({
        apiKey: moonshotKey,
        baseURL: process.env.MOONSHOT_BASE_URL || 'https://api.moonshot.cn/v1',
    }) : null;

    return { genAI, pinecone, deepseek, moonshot };
};

export async function POST(req: NextRequest) {
    try {
        const { query } = await req.json();
        if (!query) {
            return NextResponse.json({ error: 'Query is required' }, { status: 400 });
        }

        const { genAI, pinecone, deepseek, moonshot } = getClients();

        // 1. Embed Query
        const embeddingModel = genAI.getGenerativeModel({ model: "text-embedding-004" });
        const embeddingResult = await embeddingModel.embedContent(query);
        const queryVector = embeddingResult.embedding.values;

        // 2. Retrieve Context (RAG)
        const indexName = process.env.PINECONE_INDEX_NAME || 'virtuans-index';
        const index = pinecone.index(indexName);
        const queryResponse = await index.query({
            vector: queryVector,
            topK: 4,
            includeMetadata: true,
        });

        const contextText = queryResponse.matches
            .map(match => match.metadata?.text || '')
            .join('\n\n---\n\n');

        // 3. Construct System Prompt
        const systemPrompt = `You are a helpful assistant for Sunmarke School. 
        Answer the user's question based ONLY on the following context.
        If the answer is not in the context, say "I cannot find that information in the school's website."
        Keep your answer concise and friendly (max 3-4 sentences).

        Context:
        ${contextText}

User Question: ${query}`;

        // 4. Parallel Execution
        const promises: Record<string, Promise<string>> = {};

        // Gemini
        promises['gemini'] = (async () => {
            try {
                const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
                const result = await model.generateContent(systemPrompt);
                return result.response.text();
            } catch (e) {
                console.error("Gemini Error:", e);
                return "Gemini service unavailable.";
            }
        })();

        // DeepSeek
        promises['deepseek'] = (async () => {
            if (!deepseek) return "DeepSeek API Key missing.";
            try {
                const completion = await deepseek.chat.completions.create({
                    messages: [{ role: "user", content: systemPrompt }],
                    model: "deepseek-chat", // Check exact model name in docs
                });
                return completion.choices[0].message.content || "No response";
            } catch (e) {
                console.error("DeepSeek Error:", e);
                return "DeepSeek service unavailable.";
            }
        })();

        // Kimi (Moonshot)
        promises['kimi'] = (async () => {
            if (!moonshot) return "Moonshot API Key missing.";
            try {
                const completion = await moonshot.chat.completions.create({
                    messages: [{ role: "system", content: "You are a helpful assistant." }, { role: "user", content: systemPrompt }],
                    model: "moonshot-v1-8k",
                    temperature: 0.6
                });
                return completion.choices[0].message.content || "No response";
            } catch (e) {
                console.error("Kimi Error:", e);
                return "Kimi (Moonshot) service unavailable.";
            }
        })();

        const results = await Promise.all([promises['gemini'], promises['deepseek'], promises['kimi']]);

        return NextResponse.json({
            gemini: results[0],
            deepseek: results[1],
            kimi: results[2],
            contextUsed: contextText.substring(0, 200) + "..." // For debugging
        });

    } catch (error: any) {
        console.error('API Route Error:', error);
        return NextResponse.json({ error: error.message || 'Internal Server Error' }, { status: 500 });
    }
}
