import VoiceAgentWrapper from '@/components/VoiceAgentWrapper';
import { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Virtuans Voice Agent | Sunmarke School Assistant',
  description: 'AI-powered voice agent comparing Gemini, Kimi, and DeepSeek responses.',
};

export default function Home() {
  return (
    <main>
      <VoiceAgentWrapper />
    </main>
  );
}
