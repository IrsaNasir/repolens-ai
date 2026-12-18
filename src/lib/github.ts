import { gunzipSync } from "node:zlib";

export type SourceFile = { path: string; content: string };
export type Commit = { message: string; author: string; date: string };

const TEXT = /(\.(tsx?|jsx?|mjs|cjs|py|java|cs|cpp|c|h|hpp|go|rs|php|rb|sql|json|md|mdx|css|scss|html|yml|yaml|toml|xml|sh|ps1|prisma)|(^|\/)(Dockerfile|\.gitignore|\.env(\.[\w.]+)?))$/i;
const SKIP = /(^|\/)(node_modules|vendor|dist|build|\.next|coverage|\.git)(\/|$)/;
const MAX_FILES = 500;

export function parseGitHubUrl(input: string) {
  let u: URL;
  try { u = new URL(input.trim()); } catch { throw new Error("Enter a full URL like https://github.com/owner/repo"); }
  if (!["github.com", "www.github.com"].includes(u.hostname)) throw new Error("Please enter a github.com repository URL.");
  const [owner, name] = u.pathname.split("/").filter(Boolean);
  if (!owner || !name) throw new Error("Use a repository URL like https://github.com/owner/repo");
  const repo = name.replace(/\.git$/, "");
  return { owner, repo, url: `https://github.com/${owner}/${repo}` };
}

function headers() {
  const h: Record<string, string> = { Accept: "application/vnd.github+json", "User-Agent": "RepoLensAI" };
  if (process.env.GITHUB_TOKEN) h.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  return h;
}

async function api(path: string): Promise<any> {
  try {
    const r = await fetch(`https://api.github.com${path}`, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(15000) });
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

/** Minimal .tar reader. GitHub archives put everything inside one top folder. */
export function readTar(tar: Buffer) {
  const files: SourceFile[] = [];
  const allPaths: string[] = [];
  let longName = "";
  for (let at = 0; at + 512 <= tar.length; ) {
    const head = tar.subarray(at, at + 512);
    const field = (start: number, len: number) => head.subarray(start, start + len).toString("utf8").replace(/\0[\s\S]*$/, "");
    if (!field(0, 100)) break;
    const size = parseInt(field(124, 12).trim() || "0", 8) || 0;
    const type = field(156, 1);
    const body = tar.subarray(at + 512, at + 512 + size);
    at += 512 + Math.ceil(size / 512) * 512;
    if (type === "x") { longName = body.toString("utf8").match(/\d+ path=([^\n]+)\n/)?.[1] || ""; continue; }
    if (type === "L") { longName = body.toString("utf8").replace(/\0[\s\S]*$/, ""); continue; }
    const prefix = field(345, 155);
    const full = longName || (prefix ? `${prefix}/${field(0, 100)}` : field(0, 100));
    longName = "";
    if (type !== "0" && type !== "") continue;
    const path = full.split("/").slice(1).join("/");
    if (!path || SKIP.test(path)) continue;
    allPaths.push(path);
    const isLock = /(package-lock\.json)$/.test(path);
    if (files.length < MAX_FILES && TEXT.test(path) && size <= (isLock ? 3_000_000 : 200_000)) {
      const content = body.toString("utf8");
      if (!content.includes("\u0000")) files.push({ path, content });
    }
  }
  return { files, allPaths };
}

export async function fetchRepository(input: string, log: (m: string) => void = () => {}) {
  const { owner, repo, url } = parseGitHubUrl(input);
  log(`Connecting to github.com/${owner}/${repo} …`);
  const meta = await api(`/repos/${owner}/${repo}`);

  log("Downloading the repository source archive …");
  const archiveUrl = process.env.GITHUB_TOKEN
    ? `https://api.github.com/repos/${owner}/${repo}/tarball`
    : `https://codeload.github.com/${owner}/${repo}/tar.gz/HEAD`;
  const res = await fetch(archiveUrl, { headers: headers(), cache: "no-store", signal: AbortSignal.timeout(40000) });
  if (!res.ok) throw new Error(res.status === 404 ? "Repository not found. It must be public (or set GITHUB_TOKEN)." : `GitHub download failed (${res.status}). Try again shortly.`);
  const packed = Buffer.from(await res.arrayBuffer());
  if (packed.length > 40_000_000) throw new Error("This repository is too large to analyze (over 40 MB compressed).");
  const { files, allPaths } = readTar(gunzipSync(packed, { maxOutputLength: 250_000_000 }));
  if (!files.length) throw new Error("No readable source files were found in this repository.");
  log(`Extracted ${files.length} source files out of ${allPaths.length}.`);

  log("Reading git commit history …");
  const raw = await api(`/repos/${owner}/${repo}/commits?per_page=100`);
  const commits: Commit[] | null = Array.isArray(raw)
    ? raw.map((c: any) => ({ message: c.commit.message, author: c.commit.author?.name || "unknown", date: c.commit.author?.date || "" }))
    : null;
  log(commits ? `Loaded ${commits.length} recent commits.` : "Commit history unavailable (GitHub rate limit). Add GITHUB_TOKEN to enable it.");

  return {
    repository: {
      name: meta?.full_name || `${owner}/${repo}`,
      description: meta?.description || "No description provided",
      url,
      stars: meta?.stargazers_count ?? 0,
      forks: meta?.forks_count ?? 0,
      language: meta?.language || "Unknown",
    },
    files, allPaths, commits,
  };
}
