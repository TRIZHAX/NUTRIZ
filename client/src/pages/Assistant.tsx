import { Link } from 'react-router-dom';
import { Bot, Settings } from 'lucide-react';
import Chat from '../components/Chat';
import { PageTitle, Panel } from '../components/ui';
import { useAi } from '../context/AiContext';
import { PROVIDERS } from '../services/ai';

export default function Assistant() {
  const { creds, connected } = useAi();
  return (
    <>
      <PageTitle title="AI Assistant" sub="Chat history lasts for this session only. AI answers can be wrong; check important advice with a professional." />
      <Panel title={connected ? `${PROVIDERS[creds.provider].label} · ${creds.model}` : 'AI Nutrition Assistant'} icon={Bot} actions={<Link to="/ai-settings" className="btn-ghost"><Settings size={15} />API settings</Link>}>
        <Chat />
      </Panel>
    </>
  );
}
