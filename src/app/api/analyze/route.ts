import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAccount } from "@/lib/roles";
import { getDb } from "@/lib/db";
import { fetchRepository } from "@/lib/github";
import { analyzeRepository, applyCustomRules, scoreReport, type CustomRule, type Finding } from "@/lib/analyzer";
import { evaluateCriteria } from "@/lib/criteria";
import { inspectWebsite } from "@/lib/website";
import { auditNpmDependencies } from "@/lib/dependency-audit";
import { askAI } from "@/lib/ai";
import { notifyN8n } from "@/lib/notify";

export const maxDuration = 60;

export async function POST(req: Request) {
  let user, body: { url?: string; projectId?: string; submit?: boolean };
  try {
    user = await getAccount(req);
    body = await req.json();
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Bad request" }, { status: 500 });
  }
  if (!user) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  const account = user;
  const input = String(body.url || "").trim();
  if (!URL.canParse(input)) return NextResponse.json({ error: "Enter a full URL, e.g. https://github.com/owner/repo" }, { status: 400 });

  // The response is a live stream: one JSON object per line.
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: object) => controller.enqueue(encoder.encode(JSON.stringify(data) + "\n"));
      const log = (message: string) => send({ type: "log", message });
      try {
        const report = await run(account, input, body.projectId, !!body.submit, log);
        send({ type: "done", report });
      } catch (e) {
        send({ type: "error", message: e instanceof Error ? e.message : "Analysis failed" });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" } });
}

async function run(user: { id: string; name: string; email: string }, input: string, projectId: string | undefined, submit: boolean, log: (m: string) => void) {
  const db = await getDb();
  const project = projectId && ObjectId.isValid(projectId) ? await db.collection("projects").findOne({ _id: new ObjectId(projectId) }) : null;
  if (projectId && !project) throw new Error("That project no longer exists.");
  const isGitHub = /(^|\.)github\.com$/i.test(new URL(input).hostname);
  if (project && !isGitHub) throw new Error("A project submission must be a GitHub repository URL.");

  let doc: Record<string, any>;
  if (isGitHub) {
    const repo = await fetchRepository(input, log);
    log("Analyzing code, architecture, API, database, security, tests and duplication …");
    const result = analyzeRepository(repo.files, repo.allPaths, repo.commits);
    log("Checking dependencies against the OSV vulnerability database …");
    const audit = await auditNpmDependencies(repo.files);
    if (!audit.available) log("Vulnerability lookup unavailable for this repository.");
    const rules = (await db.collection("rules").find({ userId: project ? project.userId : user.id, enabled: true }).toArray()) as unknown as CustomRule[];
    const findings: Finding[] = [...result.findings, ...audit.findings, ...applyCustomRules(repo.files, rules)];
    const { score, categories } = scoreReport(findings, result.applicable);
    const criteria = project ? evaluateCriteria(project.criteria, score, result.metrics, findings, repo.allPaths) : [];
    if (project) log(`Project criteria: ${criteria.filter((c) => c.passed).length} of ${criteria.length} passed.`);
    const summary = `Inspected ${result.metrics.filesAnalyzed} files (${result.metrics.linesAnalyzed} lines) of ${repo.repository.name}. Found ${findings.length} review items. Overall score ${score}/100.`;
    doc = { kind: "github", repository: repo.repository, score, categories, criteria, summary, findings, metrics: { ...result.metrics, dependencyAuditAvailable: audit.available, dependenciesChecked: audit.checked } };
  } else {
    log("Fetching the public web page …");
    const site = await inspectWebsite(input);
    doc = { kind: "website", repository: null, score: null, categories: [], criteria: [], summary: site.summary, findings: site.findings.map((f) => ({ ...f, area: "web" })), metrics: { httpStatus: site.status, htmlCharacters: site.bytes, title: site.title } };
  }

  if (process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY) log("Asking the AI model for suggestions …");
  const top = doc.findings.slice(0, 30).map((f: Finding) => ({ title: f.title, severity: f.severity, file: f.file, line: f.line }));
  doc.aiReview = await askAI("You review student code. Use only the supplied findings; never invent facts. Give short, prioritized fixes in plain English.", JSON.stringify({ summary: doc.summary, findings: top }));

  Object.assign(doc, { userId: user.id, inputUrl: input, projectId: project?._id.toString() || null, projectName: project?.name || null, createdAt: new Date() });
  const reportId = (await db.collection("reports").insertOne({ ...doc })).insertedId.toString();
  await db.collection("analyses").insertOne({ userId: user.id, reportId, inputUrl: input, kind: doc.kind, status: "completed", score: doc.score, createdAt: new Date() });
  if (doc.repository) {
    await db.collection("repositories").updateOne({ userId: user.id, url: doc.repository.url }, { $set: { ...doc.repository, userId: user.id, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  }
  if (project && submit) {
    const passed = doc.criteria.filter((c: { passed: boolean }) => c.passed).length;
    const submission = { projectId: project._id.toString(), userId: user.id, userName: user.name, email: user.email, repoUrl: input, reportId, score: doc.score, passed, total: doc.criteria.length, updatedAt: new Date() };
    await db.collection("submissions").updateOne({ projectId: submission.projectId, userId: user.id }, { $set: submission, $inc: { attempts: 1 }, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
    log("Submission saved. You can fix issues and re-submit any time.");
    if (await notifyN8n("submission", { project: project.name, ...submission })) log("n8n workflow notified.");
  }
  log("Report ready.");
  return { ...doc, _id: reportId };
}
