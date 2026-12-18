import type { Finding } from "./analyzer";

export const CHECKS: Record<string, string> = {
  readme: "Has a README with setup steps",
  tests: "Includes test files",
  envExample: "Includes .env.example",
  typescript: "Uses TypeScript",
  nextjs: "Uses Next.js",
  database: "Uses a database",
  noSecrets: "No committed secrets",
  noConsole: "No console.log in code",
};
export type Criteria = { minScore: number; checks: string[]; mustInclude: string };
export type CriterionResult = { label: string; passed: boolean; hint: string };

export function evaluateCriteria(c: Criteria, score: number, metrics: Record<string, any>, findings: Finding[], paths: string[]): CriterionResult[] {
  const found = (re: RegExp) => findings.some((f) => re.test(f.title));
  const tests: Record<string, [boolean, string]> = {
    readme: [!!metrics.readmeDetected && !found(/No setup instructions/), "Add a README.md that explains how to run the project."],
    tests: [metrics.testFiles > 0, "Add at least one *.test.ts file."],
    envExample: [!!metrics.hasEnvExample, "Add .env.example with variable names only."],
    typescript: [!!metrics.usesTypeScript, "Convert source files to .ts / .tsx."],
    nextjs: [!!metrics.usesNext, "The project must be built with Next.js."],
    database: [!!metrics.usesDb, "Connect a database such as MongoDB."],
    noSecrets: [!found(/credential|Secret committed|\.env file committed/), "Remove secrets from the repository and rotate them."],
    noConsole: [!found(/Debug logging/), "Delete console.log statements."],
  };
  const results = c.checks.filter((k) => tests[k]).map((k) => ({ label: CHECKS[k], passed: tests[k][0], hint: tests[k][1] }));
  if (c.minScore > 0) results.push({ label: `Score at least ${c.minScore}`, passed: score >= c.minScore, hint: `Current score is ${score}. Fix high severity issues first.` });
  for (const item of c.mustInclude.split(",").map((s) => s.trim()).filter(Boolean)) {
    results.push({ label: `Contains file or folder "${item}"`, passed: paths.some((p) => p.toLowerCase().includes(item.toLowerCase())), hint: `Add ${item} to the repository.` });
  }
  return results;
}
