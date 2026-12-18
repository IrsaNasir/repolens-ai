import type { SourceFile, Commit } from "./github";

export type Severity = "critical" | "high" | "medium" | "low" | "info";
export type Finding = { severity: Severity; area: string; category: string; title: string; description: string; recommendation: string; file?: string; line?: number; count?: number };
export type CategoryResult = { key: string; label: string; score: number | null; note: string; issues: number };

export const CATEGORIES: [string, string][] = [
  ["repository", "Repository"], ["codeQuality", "Code quality"], ["architecture", "Architecture"], ["typescript", "TypeScript"],
  ["react", "React"], ["nextjs", "Next.js"], ["api", "API"], ["database", "Database"], ["security", "Security"],
  ["dependencies", "Dependencies"], ["documentation", "Documentation"], ["readme", "README"], ["testing", "Testing"],
  ["duplication", "Code duplication"], ["techDebt", "Technical debt"], ["gitHistory", "Git history"],
];
const label = Object.fromEntries(CATEGORIES);
const WEIGHT: Record<Severity, number> = { critical: 40, high: 20, medium: 10, low: 5, info: 0 };
const CODE = /\.(tsx?|jsx?|mjs|cjs|py|java|cs|cpp|c|go|rs|php|rb)$/i;
const JS = /\.(tsx?|jsx?|mjs|cjs)$/i;
const TEST = /(^|\/)(__tests__|tests?|spec|e2e)\/|\.(test|spec)\.[jt]sx?$/i;

type Rule = { area: string; severity: Severity; files: RegExp; re: RegExp; title: string; description: string; recommendation: string };
const rule = (area: string, severity: Severity, files: RegExp, re: RegExp, title: string, description: string, recommendation: string): Rule =>
  ({ area, severity, files, re, title, description, recommendation });

