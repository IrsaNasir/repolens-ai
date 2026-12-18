/** Optional AI. Works with Gemini or OpenAI; everything else works without a key. */
export async function askAI(system: string, user: string): Promise<string | null> {
  const gemini = process.env.GEMINI_API_KEY;
  const key = gemini || process.env.OPENAI_API_KEY;
  if (!key) return null;
  const url = gemini ? "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions" : "https://api.openai.com/v1/chat/completions";
  const model = process.env.AI_MODEL || (gemini ? "gemini-3.8-flash" : "gpt-4.1-mini");
  try {
    const r = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) { console.warn(`AI request failed: ${r.status}`); return null; }
    return (await r.json()).choices?.[0]?.message?.content || null;
  } catch { return null; }
}
