/** Calls /api/analyze and reports each progress line as it arrives. */
export async function runAnalysis(body: { url: string; projectId?: string; submit?: boolean }, onLog: (m: string) => void) {
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("repolens_token")}` },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) throw new Error((await res.json().catch(() => ({}))).error || `Request failed (${res.status})`);
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    buffer += value || "";
    const lines = buffer.split("\n");
    buffer = lines.pop() || "";
    for (const line of lines) {
      if (!line) continue;
      const event = JSON.parse(line);
      if (event.type === "log") onLog(event.message);
      if (event.type === "error") throw new Error(event.message);
      if (event.type === "done") return event.report;
    }
    if (done) throw new Error("The analysis stopped before finishing. Please try again.");
  }
}
