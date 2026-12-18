"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/http";
import { RichText } from "@/components/ui/RichText";

type Msg = { me: boolean; text: string };

function Typed({ text, onTick }: { text: string; onTick: () => void }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (n >= text.length) return;
    const t = setTimeout(() => { setN(n + 4); onTick(); }, 16);
    return () => clearTimeout(t);
  }, [n, text, onTick]);
  return <RichText text={text.slice(0, n)} />;
}

export default function AssistantPage() {
  const [messages, setMessages] = useState<Msg[]>([{ me: false, text: "Hi! I'm the RepoLens assistant. Ask me about your latest report." }]);
  const [question, setQuestion] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const [scroll] = useState(() => () => end.current?.scrollIntoView({ block: "nearest" }));
  useEffect(() => { scroll(); }, [messages, busy, scroll]);

  async function ask(q: string) {
    if (!q.trim() || busy) return;
    setMessages((m) => [...m, { me: true, text: q }]); setQuestion(""); setBusy(true);
    try {
      const reportId = new URLSearchParams(window.location.search).get("report") || "";
      const d = await api<{ answer: string }>("/api/agent", { method: "POST", body: JSON.stringify({ question: q, reportId }) });
      setMessages((m) => [...m, { me: false, text: d.answer }]);
    } catch (e) { setMessages((m) => [...m, { me: false, text: e instanceof Error ? e.message : "Request failed" }]); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-head"><div><div className="eyebrow">AI agent</div><h1 className="page-title">Audit assistant.</h1><p className="subtitle">Answers come from your saved report. With an AI key it can answer free-form questions.</p></div></div>
      <section className="card chat">
        <div className="chat-log">
          {messages.map((m, i) => <div key={i} className={`bubble ${m.me ? "me" : ""}`}>{m.me ? m.text : <Typed text={m.text} onTick={scroll} />}</div>)}
          {busy && <div className="bubble">Thinking<span className="caret" /></div>}
          <div ref={end} />
        </div>
        <div className="toolbar">{["What should I fix first?", "What is my score?", "Security issues", "Did I pass the criteria?"].map((s) => <button className="btn small" key={s} onClick={() => ask(s)}>{s}</button>)}</div>
        <form className="inline-form" onSubmit={(e) => { e.preventDefault(); ask(question); }}>
          <input className="input" aria-label="Question" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Ask about your repository…" />
          <button className="btn primary" disabled={busy}>Send</button>
        </form>
      </section>
    </>
  );
}
