import { Instagram, MessageCircle, Send, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { OFFICIAL_INSTAGRAM_URL } from '../data/verifiedAudit';

interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
}

interface VirtualAssistantWidgetProps {
  brandName: string;
  instagramHandle: string;
  whatsappUrl: string;
  whatsappNumber: string;
  region: string;
}

const ASSISTANT_AVATAR = '/src/assets/images/assistant_camila_portrait_1796334056526.jpg';

const QUICK_PROMPTS = [
  'Quais tipos de imóveis vocês atendem?',
  'Como falar no WhatsApp?',
  'Onde acompanhar as novidades no Instagram?',
];

export function VirtualAssistantWidget({
  brandName,
  instagramHandle,
  whatsappUrl,
  whatsappNumber,
  region,
}: VirtualAssistantWidgetProps) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Olá! Sou a Camila, do atendimento da ${brandName}. Posso tirar dúvidas rápidas sobre nossa atuação em ${region} ou encaminhar você para nossos canais oficiais.`,
    },
  ]);

  const sendQuestion = async (question: string) => {
    const trimmed = question.trim();
    if (!trimmed || loading) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      sender: 'user',
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = (await res.json()) as { reply?: string };
      const replyText =
        data.reply ||
        `Você pode falar com nossa equipe pelo WhatsApp ${whatsappNumber} ou acompanhar ${instagramHandle}.`;
      setMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, sender: 'assistant', text: replyText },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          sender: 'assistant',
          text: `Fale diretamente pelo WhatsApp ${whatsappNumber} ou acesse nosso Instagram oficial ${instagramHandle}.`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="fixed bottom-5 left-5 z-40">
      {open && (
        <div
          className="mb-3 w-[calc(100vw-2.5rem)] max-w-[360px] bg-white border border-neutral-200 rounded-3xl shadow-[0_24px_60px_-15px_rgba(10,11,14,0.32)] overflow-hidden flex flex-col"
          role="dialog"
          aria-label="Atendimento Virtual Camila"
        >
          {/* Header with humanized photo & name */}
          <div className="bg-[#0A0B0E] text-white px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={ASSISTANT_AVATAR}
                alt="Camila — Atendimento Família Brasileiro"
                className="w-10 h-10 rounded-full object-cover border border-[#C8A24B] shrink-0"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">Camila</p>
                <p className="text-[11px] text-[#DFB960] truncate">
                  Atendimento · {brandName}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Fechar atendimento"
              className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages */}
          <div className="p-4 space-y-3 max-h-72 overflow-y-auto bg-[#F8F6F1]">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    msg.sender === 'user'
                      ? 'bg-[#0A0B0E] text-white rounded-br-sm'
                      : 'bg-white border border-neutral-200 text-[#141418] rounded-bl-sm'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            ))}

            {loading && (
              <div className="text-[11px] text-neutral-500 px-1">Camila está respondendo...</div>
            )}

            {/* Quick suggestions */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => void sendQuestion(q)}
                  className="px-3 py-1.5 text-[11px] font-medium bg-white border border-neutral-200 text-[#141418] rounded-full hover:border-[#C8A24B] transition-colors text-left"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Social Links Strip */}
          <div className="px-4 py-2.5 bg-white border-t border-neutral-200 flex items-center gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#25D366] text-white text-[11px] font-semibold hover:opacity-95 transition-opacity"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <a
              href={OFFICIAL_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-full bg-[#0A0B0E] text-white text-[11px] font-semibold hover:bg-neutral-800 transition-colors"
            >
              <Instagram className="w-3.5 h-3.5 text-[#DFB960]" />
              Instagram
            </a>
          </div>

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="p-3 bg-white border-t border-neutral-200 flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={300}
              placeholder="Pergunte sobre Itupeva, imóveis..."
              className="flex-1 px-3.5 py-2 text-xs border border-neutral-300 rounded-full focus:outline-none focus:ring-2 focus:ring-[#C8A24B]"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Enviar pergunta"
              className="w-9 h-9 rounded-full bg-[#0A0B0E] text-white flex items-center justify-center hover:bg-neutral-800 disabled:opacity-50 transition-colors shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Floating Left Pill Trigger */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={open ? 'Fechar assistente virtual Camila' : 'Conversar com Camila'}
        className="group flex items-center gap-2.5 pl-1.5 pr-4 py-1.5 rounded-full bg-[#0A0B0E] text-white border border-[#C8A24B]/60 shadow-[0_12px_30px_-8px_rgba(10,11,14,0.45)] transition-transform duration-200 hover:-translate-y-0.5 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8A24B]"
      >
        <img
          src={ASSISTANT_AVATAR}
          alt="Camila"
          className="w-9 h-9 rounded-full object-cover border border-[#DFB960] shrink-0"
        />
        <span className="text-left leading-tight">
          <span className="block text-xs font-semibold text-white whitespace-nowrap">
            Camila
          </span>
          <span className="block text-[10px] text-[#DFB960] whitespace-nowrap">
            Atendimento
          </span>
        </span>
      </button>
    </div>
  );
}
