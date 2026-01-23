'use client';

import dynamic from 'next/dynamic';

// Import VoiceAgent as client-only to avoid hydration issues with Web Speech API
const VoiceAgent = dynamic(() => import('@/components/VoiceAgent'), {
    ssr: false,
    loading: () => (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex items-center justify-center">
            <div className="text-white text-xl">Loading Voice Agent....</div>
        </div>
    ),
});

export default function VoiceAgentWrapper() {
    return <VoiceAgent />;
}
