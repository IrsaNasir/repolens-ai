"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/http";

export type Me = { name: string; email: string; role: "admin" | "user" };
export function useAccount() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => { api<{ user: Me }>("/api/auth/me").then((d) => setMe(d.user)).catch(() => {}); }, []);
  return me;
}
