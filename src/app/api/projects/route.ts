import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { z } from "zod";
import { getAccount } from "@/lib/roles";
import { getDb } from "@/lib/db";
import { CHECKS } from "@/lib/criteria";

const schema = z.object({
  name: z.string().trim().min(3, "Project name needs at least 3 characters.").max(100),
  description: z.string().trim().max(1000).default(""),
  minScore: z.coerce.number().min(0).max(100).default(60),
  checks: z.array(z.string()).default([]),
  mustInclude: z.string().max(300).default(""),
});
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });
const toDoc = (d: z.infer<typeof schema>) => ({ name: d.name, description: d.description, criteria: { minScore: d.minScore, checks: d.checks.filter((c) => c in CHECKS), mustInclude: d.mustInclude } });

export async function GET(req: Request) {
  const user = await getAccount(req);
  if (!user) return fail("Unauthorized", 401);
  const db = await getDb();
  const items = await db.collection("projects").find({}).sort({ createdAt: -1 }).toArray();
  const mine = await db.collection("submissions").find({ userId: user.id }).toArray();
  return NextResponse.json({ items: items.map((p) => ({ ...p, _id: p._id.toString(), submission: mine.find((s) => s.projectId === p._id.toString()) || null })) });
}

export async function POST(req: Request) {
  const user = await getAccount(req);
  if (!user) return fail("Unauthorized", 401);
  if (user.role !== "admin") return fail("Only an admin can create projects.", 403);
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(parsed.error.issues[0].message);
  const db = await getDb();
  await db.collection("projects").insertOne({ ...toDoc(parsed.data), userId: user.id, createdAt: new Date() });
  return NextResponse.json({ message: "Project created" }, { status: 201 });
}

export async function PATCH(req: Request) {
  const user = await getAccount(req);
  if (user?.role !== "admin") return fail("Admin only", 403);
  const body = await req.json().catch(() => ({}));
  const parsed = schema.safeParse(body);
  if (!parsed.success || !ObjectId.isValid(body.id)) return fail(parsed.success ? "Invalid ID" : parsed.error.issues[0].message);
  const db = await getDb();
  await db.collection("projects").updateOne({ _id: new ObjectId(body.id as string) }, { $set: { ...toDoc(parsed.data), updatedAt: new Date() } });
  return NextResponse.json({ message: "Project updated" });
}

export async function DELETE(req: Request) {
  const user = await getAccount(req);
  if (user?.role !== "admin") return fail("Admin only", 403);
  const { id } = await req.json().catch(() => ({}));
  if (!ObjectId.isValid(id)) return fail("Invalid ID");
  const db = await getDb();
  await db.collection("projects").deleteOne({ _id: new ObjectId(id as string) });
  await db.collection("submissions").deleteMany({ projectId: id });
  return NextResponse.json({ message: "Project deleted" });
}
