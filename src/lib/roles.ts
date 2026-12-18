import { ObjectId } from "mongodb";
import { getDb } from "./db";
import { getUserFromRequest } from "./auth";

export type Account = { id: string; email: string; name: string; role: "admin" | "user" };

export async function getAccount(req: Request): Promise<Account | null> {
  const auth = await getUserFromRequest(req);
  if (!auth || !ObjectId.isValid(auth.id)) return null;
  const db = await getDb();
  const user = await db.collection("users").findOne({ _id: new ObjectId(auth.id) });
  if (!user) return null;
  const admins = (process.env.ADMIN_EMAILS || "").toLowerCase().split(",").map((s) => s.trim());
  const role = user.role === "admin" || admins.includes(user.email) ? "admin" : "user";
  return { id: auth.id, email: user.email, name: user.name, role };
}
