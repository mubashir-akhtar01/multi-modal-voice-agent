# Virtuans Voice Agent (Sunmarke School)

A voice-enabled AI agent that answers questions about Sunmarke School using RAG and compares responses from **Gemini**, **DeepSeek**, and **Kimi (Moonshot)**.

## Features
- **Voice Interaction**: Speak directly to the app using the Web Speech API.
- **Multi-Model Comparison**: View and hear responses from 3 leading LLMs side-by-side.
- **RAG Pipeline**: Retrieves accurate information from Sunmarke School's website using Pinecone vector search.
- **Audio Playback**: Text-to-Speech (TTS) for all generated responses.
- **Responsive Design**: Modern, glassmorphism UI built with Next.js and Tailwind CSS.

## Architecture
1.  **Ingestion Service**:
    -   Scrapes `sunmarke.com` using `cheerio`.
    -   Chunks text with `RecursiveCharacterTextSplitter`.
    -   Generates embeddings using **Gemini `text-embedding-004`**.
    -   Stores vectors in **Pinecone**.
2.  **Frontend (Next.js)**:
    -   Captures voice input via `webkitSpeechRecognition`.
    -   Sends text query to API.
    -   Displays streaming-like UI.
    -   Synthesizes speech using `speechSynthesis`.
3.  **Backend API (Next.js Server Route)**:
    -   Embeds user query (Gemini).
    -   Queries Pinecone for context.
    -   Dispatches prompts in parallel to Gemini, DeepSeek, and Kimi APIs.

## Setup Instructions

### Prerequisites
- Node.js 18+
- API Keys for: Google Gemini, Pinecone, DeepSeek, Moonshot (Kimi).

### Installation
1.  Clone the repository:
    ```bash
    git clone <repo-url>
    cd multi-modal-voice-agent
    ```
2.  Install dependencies:
    ```bash
    npm install --legacy-peer-deps
    ```
3.  Configure Environment:
    Copy `.env.example` to `.env.local` and fill in your keys:
    ```bash
    cp .env.example .env.local
    ```

### Ingestion (First Run Only)
Run the ingestion script to populate the vector database:
```bash
npx tsx scripts/ingest.ts
```
*Note: This creates the 'virtuans-index' in Pinecone if it doesn't exist and uploads parsed content.*

### Running locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

## Deployment (Vercel)
1.  Push to GitHub.
2.  Import project in Vercel.
3.  Add the Environment Variables from `.env.local` to Vercel Project Settings.
4.  Deploy.

## Estimated Costs (per 1,000 queries)
*Using Free Tiers available as of Q4 2024:*
-   **Embedding (Gemini)**: Free (within limits).
-   **Vector DB (Pinecone)**: Free (Starter Tier).
-   **Gemini Pro**: Free (up to 60 QPM).
-   **DeepSeek / Kimi**: Low cost / Free tiers available.
-   **Vercel**: Free (Hobby Tier).

**Rough Estimate for Production (Paid)**: ~$0.50 - $1.00 per 1,000 queries (depending on input token size for RAG).

## Assumptions & Limitations
-   **Voice Support**: Relies on `Web Speech API`, which works best in Chrome/Edge/Safari. Firefox support is limited.
-   **Scraping**: The ingestion script scrapes a selected list of pages. It does not crawl the entire site depth to avoid rate limits during the assessment.
