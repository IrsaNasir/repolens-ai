import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAccount } from "@/lib/roles";
import { getDb } from "@/lib/db";

/** Admin report across every submitted repository of a project. */
export async function GET(req: Request) {
  const user = await getAccount(req);
  if (user?.role !== "admin") return NextResponse.json({ error: "Admin only" }, { status: 403 });
  const projectId = new URL(req.url).searchParams.get("projectId") || "";
  const db = await getDb();
  const rows = await db.collection("submissions").find({ projectId }).sort({ score: -1 }).toArray();
  const ids = rows.filter((r) => ObjectId.isValid(r.reportId)).map((r) => new ObjectId(r.reportId as string));
  const reports = await db.collection("reports").find({ _id: { $in: ids } }).toArray();
  const items = rows.map((r) => {
    const report = reports.find((x) => x._id.toString() === r.reportId);
    const findings: { title: string; severity: string }[] = report?.findings || [];
    return { ...r, _id: r._id.toString(), failed: (report?.criteria || []).filter((c: any) => !c.passed).map((c: any) => c.label), serious: findings.filter((f) => ["critical", "high"].includes(f.severity)).map((f) => f.title) };
  });
  return NextResponse.json({ items });
}
