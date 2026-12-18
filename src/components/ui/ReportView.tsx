"use client";
import { useState } from "react";
import { RichText } from "./RichText";
import { downloadReportPdf } from "@/lib/report-pdf";

export type Finding = { severity: string; area?: string; category: string; title: string; description: string; recommendation: string; file?: string; line?: number; count?: number };
export type Report = {
  _id: string; kind: string; inputUrl: string; score: number | null; summary: string; projectName?: string | null;
  categories?: { key: string; label: string; score: number | null; note: string }[];
  criteria?: { label: string; passed: boolean; hint: string }[];
  findings: Finding[]; metrics: Record<string, unknown>; aiReview: string | null; createdAt: string;
};
export const tone = (s: string) => (s === "critical" || s === "high" ? "bad" : s === "medium" ? "warn" : "");
export const scoreTone = (n: number) => (n >= 80 ? "good" : n >= 55 ? "warn" : "bad");
const RANK = ["critical", "high", "medium", "low", "info"];

export function FindingItem({ f }: { f: Finding }) {
  return (
    <article className="finding">
      <div className="row-between"><b className="finding-title">{f.title}</b><span className={`pill ${tone(f.severity)}`}>{f.severity}</span></div>
      <div className="tag">{f.category}{f.file && <> · <code>{f.file}{f.line ? `:${f.line}` : ""}</code></>}{(f.count || 0) > 1 && ` · ${f.count} matches`}</div>
      <p className="finding-desc">{f.description}</p>
      <p className="finding-desc"><b>Suggested fix:</b> {f.recommendation}</p>
    </article>
  );
}

export function ReportView({ report }: { report: Report }) {
  const [area, setArea] = useState<string | null>(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  async function pdf() {
    setPdfBusy(true);
    try { await downloadReportPdf(report); } catch { alert("Could not create the PDF. Please try again."); } finally { setPdfBusy(false); }
  }
  const findings = [...report.findings].filter((f) => !area || f.area === area).sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity));
  return (
    <>
      <div className="row-between">
        <div><b className="repo-name">{report.inputUrl}</b>{report.projectName && <div className="tag">Project: {report.projectName}</div>}</div>
        {report.score !== null && <div className={`score-ring ${scoreTone(report.score)}`} style={{ ["--p" as string]: report.score }}><span>{report.score}</span></div>}
      </div>
      <p className="finding-desc">{report.summary}</p>
      <button type="button" className="btn" onClick={pdf} disabled={pdfBusy}>{pdfBusy ? "Creating PDF..." : "Download PDF"}</button>
      {!!report.criteria?.length && (
        <><h3 className="card-title section-title">Project criteria</h3>
          {report.criteria.map((c) => <div className="finding" key={c.label}><div className="finding-title">{c.passed ? "✅" : "❌"} {c.label}</div>{!c.passed && <p className="finding-desc">{c.hint}</p>}</div>)}</>
      )}
      {!!report.categories?.length && (
        <><h3 className="card-title section-title">Category scores <span className="small-text">(select one to filter)</span></h3>
          <div className="category-grid">
            {report.categories.map((c) => (
              <button type="button" key={c.key} className={`category ${area === c.key ? "active" : ""}`} onClick={() => setArea(area === c.key ? null : c.key)}>
                <span>{c.label}</span><b>{c.score ?? "N/A"}</b>
                <div className="bar-track"><div className={`bar-fill ${scoreTone(c.score ?? 0)}`} style={{ width: `${c.score ?? 0}%` }} /></div>
                <small>{c.note}</small>
              </button>
            ))}
          </div></>
      )}
      <h3 className="card-title section-title">Findings ({findings.length})</h3>
      {findings.length ? findings.map((f, i) => <FindingItem f={f} key={i} />) : <div className="empty">No findings here.</div>}
      {report.aiReview && <><h3 className="card-title section-title">AI suggestions</h3><RichText text={report.aiReview} /></>}
    </>
  );
}
