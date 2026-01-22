'use client';

import { useState, useEffect, useRef } from 'react';
import { Mic, MicOff, Square, Loader2, Volume2 } from 'lucide-react';
import { motion } from 'framer-motion';

// Types for responses
interface Responses {
    gemini: string;
    deepseek: string;
    kimi: string;
}

// Helper to reliably use SpeechRecognition
const useSpeechRecognition = () => {
    const [isListening, setIsListening] = useState(false);
    const [transcript, setTranscript] = useState('');
    const recognitionRef = useRef<any>(null);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
            if (SpeechRecognition) {
                const recognition = new SpeechRecognition();
                recognition.continuous = false;
                recognition.interimResults = false;
                recognition.lang = 'en-US';

                recognition.onstart = () => setIsListening(true);
                recognition.onend = () => setIsListening(false);
                recognition.onresult = (event: any) => {
                    const finalTranscript = event.results[0][0].transcript;
                    setTranscript(finalTranscript);
                };

                recognitionRef.current = recognition;
            }
        }
    }, []);

    const start = () => {
        setTranscript('');
        recognitionRef.current?.start();
    };

    const stop = () => {
        recognitionRef.current?.stop();
    };

    return { isListening, transcript, start, stop, setTranscript };
};

export default function VoiceAgent() {
    const { isListening, transcript, start, stop, setTranscript } = useSpeechRecognition();
    const [query, setQuery] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const [responses, setResponses] = useState<Responses | null>(null);
    const [speakingModel, setSpeakingModel] = useState<string | null>(null);

    // Sync transcript to query input
    useEffect(() => {
        if (transcript) {
            setQuery(transcript);
            handleSearch(transcript);
        }
    }, [transcript]);

    const handleSearch = async (text: string) => {
        if (!text.trim()) return;

        setIsLoading(true);
        setResponses(null); // Clear previous

        try {
            const res = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query: text }),
            });
            const data = await res.json();
            setResponses(data);

            // Auto-speak Gemini result (optional, or just wait for user)
            speak(data.gemini, 'gemini');
        } catch (error) {
            console.error(error);
            setResponses({
                gemini: "Error fetching response.",
                deepseek: "Error fetching response.",
                kimi: "Error fetching response."
            });
        } finally {
            setIsLoading(false);
        }
    };

    const speak = (text: string, modelId: string) => {
        if (speakingModel === modelId) {
            window.speechSynthesis.cancel();
            setSpeakingModel(null);
            return;
        }

        window.speechSynthesis.cancel(); // Stop others
        const utterance = new SpeechSynthesisUtterance(text);

        // Try to pick different voices if available (Chrome)
        const voices = window.speechSynthesis.getVoices();
        if (modelId === 'gemini') utterance.voice = voices.find(v => v.name.includes('Google US English')) || null;
        if (modelId === 'deepseek') utterance.voice = voices.find(v => v.name.includes('Microsoft')) || null;

        utterance.onstart = () => setSpeakingModel(modelId);
        utterance.onend = () => setSpeakingModel(null);

        window.speechSynthesis.speak(utterance);
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 text-white p-6 md:p-12 font-sans">
            <div className="max-w-7xl mx-auto space-y-12">

                {/* Header */}
                <div className="text-center space-y-4">
                    <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-cyan-400 to-purple-400">
                        Virtuans Voice Agent
                    </h1>
                    <p className="text-slate-400 text-lg max-w-2xl mx-auto">
                        Ask about <span className="text-cyan-300 font-semibold">Sunmarke School</span>.
                        Compare answers from Gemini, DeepSeek, and Kimi AI.
                    </p>
                </div>

                {/* Voice Interaction Zone */}
                <div className="flex flex-col items-center justify-center space-y-6">
                    <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={isListening ? stop : start}
                        className={`relative z-10 p-8 rounded-full shadow-2xl transition-all duration-300 ${isListening
                            ? 'bg-red-500 shadow-red-500/50'
                            : 'bg-indigo-600 hover:bg-indigo-500 shadow-indigo-500/50'
                            }`}
                    >
                        {isListening ? <MicOff size={40} /> : <Mic size={40} />}
                        {isListening && (
                            <span className="absolute inset-0 rounded-full animate-ping bg-red-400 opacity-75"></span>
                        )}
                    </motion.button>

                    <div className="text-center h-8">
                        {isListening ? (
                            <span className="text-red-400 animate-pulse font-mono">Listening...</span>
                        ) : query ? (
                            <span className="text-slate-300 italic">"{query}"</span>
                        ) : (
                            <span className="text-slate-500">Tap microphone to speak</span>
                        )}
                    </div>
                </div>

                {/* Results Grid */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
                    {/* Gemini */}
                    <ModelCard
                        name="Gemini Pro"
                        provider="Google"
                        color="border-blue-500"
                        bg="bg-blue-500/10"
                        icon={<span className="text-2xl">♊</span>}
                        content={responses?.gemini}
                        loading={isLoading}
                        speaking={speakingModel === 'gemini'}
                        onPlay={() => responses?.gemini && speak(responses.gemini, 'gemini')}
                    />

                    {/* Kimi */}
                    <ModelCard
                        name="Kimi (Moonshot)"
                        provider="Moonshot AI"
                        color="border-purple-500"
                        bg="bg-purple-500/10"
                        icon={<span className="text-2xl">🌙</span>}
                        content={responses?.kimi}
                        loading={isLoading}
                        speaking={speakingModel === 'kimi'}
                        onPlay={() => responses?.kimi && speak(responses.kimi, 'kimi')}
                    />

                    {/* DeepSeek */}
                    <ModelCard
                        name="DeepSeek"
                        provider="DeepSeek"
                        color="border-cyan-500"
                        bg="bg-cyan-500/10"
                        icon={<span className="text-2xl">🐳</span>}
                        content={responses?.deepseek}
                        loading={isLoading}
                        speaking={speakingModel === 'deepseek'}
                        onPlay={() => responses?.deepseek && speak(responses.deepseek, 'deepseek')}
                    />
                </div>

                {/* Footer / Debug */}
                <div className="text-center text-slate-600 text-sm pt-12">
                    Powered by Next.js, LangChain, and Vercel.
                </div>
            </div>
        </div>
    );
}

