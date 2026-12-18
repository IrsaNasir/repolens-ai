"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/http";
import { Message } from "@/components/ui/Message";
import { scoreTone } from "@/components/ui/ReportView";

type Row = { _id: string; userName: string; email: string; repoUrl: string; score: number; passed: number; total: number; attempts: number; failed: string[]; serious: string[]; updatedAt: string };

export default function SubmissionsPage() {
  const [projects, setProjects] = useState<{ _id: string; name: string }[]>([]);
  const [projectId, setProjectId] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState("");
  const fail = (e: unknown) => setError(e instanceof Error ? e.message : "Could not load");
  useEffect(() => {
    api<{ items: { _id: string; name: string }[] }>("/api/projects").then((d) => {
      setProjects(d.items);
      setProjectId(new URLSearchParams(window.location.search).get("project") || d.items[0]?._id || "");
    }).catch(fail);
  }, []);
  useEffect(() => { if (projectId) { setError(""); api<{ items: Row[] }>(`/api/submissions?projectId=${projectId}`).then((d) => setRows(d.items)).catch(fail); } }, [projectId]);

  function downloadCsv() {
    const cell = (v: unknown) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const lines = [["Name", "Email", "Repository", "Score", "Criteria passed", "Attempts", "Failed criteria"], ...rows.map((r) => [r.userName, r.email, r.repoUrl, r.score, `${r.passed}/${r.total}`, r.attempts, r.failed.join("; ")])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([lines.map((l) => l.map(cell).join(",")).join("\n")], { type: "text/csv" }));
    a.download = "submissions-report.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }
  const average = rows.length ? Math.round(rows.reduce((s, r) => s + r.score, 0) / rows.length) : 0;
  const common = Object.entries(rows.flatMap((r) => [...new Set(r.serious)]).reduce<Record<string, number>>((m, t) => ({ ...m, [t]: (m[t] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);

  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Admin report</div><h1 className="page-title">All submitted repositories.</h1></div>
        <div className="toolbar"><button className="btn" onClick={downloadCsv} disabled={!rows.length}>Download CSV</button><button className="btn primary" onClick={() => window.print()}>Print / Save PDF</button></div></div>
      {error && <Message error>{error}</Message>}
      <select className="select gap-bottom" aria-label="Project" value={projectId} onChange={(e) => setProjectId(e.target.value)}>
        {projects.map((p) => <option key={p._id} value={p._id}>{p.name}</option>)}
      </select>
      <div className="grid stats">
        {[["Submissions", rows.length], ["Average score", rows.length ? average : "—"], ["Top score", rows[0]?.score ?? "—"], ["Passed all criteria", rows.filter((r) => r.passed === r.total).length]].map(([l, v]) => <div className="card" key={l}><div className="stat-label">{l}</div><div className="stat-value">{v}</div></div>)}
      </div>
      <div className="table-wrap card"><table><thead><tr><th>Rank</th><th>Student</th><th>Repository</th><th>Score</th><th>Criteria</th><th>Attempts</th><th>Failed</th></tr></thead>
        <tbody>{rows.map((r, i) => <tr key={r._id}><td>{i + 1}</td><td>{r.userName}<div className="small-text">{r.email}</div></td><td><Link href={r.repoUrl} target="_blank">{r.repoUrl.replace("https://github.com/", "")}</Link></td><td><span className={`pill ${scoreTone(r.score)}`}>{r.score}</span></td><td>{r.passed}/{r.total}</td><td>{r.attempts}</td><td>{r.failed.join(", ") || "—"}</td></tr>)}</tbody></table>
        {!rows.length && <div className="empty">No submissions yet.</div>}</div>
      {!!common.length && <section className="card gap-top"><div className="card-title">Most common serious problems</div>{common.map(([t, n]) => <div className="finding row-between" key={t}><span className="finding-title">{t}</span><span className="pill">{n} repo(s)</span></div>)}</section>}
    </>
  );
}
