"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "./AppProviders";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { token, ready, setToken } = useAuth();
  const router = useRouter();
  const [valid, setValid] = useState(false);
  useEffect(() => {
    if (!ready) return;
    if (!token) { router.replace("/login"); return; }
    // An expired or fake token in localStorage must not open the dashboard.
    fetch("/api/auth/me", { headers: { Authorization: `Bearer ${token}` } }).then((r) => {
      if (r.status === 401) { setToken(null); router.replace("/login"); } else setValid(true);
    }).catch(() => setValid(true));
  }, [ready, token]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!ready || !token || !valid) return <div className="auth-wrap"><div className="muted">Checking your session…</div></div>;
  return <>{children}</>;
}