// Each rule is tested line by line, so every finding points to a real line.
const RULES: Rule[] = [
  rule("security", "critical", CODE, /(api[_-]?key|secret|token|passw(or)?d)\w*["']?\s*[:=]\s*["'](?!replace|your|change|example|test|x{3})[A-Za-z0-9_\-]{12,}["']/i, "Possible hard-coded credential", "A secret-looking value is written directly in the source.", "Move it to an environment variable and revoke the exposed value."),
  rule("security", "critical", /./, /(ghp_[A-Za-z0-9]{36}|sk-[A-Za-z0-9_\-]{32,}|AKIA[0-9A-Z]{16}|mongodb(\+srv)?:\/\/[^:\s"']+:[^@\s"'<]{4,}@)/, "Secret committed to repository", "A real-looking key or database password is in a committed file.", "Rotate the secret now and keep it only in .env.local."),
  rule("security", "high", JS, /(^|[^\w.])eval\s*\(|new Function\s*\(/, "Dynamic code execution", "eval or new Function can execute injected code.", "Use explicit parsing instead."),
  rule("security", "medium", JS, /dangerouslySetInnerHTML|\.innerHTML\s*=/, "Raw HTML injection point", "Unsanitized HTML here can cause XSS.", "Render text normally or sanitize the HTML."),
  rule("codeQuality", "low", JS, /^\s*console\.(log|debug)\s*\(/, "Debug logging left in code", "console.log statements are still present.", "Remove them or use a logger."),
  rule("codeQuality", "low", JS, /^\s*debugger\s*;?\s*$/, "debugger statement", "A debugger statement was committed.", "Remove it."),
  rule("codeQuality", "medium", JS, /catch\s*(\(\w*\))?\s*\{\s*\}/, "Empty catch block", "Errors are silently ignored.", "Handle or report the error."),
  rule("codeQuality", "low", JS, /^\s*var\s+\w/, "var declaration", "var has function scope and causes subtle bugs.", "Use const or let."),
  rule("typescript", "low", /\.tsx?$/, /(:\s*any\b|\bas\s+any\b|<any>)/, "Explicit any type", "any switches off type checking.", "Use a specific type or unknown."),
  rule("typescript", "medium", /\.tsx?$/, /@ts-(ignore|nocheck)/, "Type check suppressed", "A TypeScript error is hidden instead of fixed.", "Fix the type error and remove the comment."),
  rule("react", "low", /\.[jt]sx$/, /key=\{(i|idx|index)\}/, "Array index used as key", "Index keys can mix up items when the list changes.", "Use a stable unique id."),
  rule("react", "medium", /\.[jt]sx?$/, /document\.(getElementById|querySelector)/, "Direct DOM access", "Bypassing React state can cause inconsistent UI.", "Use refs or state."),
  rule("nextjs", "low", /\.[jt]sx$/, /<img\s/, "Plain <img> element", "next/image gives lazy loading and resizing.", "Use the Image component."),
  rule("database", "high", JS, /(query|execute)\s*\(\s*(`[^`]*(SELECT|INSERT|UPDATE|DELETE)[^`]*\$\{|["'][^"']*(SELECT|INSERT|UPDATE|DELETE)[^"']*["']\s*\+)/i, "SQL built from variables", "String-built SQL allows injection.", "Use parameterized queries."),
  rule("database", "medium", JS, /\.(find|findOne|updateOne|deleteOne)\(\s*(req|request)\.(body|query)\b/, "Request object passed to query", "This allows NoSQL operator injection.", "Validate input and pass only known fields."),
  rule("techDebt", "low", CODE, /(\/\/|\/\*|#).*\b(TODO|FIXME|HACK)\b/, "TODO / FIXME marker", "Unfinished work is marked in the code.", "Finish it or track it as an issue."),
];

export function analyzeRepository(files: SourceFile[], allPaths: string[], commits: Commit[] | null) {
  const findings: Finding[] = [];
  const add = (area: string, severity: Severity, title: string, description: string, recommendation: string, file?: string, line?: number, count?: number) =>
    findings.push({ area, category: label[area] || area, severity, title, description, recommendation, file, line, count });

  const has = (re: RegExp) => allPaths.some((p) => re.test(p));
  const code = files.filter((f) => CODE.test(f.path));
  const pkgFiles = files.filter((f) => /(^|\/)package\.json$/.test(f.path));
  const deps: Record<string, string> = {};
  let brokenPkg = false;
  for (const p of pkgFiles) {
    try { const j = JSON.parse(p.content); Object.assign(deps, j.dependencies, j.devDependencies); } catch { brokenPkg = true; }
  }

  // Line rules: one finding per rule per file, with first line and match count.
  for (const file of files) {
    if (/package-lock\.json$/.test(file.path)) continue;
    const lines = file.content.split("\n");
    for (const r of RULES) {
      if (!r.files.test(file.path) || TEST.test(file.path)) continue;
      const hits = lines.flatMap((text, i) => (text.length < 600 && r.re.test(text) ? [i + 1] : []));
      if (hits.length) add(r.area, r.severity, r.title, r.description, r.recommendation, file.path, hits[0], hits.length);
    }
  }

  // Repository
  if (has(/(^|\/)\.env(\.local|\.production)?$/)) add("security", "critical", ".env file committed", "An environment file with possible secrets is in the repository.", "Remove it from git, add it to .gitignore and rotate the secrets.");
  if (!has(/(^|\/)\.gitignore$/)) add("repository", "medium", ".gitignore missing", "Build output and secrets can be committed by mistake.", "Add a .gitignore file.");
  if (!has(/^LICENSE/i)) add("repository", "info", "No license file", "Others do not know how they may use the code.", "Add a LICENSE if the project is public.");

  // Code quality and architecture
  for (const f of code) {
    const n = f.content.split("\n").length;
    if (n > 300) add("architecture", n > 600 ? "medium" : "low", "Very large source file", `This file has ${n} lines and likely does too many things.`, "Split it into smaller modules.", f.path);
    const long = f.content.split("\n").filter((l) => l.length > 200).length;
    if (long > 3) add("codeQuality", "low", "Very long lines", `${long} lines are longer than 200 characters.`, "Format the code with Prettier.", f.path, undefined, long);
  }
  if (code.length > 8) {
    const root = code.filter((f) => !f.path.includes("/")).length;
    if (root / code.length > 0.6) add("architecture", "medium", "Flat project structure", "Most source files sit in the root folder.", "Group files into folders such as components, lib and app.");
    if (!has(/(^|\/)(components|lib|utils|services|hooks|models|controllers|modules)\//)) add("architecture", "low", "No separation of layers", "No shared component, service or utility folder was found.", "Separate UI, business logic and data access.");
  }

  // TypeScript
  const hasTs = has(/\.tsx?$/);
  const hasJs = code.some((f) => JS.test(f.path));
  if (hasJs && !hasTs) add("typescript", "medium", "Project does not use TypeScript", "Only JavaScript sources were found.", "Migrate gradually to TypeScript.");
  const tsconfig = files.find((f) => /(^|\/)tsconfig\.json$/.test(f.path));
  if (hasTs && tsconfig && !/"strict"\s*:\s*true/.test(tsconfig.content)) add("typescript", "medium", "Strict mode is off", "tsconfig.json does not enable strict checking.", 'Set "strict": true.', tsconfig.path);

  // API
  const apiFiles = code.filter((f) => /(^|\/)(app\/api\/.*route|pages\/api\/.*|routes?\/.*|controllers?\/.*)\.[jt]s$/.test(f.path) || /\b(app|router)\.(get|post|put|patch|delete)\(\s*["'`]\//.test(f.content));
  for (const f of apiFiles) {
    if (/\.(json|body|formData)\b/.test(f.content) && !/zod|yup|joi|safeParse|validat|typeof |if\s*\(\s*!/i.test(f.content)) add("api", "medium", "Request input not validated", "This endpoint reads input without visible validation.", "Validate the body with a schema such as Zod.", f.path);
    if (!/\bcatch\b/.test(f.content)) add("api", "low", "No error handling in endpoint", "An unexpected error returns an unhelpful 500 response.", "Wrap the handler in try/catch and return clear errors.", f.path);
  }

  // Database
  const dbDeps = ["mongodb", "mongoose", "prisma", "@prisma/client", "pg", "mysql", "mysql2", "sqlite3", "drizzle-orm", "firebase", "@supabase/supabase-js"].filter((d) => d in deps);
  const usesDb = dbDeps.length > 0 || has(/\.(sql|prisma)$/);

  // Next / React
  const usesNext = "next" in deps;
  const usesReact = "react" in deps || has(/\.[jt]sx$/);
  if (usesNext && has(/(^|\/)app\//) && !has(/(^|\/)app\/.*error\.[jt]sx$/)) add("nextjs", "low", "No error boundary page", "The app router has no error.tsx file.", "Add error.tsx to show a friendly failure screen.");

  // Dependencies
  if (brokenPkg) add("dependencies", "high", "package.json is invalid", "package.json could not be parsed.", "Fix the JSON syntax.");
  if (pkgFiles.length && !has(/(package-lock\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/)) add("dependencies", "medium", "No lockfile", "Installs may produce different versions.", "Commit the lockfile.");
  const loose = Object.entries(deps).filter(([, v]) => v === "*" || v === "latest").map(([k]) => k);
  if (loose.length) add("dependencies", "medium", "Unpinned dependency versions", `${loose.join(", ")} use "latest" or "*".`, "Use explicit version ranges.");

  // README and documentation
  const readme = files.find((f) => /^readme\.mdx?$/i.test(f.path));
  if (!readme) add("readme", "high", "README missing", "The project has no README at its root.", "Add setup steps, features and usage.");
  else {
    if (readme.content.length < 400) add("readme", "medium", "README is very short", `Only ${readme.content.length} characters.`, "Describe the project, setup and usage.", readme.path);
    if (!/install|setup|getting started|npm |run /i.test(readme.content)) add("readme", "medium", "No setup instructions", "The README does not explain how to run the project.", "Add an installation section.", readme.path);
    if (!/feature|usage|overview|about/i.test(readme.content)) add("readme", "low", "No features or usage section", "Readers cannot tell what the project does.", "Add a features or usage section.", readme.path);
  }
  const commented = code.filter((f) => /\/\*\*|^\s*(\/\/|#)/m.test(f.content)).length;
  if (code.length > 5 && commented / code.length < 0.2) add("documentation", "low", "Very few code comments", `Only ${commented} of ${code.length} source files contain comments.`, "Document the important functions.");
  if (!has(/(^|\/)\.env\.(example|sample)$/) && code.some((f) => /process\.env\./.test(f.content))) add("documentation", "low", "No .env.example", "Required environment variables are undocumented.", "Add .env.example without real values.");

  // Testing
  const tests = allPaths.filter((p) => TEST.test(p)).length;
  if (code.length && !tests) add("testing", "high", "No tests found", "No test folder or *.test / *.spec file exists.", "Add tests for the important flows (Vitest or Jest).");
  else if (tests && tests / code.length < 0.1) add("testing", "low", "Few tests", `${tests} test files for ${code.length} source files.`, "Cover more modules.");

  // Duplication: identical 8-line blocks
  const seen = new Map<string, string>();
  const dupFiles = new Map<string, string>();
  let blocks = 0, duplicated = 0;
  for (const f of code) {
    const rows = f.content.split("\n").map((t, i) => [t.trim(), i + 1] as const).filter(([t]) => t.length > 2 && !/^(import|\/\/|\*)/.test(t));
    for (let i = 0; i + 8 <= rows.length; i += 4) {
      const key = rows.slice(i, i + 8).map((r) => r[0]).join("\n");
      if (key.length < 160) continue;
      blocks++;
      const first = seen.get(key);
      const here = `${f.path}:${rows[i][1]}`;
      if (!first) seen.set(key, here);
      else { duplicated++; if (!dupFiles.has(f.path)) dupFiles.set(f.path, first); }
    }
  }
  const dupPercent = blocks ? Math.round((duplicated / blocks) * 100) : 0;
  for (const [file, first] of [...dupFiles].slice(0, 15)) add("duplication", dupPercent > 15 ? "medium" : "low", "Duplicated code block", `The same block also appears at ${first}.`, "Move it into a shared function or component.", file);

  // Git history
  if (commits) {
    if (commits.length < 5) add("gitHistory", "medium", "Very few commits", `Only ${commits.length} commit(s); progress cannot be followed.`, "Commit small changes regularly.");
    const vague = commits.filter((c) => /^(update|updated|fix|changes?|wip|test|add files via upload|\.+|.{0,4})$/i.test(c.message.split("\n")[0].trim())).length;
    if (vague > commits.length * 0.3) add("gitHistory", "low", "Unclear commit messages", `${vague} of ${commits.length} messages do not say what changed.`, "Write messages such as 'Add login validation'.");
  }

  // Too much debt overall
  const todo = findings.filter((f) => f.area === "techDebt").reduce((s, f) => s + (f.count || 1), 0);
  if (todo > 10) add("techDebt", "medium", "Many unfinished markers", `${todo} TODO/FIXME markers across the code.`, "Schedule time to clear them.");

  const applicable: Record<string, string | true> = {
    typescript: hasJs || hasTs ? true : "No JavaScript or TypeScript files",
    react: usesReact ? true : "React is not used",
    nextjs: usesNext ? true : "Next.js is not used",
    api: apiFiles.length ? true : "No API endpoints found",
    database: usesDb ? true : "No database usage found",
    dependencies: pkgFiles.length ? true : "No package.json (only npm projects are audited)",
    gitHistory: commits ? true : "Commit history could not be loaded",
    codeQuality: code.length ? true : "No source code", architecture: code.length ? true : "No source code",
    testing: code.length ? true : "No source code", duplication: code.length ? true : "No source code",
  };
  const metrics = {
    filesAnalyzed: files.length,
    totalFiles: allPaths.length,
    linesAnalyzed: files.reduce((s, f) => s + (/package-lock/.test(f.path) ? 0 : f.content.split("\n").length), 0),
    dependenciesDetected: Object.keys(deps).length,
    testFiles: tests,
    apiEndpoints: apiFiles.length,
    duplicationPercent: dupPercent,
    commitsChecked: commits?.length ?? 0,
    readmeDetected: !!readme,
    usesTypeScript: hasTs, usesNext, usesReact, usesDb,
    hasEnvExample: has(/(^|\/)\.env\.(example|sample)$/),
    dependencyNames: Object.keys(deps),
  };
  return { findings, metrics, applicable };
}

export type CustomRule = { name?: string; description?: string; pattern?: string; severity?: string };
export function applyCustomRules(files: SourceFile[], rules: CustomRule[]): Finding[] {
  return rules.flatMap((r) => {
    const needle = String(r.pattern || "").trim().toLowerCase();
    if (!needle) return [];
    const severity = (r.severity && r.severity in WEIGHT ? r.severity : "medium") as Severity;
    return files.flatMap((f) => {
      const at = f.content.split("\n").findIndex((l) => l.toLowerCase().includes(needle));
      return at < 0 ? [] : [{ severity, area: "custom", category: "Custom rule", title: r.name || "Custom rule", description: r.description || "A custom criterion matched.", recommendation: "Review this against the project requirement.", file: f.path, line: at + 1 }];
    });
  }).slice(0, 60);
}

/** Scores are computed only from findings, so the same code always gets the same score. */
export function scoreReport(findings: Finding[], applicable: Record<string, string | true>) {
  const categories: CategoryResult[] = CATEGORIES.map(([key, name]) => {
    const own = findings.filter((f) => f.area === key);
    const why = applicable[key];
    if (typeof why === "string" && !own.length) return { key, label: name, score: null, note: why, issues: 0 };
    // Repeats of one problem cost less each time, with a cap per problem.
    const groups = new Map<string, number>();
    for (const f of own) groups.set(f.title, (groups.get(f.title) || 0) + 1);
    let penalty = 0;
    for (const [title, n] of groups) {
      const w = WEIGHT[own.find((f) => f.title === title)!.severity];
      penalty += Math.min(w * 2.5, w * (1 + (n - 1) * 0.25));
    }
    return { key, label: name, score: Math.max(0, Math.round(100 - penalty)), note: own.length ? `${own.length} issue(s)` : "No issues detected", issues: own.length };
  });
  const scored = categories.filter((c) => c.score !== null);
  let score = scored.length ? Math.round(scored.reduce((s, c) => s + c.score!, 0) / scored.length) : 0;
  if (findings.some((f) => f.severity === "critical")) score = Math.min(score, 59);
  return { score, categories };
}
