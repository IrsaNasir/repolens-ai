import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getDb } from "@/lib/db";
import { getUserFromRequest } from "@/lib/auth";

// The four CRUD tables, with the fields a user is allowed to edit.
const EDITABLE: Record<string, string[]> = {
  repositories: ["name", "description", "url", "language"],
  reports: ["inputUrl", "summary"],
  rules: ["name", "description", "pattern", "severity"],
  analyses: ["inputUrl", "status", "kind"],
};
type Ctx = { params: Promise<{ collection: string }> };
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

async function check(req: Request, ctx: Ctx) {
  const auth = await getUserFromRequest(req);
  if (!auth) return { error: fail("Unauthorized", 401) };
  const { collection } = await ctx.params;
  if (!Object.hasOwn(EDITABLE, collection)) return { error: fail("Unknown collection", 404) };
  return { auth, collection, db: await getDb() };
}

export async function GET(req: Request, ctx: Ctx) {
  const c = await check(req, ctx);
  if (c.error) return c.error;
  const rows = await c.db.collection(c.collection).find({ userId: c.auth.id }).sort({ createdAt: -1 }).limit(200).toArray();
  return NextResponse.json({ items: rows.map((x) => ({ ...x, _id: x._id.toString() })) });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const c = await check(req, ctx);
  if (c.error) return c.error;
  const { id, updates } = await req.json().catch(() => ({}));
  if (!ObjectId.isValid(id) || !updates) return fail("Invalid update", 400);
  const safe = Object.fromEntries(EDITABLE[c.collection].filter((k) => typeof updates[k] === "string").map((k) => [k, updates[k].slice(0, 2000)]));
  if (!Object.keys(safe).length) return fail("Nothing to update", 400);
  const result = await c.db.collection(c.collection).updateOne({ _id: new ObjectId(id as string), userId: c.auth.id }, { $set: { ...safe, updatedAt: new Date() } });
  return result.matchedCount ? NextResponse.json({ message: "Record updated" }) : fail("Record not found", 404);
}

export async function DELETE(req: Request, ctx: Ctx) {
  const c = await check(req, ctx);
  if (c.error) return c.error;
  const { id } = await req.json().catch(() => ({}));
  if (!ObjectId.isValid(id)) return fail("Invalid record ID", 400);
  const result = await c.db.collection(c.collection).deleteOne({ _id: new ObjectId(id as string), userId: c.auth.id });
  return result.deletedCount ? NextResponse.json({ message: "Record deleted" }) : fail("Record not found", 404);
}
