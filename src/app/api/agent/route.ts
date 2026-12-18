import { NextResponse } from "next/server";
import { getAccount } from "@/lib/roles";
import { getDb } from "@/lib/db";
import { askAI } from "@/lib/ai";
import { CATEGORIES, type Finding } from "@/lib/analyzer";
import { ObjectId } from "mongodb";

const RANK = ["critical", "high", "medium", "low", "info"];
const show = (f: Finding) => `• [${f.severity}] ${f.title}${f.file ? ` (${f.file}${f.line ? ":" + f.line : ""})` : ""}\n  Fix: ${f.recommendation}`;

export async function POST(req: Request) {
  const user = await getAccount(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { question = "", reportId = "" } = await req.json().catch(() => ({}));
  const q = String(question).slice(0, 500);
  const db = await getDb();
  const filter: Record<string, unknown> = { userId: user.id };
  if (ObjectId.isValid(reportId)) filter._id = new ObjectId(reportId as string);
  const report = (await db.collection("reports").find(filter).sort({ createdAt: -1 }).limit(1).toArray())[0];
  if (!report) return NextResponse.json({ answer: "I have no report yet. Open **Repository inspector**, paste a public GitHub URL, and then ask me about the results.", source: "guide" });

  const findings: Finding[] = [...report.findings].sort((a, b) => RANK.indexOf(a.severity) - RANK.indexOf(b.severity));
  const ai = await askAI(
    "You are RepoLens, a code audit assistant. Answer only from the report data. If it is not there, say so. Reply in the user's language (English or Roman Urdu), briefly.",
    JSON.stringify({ question: q, repository: report.inputUrl, score: report.score, categories: report.categories, criteria: report.criteria, findings: findings.slice(0, 40) })
  );
  if (ai) return NextResponse.json({ answer: ai, source: "ai" });

  // Built-in answers (no AI key): taken directly from the saved report.
  const area = CATEGORIES.find(([key, label]) => q.toLowerCase().includes(label.toLowerCase()) || q.toLowerCase().includes(key.toLowerCase()));
  let answer: string;
  if (area) {
    const c = report.categories?.find((x: any) => x.key === area[0]);
    const own = findings.filter((f) => f.area === area[0]);
    answer = `**${area[1]}**: ${c?.score ?? "not applicable"} — ${c?.note ?? ""}\n\n${own.slice(0, 5).map(show).join("\n")}`;
  } else if (/score|number|marks/i.test(q)) {
    const weak = [...(report.categories || [])].filter((c: any) => c.score !== null).sort((a: any, b: any) => a.score - b.score).slice(0, 3);
    answer = `Overall score of **${report.inputUrl}** is **${report.score ?? "n/a"}/100**.\n\nWeakest areas:\n${weak.map((c: any) => `• ${c.label}: ${c.score}`).join("\n")}`;
  } else if (/criteri|submit|pass/i.test(q) && report.criteria?.length) {
    answer = report.criteria.map((c: any) => `${c.passed ? "✅" : "❌"} ${c.label}${c.passed ? "" : " — " + c.hint}`).join("\n");
  } else {
    answer = findings.length ? `Fix these first in **${report.inputUrl}**:\n\n${findings.slice(0, 5).map(show).join("\n")}` : "No issues were detected in this report.";
  }
  return NextResponse.json({ answer, source: "report" });
}
