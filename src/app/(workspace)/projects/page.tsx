"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/http";
import { runAnalysis } from "@/lib/analyze-client";
import { CHECKS, type Criteria } from "@/lib/criteria";
import { Message } from "@/components/ui/Message";
import { AgentTerminal } from "@/components/ui/AgentTerminal";
import { ReportView, type Report } from "@/components/ui/ReportView";
import { useAccount } from "@/components/providers/useAccount";

type Project = { _id: string; name: string; description: string; criteria: Criteria; submission: null | { repoUrl: string; score: number; attempts: number; passed: number; total: number } };
const EMPTY = { id: "", name: "", description: "", minScore: 60, checks: ["readme", "noSecrets"], mustInclude: "" };

export default function ProjectsPage() {
  const account = useAccount();
  const [items, setItems] = useState<Project[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState("");
  const [active, setActive] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Something went wrong");
  const load = () => api<{ items: Project[] }>("/api/projects").then((d) => setItems(d.items)).catch(fail);
  useEffect(() => { load(); }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault(); setError("");
    try {
      await api("/api/projects", { method: form.id ? "PATCH" : "POST", body: JSON.stringify(form) });
      setForm(EMPTY); load();
    } catch (err) { fail(err); }
  }
  async function remove(id: string) {
    if (!confirm("Delete this project and all its submissions?")) return;
    try { await api("/api/projects", { method: "DELETE", body: JSON.stringify({ id }) }); load(); } catch (err) { fail(err); }
  }
  async function run(projectId: string, submit: boolean) {
    setBusy(true); setError(""); setLogs([]); setReport(null); setSubmitted(false);
    try {
      setReport(await runAnalysis({ url, projectId, submit }, (m) => setLogs((l) => [...l, m])));
      if (submit) { setSubmitted(true); load(); }
    } catch (err) { fail(err); }
    finally { setBusy(false); }
  }
  const toggle = (key: string) => setForm((f) => ({ ...f, checks: f.checks.includes(key) ? f.checks.filter((k) => k !== key) : [...f.checks, key] }));
  const isAdmin = account?.role === "admin";

  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Projects</div><h1 className="page-title">{isAdmin ? "Manage projects and criteria." : "Submit your repository."}</h1>
        <p className="subtitle">Check your repository first, fix what the agent reports, then submit. You can re-submit any time.</p></div></div>
      {error && <Message error>{error}</Message>}
      {isAdmin && (
        <section className="card gap-bottom">
          <div className="card-title">{form.id ? "Edit project" : "New project"}</div>
          <form className="form gap-top" onSubmit={save}>
            <div className="field"><label>Project name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="field"><label>Instructions for students</label><textarea className="textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
            <div className="field"><label>Criteria checked for every repository</label>
              <div className="check-grid">{Object.entries(CHECKS).map(([k, label]) => <label key={k} className="check"><input type="checkbox" checked={form.checks.includes(k)} onChange={() => toggle(k)} /> {label}</label>)}</div></div>
            <div className="field"><label>Minimum score (0 to 100)</label><input className="input" type="number" min={0} max={100} value={form.minScore} onChange={(e) => setForm({ ...form, minScore: Number(e.target.value) })} /></div>
            <div className="field"><label>Required files or folders (comma separated)</label><input className="input" placeholder="Dockerfile, src/app" value={form.mustInclude} onChange={(e) => setForm({ ...form, mustInclude: e.target.value })} /></div>
            <div className="toolbar"><button className="btn primary">{form.id ? "Save changes" : "Create project"}</button>{form.id && <button type="button" className="btn" onClick={() => setForm(EMPTY)}>Cancel</button>}</div>
          </form>
        </section>
      )}
      {!items.length && <div className="card empty">No projects yet.{!isAdmin && " Your admin has not created one."}</div>}
      {items.map((p) => (
        <section className="card gap-bottom" key={p._id}>
          <div className="row-between"><b className="card-title">{p.name}</b>{p.submission && <span className="pill">Submitted · {p.submission.score}/100 · attempt {p.submission.attempts}</span>}</div>
          <p className="finding-desc">{p.description}</p>
          <div className="tag">Criteria: {[...p.criteria.checks.map((k) => CHECKS[k]), p.criteria.minScore ? `score ≥ ${p.criteria.minScore}` : "", p.criteria.mustInclude].filter(Boolean).join(" · ") || "none"}</div>
          <div className="toolbar gap-top">
            <button className="btn primary" onClick={() => { setActive(active === p._id ? "" : p._id); setUrl(p.submission?.repoUrl || ""); setLogs([]); setReport(null); setSubmitted(false); }} disabled={busy}>{p.submission ? "Re-submit" : "Submit repository"}</button>
            {isAdmin && <><Link className="btn" href={`/submissions?project=${p._id}`}>All submissions</Link>
              <button className="btn" onClick={() => { setForm({ id: p._id, name: p.name, description: p.description, ...p.criteria }); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Update</button>
              <button className="btn danger" onClick={() => remove(p._id)}>Delete</button></>}
          </div>
          {active === p._id && (
            <div className="gap-top">
              <input className="input" type="url" placeholder="https://github.com/owner/repository" aria-label="Repository URL" value={url} onChange={(e) => setUrl(e.target.value)} />
              <div className="toolbar gap-top">
                <button className="btn" disabled={busy || !url} onClick={() => run(p._id, false)}>1. Check before submitting</button>
                <button className="btn primary" disabled={busy || !url} onClick={() => run(p._id, true)}>2. Submit</button>
              </div>
              {!!logs.length && <AgentTerminal lines={logs} busy={busy} />}
              {report && <div className="gap-top report-detail">
                <Message error={report.criteria?.some((c) => !c.passed)}>{report.criteria?.every((c) => c.passed) ? "All criteria passed." : "Some criteria failed. Fix them, push to GitHub and check again."}{submitted ? " Your submission is saved." : ""}</Message>
                <ReportView report={report} /></div>}
            </div>
          )}
        </section>
      ))}
    </>
  );
}
