/** Sends an event to an n8n webhook, if one is configured. */
export async function notifyN8n(event: string, data: Record<string, unknown>) {
  const url = process.env.N8N_WEBHOOK_URL;
  if (!url) return false;
  try {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ event, ...data, sentAt: new Date().toISOString() }), signal: AbortSignal.timeout(6000) });
    return r.ok;
  } catch { return false; }
}