function ModelCard({ name, provider, color, bg, icon, content, loading, speaking, onPlay }: any) {
    return (
        <div className={`relative flex flex-col h-full p-6 rounded-2xl border ${color} ${bg} backdrop-blur-sm shadow-xl transition-all`}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center space-x-3">
                    <div className="p-2 bg-white/10 rounded-lg">{icon}</div>
                    <div>
                        <h3 className="font-bold text-lg text-white">{name}</h3>
                        <p className="text-xs text-slate-400">{provider}</p>
                    </div>
                </div>
                {content && !loading && (
                    <button
                        onClick={onPlay}
                        className={`p-2 rounded-full transition-colors ${speaking ? 'bg-red-500 text-white' : 'bg-white/10 hover:bg-white/20 text-indigo-300'}`}
                    >
                        {speaking ? <Square size={18} fill="currentColor" /> : <Volume2 size={18} />}
                    </button>
                )}
            </div>

            {/* Content Area */}
            <div className="flex-grow min-h-[200px]">
                {loading ? (
                    <div className="flex items-center justify-center h-full space-x-2 text-slate-400">
                        <Loader2 className="animate-spin" size={20} />
                        <span>Generating...</span>
                    </div>
                ) : content ? (
                    <div className="text-slate-200 leading-relaxed text-sm whitespace-pre-wrap">
                        {content}
                    </div>
                ) : (
                    <div className="flex items-center justify-center h-full text-slate-500 text-sm italic">
                        Waiting for query...
                    </div>
                )}
            </div>
        </div>
    );
}
