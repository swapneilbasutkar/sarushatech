import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, Loader2, MessageCircle, MessageSquareText, Send, X } from "lucide-react";
import { useSite } from "@/context/SiteContext";
import { QuoteForm } from "@/components/site/QuoteForm";
import { AFTER_AI, getReply, streamChat, waLink, welcome } from "./chatEngine";

const sessionKey = "sarusha_chat_session";
export const getSession = () => {
  let id = localStorage.getItem(sessionKey);
  if (!id) {
    id = window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    localStorage.setItem(sessionKey, id);
  }
  return id;
};

const BotMessage = ({ m, onAction, idx }) => (
  <div className="max-w-[92%] space-y-2.5">
    <div className="whitespace-pre-line rounded-lg rounded-tl-sm bg-white px-3.5 py-2.5 text-sm leading-relaxed text-[#0B0F17] shadow-[0_1px_0_rgba(11,15,23,0.06)]" data-testid={m.ai ? "chat-ai-message" : undefined}>
      {m.text || <Loader2 className="h-4 w-4 animate-spin text-[#556070]" />}
    </div>
    {m.list && (
      <ul className="divide-y divide-[#0B0F17]/10 rounded-lg border border-[#0B0F17]/10 bg-white text-sm">
        {m.list.map((l) => (
          <li key={l.title} className="px-3.5 py-2"><p className="font-medium">{l.title}</p>{l.sub && <p className="text-xs text-[#556070]">{l.sub}</p>}</li>
        ))}
      </ul>
    )}
    {m.productLink && <Link to={m.productLink} className="inline-flex items-center gap-1 text-sm font-medium text-[#C92A37] hover:underline">See full category <ArrowUpRight className="h-3.5 w-3.5" /></Link>}
    {m.links && (
      <div className="flex flex-col gap-1.5">
        {m.links.map((l) => (
          <a key={l.href} href={l.href} target={l.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="rounded-md border border-[#0B0F17]/15 bg-white px-3 py-2 text-sm font-medium hover:border-[#E63946]">{l.label}</a>
        ))}
      </div>
    )}
    {m.quote && (
      <div className="rounded-lg border border-[#0B0F17]/10 bg-white p-3.5">
        <QuoteForm compact source="chat" initial={m.quote} extra={m.lead ? { chat_session_id: getSession() } : {}} idPrefix={`chat-quote-form-${idx}`} />
      </div>
    )}
    {m.actions && (
      <div className="flex flex-wrap gap-1.5">
        {m.actions.map((a) => (
          <button key={a.intent} onClick={() => onAction(a)} data-testid={`chat-action-${a.intent.replace(":", "-")}`} className="rounded-full border border-[#0B0F17]/20 bg-transparent px-3 py-1.5 text-xs font-medium text-[#0B0F17] transition-colors hover:border-[#E63946] hover:bg-[#E63946] hover:text-white">
            {a.label}
          </button>
        ))}
      </div>
    )}
  </div>
);

export const ChatWidget = () => {
  const { categories } = useSite();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState(() => [welcome()]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, open]);

  const ask = async (payload, label) => {
    setMessages((ms) => [...ms, { from: "user", text: label }]);
    const reply = await getReply(payload, categories, messages);
    setMessages((ms) => [...ms, reply]);
  };

  const patchLast = (fn) => setMessages((ms) => [...ms.slice(0, -1), fn(ms[ms.length - 1])]);

  const askAI = async (text) => {
    setBusy(true);
    setMessages((ms) => [...ms, { from: "user", text, typed: true }, { from: "bot", ai: true, text: "" }]);
    try {
      await streamChat({ sessionId: getSession(), message: text, onDelta: (d) => patchLast((m) => ({ ...m, text: m.text + d })) });
      patchLast((m) => ({ ...m, actions: AFTER_AI }));
    } catch (err) {
      patchLast((m) => ({ ...m, text: err.message, actions: AFTER_AI }));
    } finally {
      setBusy(false);
    }
  };

  const send = (e) => {
    e.preventDefault();
    const t = input.trim();
    if (!t || busy) return;
    setInput("");
    askAI(t);
  };

  return (
    <>
      {open && (
        <div data-testid="floating-ai-assistant-window" className="fixed inset-x-2 bottom-24 z-[60] flex h-[72vh] flex-col overflow-hidden rounded-xl border border-[#0B0F17]/10 bg-[#EDECE7] shadow-[0_30px_80px_-20px_rgba(11,15,23,0.45)] sm:inset-x-auto sm:right-6 sm:w-[390px] lg:bottom-24 lg:h-[600px]">
          <div className="flex items-center justify-between bg-[#0B0F17] px-4 py-3.5 text-white">
            <div>
              <p className="font-display text-base font-semibold">Sarusha Assistant</p>
              <p className="flex items-center gap-1.5 font-mono text-[11px] text-zinc-400"><span className="status-dot h-1.5 w-1.5 rounded-full bg-emerald-400" />AI assistant · online</p>
            </div>
            <div className="flex items-center gap-1">
              <a href={waLink(messages)} target="_blank" rel="noreferrer" data-testid="chat-whatsapp-button" className="flex items-center gap-1.5 rounded-full bg-[#25D366] px-3 py-1.5 text-xs font-semibold text-[#0B0F17] transition-transform hover:-translate-y-px">
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
              </a>
              <button onClick={() => setOpen(false)} data-testid="chat-close-button" aria-label="Close chat" className="rounded-full p-1.5 hover:bg-white/10"><X className="h-4 w-4" /></button>
            </div>
          </div>
          <div data-lenis-prevent className="flex-1 space-y-4 overflow-y-auto px-3.5 py-4">
            {messages.map((m, i) =>
              m.from === "user" ? (
                <div key={i} className="ml-auto max-w-[80%] rounded-lg rounded-tr-sm bg-[#0B0F17] px-3.5 py-2 text-sm text-white">{m.text}</div>
              ) : (
                <BotMessage key={i} m={m} idx={i} onAction={(a) => ask({ intent: a.intent }, a.label)} />
              )
            )}
            <div ref={endRef} />
          </div>
          <form onSubmit={send} className="flex gap-2 border-t border-[#0B0F17]/10 bg-white p-2.5">
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} data-testid="ai-chat-message-input" placeholder="Ask anything, e.g. best firewall for 50 users" className="flex-1 rounded-full bg-[#F4F3EF] px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#E63946]/20" />
            <button type="submit" disabled={busy} data-testid="ai-chat-send-button" aria-label="Send" className="grid h-10 w-10 place-items-center rounded-full bg-[#E63946] text-white transition-colors hover:bg-[#C92A37] disabled:opacity-60">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}</button>
          </form>
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        data-testid="floating-ai-assistant-trigger"
        aria-label="Open chat assistant"
        className="fixed bottom-3 right-3 z-[60] flex h-14 items-center gap-2 rounded-full bg-[#0B0F17] px-4 text-white shadow-[0_14px_40px_-10px_rgba(11,15,23,0.6)] transition-[transform,background-color] duration-200 hover:-translate-y-0.5 hover:bg-[#E63946] lg:bottom-6 lg:right-6 lg:px-5"
      >
        {open ? <X className="h-5 w-5" /> : <MessageSquareText className="h-5 w-5" />}
        <span className="hidden text-sm font-semibold lg:inline">{open ? "Close" : "Ask Sarusha"}</span>
      </button>
    </>
  );
};
