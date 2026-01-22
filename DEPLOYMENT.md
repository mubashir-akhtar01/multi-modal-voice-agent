# Vercel Deployment Guide

## Step 1: Push Latest Changes to GitHub

First, commit and push the new Vercel configuration files:

```bash
git add .
git commit -m "Add Vercel deployment configuration"
git push origin master
```

## Step 2: Deploy on Vercel

### Option A: Using Vercel Dashboard (Recommended)

1. Go to [vercel.com](https://vercel.com) and sign in with GitHub
2. Click **"Add New Project"**
3. Import your repository: `mubashir-akhtar01/multi-modal-voice-agent`
4. Vercel will auto-detect Next.js settings
5. **IMPORTANT**: Before clicking Deploy, add Environment Variables

### Environment Variables to Add:

Click **"Environment Variables"** and add these:

| Name | Value |
|------|-------|
| `GOOGLE_API_KEY` | Your Gemini API key |
| `PINECONE_API_KEY` | Your Pinecone API key |
| `PINECONE_INDEX_NAME` | `virtuans-index` |
| `DEEPSEEK_API_KEY` | Your DeepSeek API key |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` |
| `MOONSHOT_API_KEY` | Your Moonshot API key |
| `MOONSHOT_BASE_URL` | `https://api.moonshot.cn/v1` |

6. Click **"Deploy"**

### Option B: Using Vercel CLI

```bash
# Install Vercel CLI
npm i -g vercel

# Login
vercel login

# Deploy
vercel

# Follow prompts and add environment variables when asked
```

## Step 3: After Deployment

1. **Run Ingestion**: You'll need to run the ingestion script locally first (Vercel deployment won't have the data yet)
   ```bash
   npx tsx scripts/ingest.ts
   ```

2. **Test the Live App**: Visit your Vercel URL and test voice interaction

## Important Notes

- The ingestion script runs locally, not on Vercel
- Make sure your Pinecone index is accessible from Vercel's servers
- Voice features require HTTPS (Vercel provides this automatically)
- Browser compatibility: Works best in Chrome/Edge

## Troubleshooting

If build fails:
- Check that all environment variables are set
- Verify the build logs in Vercel dashboard
- Ensure `--legacy-peer-deps` is in `vercel.json`
