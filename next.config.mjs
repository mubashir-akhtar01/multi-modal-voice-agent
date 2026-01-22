/** @type {import('next').NextConfig} */
const nextConfig = {
    // Vercel deployment optimizations
    experimental: {
        serverActions: {
            bodySizeLimit: '2mb',
        },
    },
};

export default nextConfig;
