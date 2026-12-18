"use client";
import { useState } from "react";
import Link from "next/link";
import { runAnalysis } from "@/lib/analyze-client";
import { Message } from "@/components/ui/Message";
import { AgentTerminal } from "@/components/ui/AgentTerminal";
import { ReportView, type Report } from "@/components/ui/ReportView";
import { Typewriter } from "@/components/ui/Typewriter";

export default function RepositoriesPage() {
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [logs, setLogs] = useState<string[]>([]);
  const [report, setReport] = useState<Report | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setLogs([]); setReport(null);
    try { setReport(await runAnalysis({ url }, (m) => setLogs((l) => [...l, m]))); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not analyze URL"); }
    finally { setBusy(false); }
  }

  return (
    <>
      <div className="page-head"><div>
        <div className="eyebrow">Repository analyzer</div>
        <h1 className="page-title">Inspect <Typewriter phrases={["any GitHub repository.", "code quality.", "security risks.", "your README."]} /></h1>
        <p className="subtitle">Paste a public repository URL. The agent downloads the real source code and builds the report from what it finds.</p>
      </div></div>
      <section className="card">
        {error && <Message error>{error}</Message>}
        <form className="inline-form" onSubmit={submit}>
          <input className="input" type="url" required aria-label="Repository URL" placeholder="https://github.com/owner/repository" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn primary" disabled={busy}>{busy ? "Analyzing…" : "Analyze"}</button>
        </form>
        <p className="small-text">Other website URLs get a limited HTML check only.</p>
        {!!logs.length && <AgentTerminal lines={logs} busy={busy} />}
      </section>
      {report && <section className="card report-detail gap-top">
        <ReportView report={report} />
        <div className="toolbar gap-top"><Link className="btn" href={`/reports?id=${report._id}`}>Open in reports</Link><Link className="btn" href={`/assistant?report=${report._id}`}>Ask the assistant</Link></div>
      </section>}
    </>
  );
}
