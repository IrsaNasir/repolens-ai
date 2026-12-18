"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/http";
import { ReportView, type Report } from "@/components/ui/ReportView";

export default function ReportsPage() {
  const [items, setItems] = useState<Report[]>([]);
  const [selected, setSelected] = useState<Report | null>(null);
  useEffect(() => {
    api<{ items: Report[] }>("/api/reports").then((d) => {
      setItems(d.items);
      const id = new URLSearchParams(window.location.search).get("id");
      setSelected(d.items.find((x) => x._id === id) || d.items[0] || null);
    }).catch(() => {});
  }, []);
  return (
    <>
      <div className="page-head"><div><div className="eyebrow">Audit center</div><h1 className="page-title">Analysis reports.</h1><p className="subtitle">The automated report for every repository you analyzed.</p></div>
        {selected && <div className="toolbar"><Link className="btn" href={`/assistant?report=${selected._id}`}>Ask assistant</Link><button className="btn primary" onClick={() => window.print()}>Print / Save PDF</button></div>}</div>
      <div className="grid section-grid report-layout">
        <section className="card report-detail">{selected ? <ReportView key={selected._id} report={selected} /> : <div className="empty">No reports generated yet.</div>}</section>
        <section className="card reports-list"><div className="card-title">Saved reports ({items.length})</div>
          {items.map((r) => <button key={r._id} className={`nav-link report-row ${selected?._id === r._id ? "active" : ""}`} onClick={() => setSelected(r)}><span>{r.inputUrl.replace("https://github.com/", "")}</span><span className="pill">{r.score ?? "WEB"}</span></button>)}
        </section>
      </div>
    </>
  );
}
