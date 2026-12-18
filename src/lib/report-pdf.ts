import type { Report } from "@/components/ui/ReportView";

// The built-in PDF fonts only support Latin characters, so other symbols are replaced.
const clean = (t: unknown) =>
  String(t ?? "")
    .replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/[\u2013\u2014]/g, "-").replace(/\u2026/g, "...").replace(/\u00B7|\u2022/g, "-")
    .replace(/\*\*|`/g, "")
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "?");
const RANK = ["critical", "high", "medium", "low", "info"];

export async function downloadReportPdf(report: Report) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth(), H = doc.internal.pageSize.getHeight(), M = 42, wrap = W - M * 2;
  let y = M;

  const room = (need: number) => { if (y + need > H - M) { doc.addPage(); y = M; } };
  const text = (value: unknown, o: { size?: number; bold?: boolean; color?: [number, number, number]; indent?: number; gap?: number } = {}) => {
    const size = o.size ?? 10, indent = o.indent ?? 0;
    doc.setFont("helvetica", o.bold ? "bold" : "normal").setFontSize(size).setTextColor(...(o.color ?? [30, 35, 40]));
    for (const line of doc.splitTextToSize(clean(value), wrap - indent) as string[]) {
      room(size * 1.4);
      doc.text(line, M + indent, y + size);
      y += size * 1.4;
    }
    y += o.gap ?? 2;
  };
  const heading = (value: string) => {
    room(40); y += 10;
    text(value, { size: 13, bold: true, color: [9, 105, 218], gap: 2 });
    doc.setDrawColor(208, 215, 222).line(M, y, W - M, y); y += 8;
  };

  text("RepoLens AI - Audit Report", { size: 20, bold: true, gap: 6 });
  text(report.inputUrl, { size: 11, color: [9, 105, 218] });
  if (report.projectName) text(`Project: ${report.projectName}`);
  text(`Generated: ${new Date(report.createdAt || Date.now()).toLocaleString()}`, { color: [89, 99, 110], gap: 8 });
  if (report.score !== null) text(`Overall score: ${report.score} / 100`, { size: 16, bold: true, gap: 6 });
  text(report.summary);

  if (report.criteria?.length) {
    heading("Project criteria");
    for (const c of report.criteria) {
      text(`${c.passed ? "[PASS]" : "[FAIL]"} ${c.label}`, { bold: true, color: c.passed ? [26, 127, 55] : [207, 34, 46] });
      if (!c.passed) text(c.hint, { indent: 14, color: [89, 99, 110] });
    }
  }
  if (report.categories?.length) {
    heading("Category scores");
    for (const c of report.categories) text(`${c.label}: ${c.score ?? "N/A"}   (${c.note})`);
  }

  const findings = [...report.findings].sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity));
  heading(`Findings (${findings.length})`);
  if (!findings.length) text("No findings.");
  findings.forEach((f, i) => {
    room(60);
    const color: [number, number, number] = f.severity === "critical" || f.severity === "high" ? [207, 34, 46] : f.severity === "medium" ? [154, 103, 0] : [89, 99, 110];
    text(`${i + 1}. [${f.severity.toUpperCase()}] ${f.title}`, { bold: true, color, gap: 0 });
    text(`${f.category}${f.file ? ` - ${f.file}${f.line ? ":" + f.line : ""}` : ""}${(f.count || 0) > 1 ? ` - ${f.count} matches` : ""}`, { size: 9, indent: 14, color: [89, 99, 110], gap: 0 });
    text(f.description, { indent: 14, gap: 0 });
    text(`Fix: ${f.recommendation}`, { indent: 14, gap: 6 });
  });

  if (report.aiReview) { heading("AI suggestions"); text(report.aiReview); }

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p).setFont("helvetica", "normal").setFontSize(8).setTextColor(130, 140, 150);
    doc.text(`RepoLens AI - decision support, not a security certification - page ${p} of ${pages}`, M, H - 20);
  }
  const name = report.inputUrl.replace(/^https?:\/\//, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "report";
  doc.save(`repolens-${name}.pdf`);
}
