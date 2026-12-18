import { NextResponse } from "next/server";
import { getAccount } from "@/lib/roles";

export async function GET(req: Request) {
  const user = await getAccount(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  return NextResponse.json({ user });
}
