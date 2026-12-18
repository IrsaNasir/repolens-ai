# RepoLens AI — GitHub Repository Audit Agent

Next.js + TypeScript + MongoDB. Downloads a public GitHub repository, analyzes its real source code (it never executes it) and builds a report.

## Run in VS Code (Windows)
Needs Node.js 22+ and MongoDB Community Server running (check with MongoDB Compass: `mongodb://127.0.0.1:27017`).

```powershell
npm.cmd install
npm.cmd run setup
npm.cmd run dev
```
Open http://localhost:3000. **The first account you register is the admin**; later accounts are students/users.

If you used the older version of this project, use a new database name (`MONGODB_DB`) in `.env.local`, or set `ADMIN_EMAILS` to your email.

## Demo flow
1. Admin: **Projects** → create a project and tick the criteria.
2. User (second account): **Projects** → *Check before submitting* → fix problems → *Submit* (re-submit allowed).
3. Admin: **Submissions report** → ranking, common problems, CSV / PDF.
4. **Repository inspector** → any public URL; **AI assistant** → ask about the report.

## Features
- Register / login with validation, hashed passwords, JWT in localStorage, protected dashboard.
- Four CRUD tables with update and delete (**Data management**).
- 16 scored areas: repository, code quality, architecture, TypeScript, React, Next.js, API, database, security, dependencies, documentation, README, testing, duplication, technical debt, git history. Plus overall score, AI suggestions and automated report.
- Admin projects with criteria, submissions, re-submit, combined admin report.
- Light/dark theme, collapsible sidebar, typing animation, live agent log.

## Optional settings (`.env.local`)
`GEMINI_API_KEY` or `OPENAI_API_KEY` (AI answers), `GITHUB_TOKEN` (commit history, higher limits), `N8N_WEBHOOK_URL`, `ADMIN_EMAILS`, `AI_MODEL`. Restart the app after changes.
Without an AI key the assistant answers common questions directly from the saved report.

## n8n
Import `n8n/repolens-submission.json`, activate the workflow, copy the **production** webhook URL into `N8N_WEBHOOK_URL`. Add an Email or WhatsApp node after *Build message* to send notifications.

## Deployment
**Vercel:** push to GitHub, import in Vercel, add `MONGODB_URI` (MongoDB Atlas), `MONGODB_DB`, `JWT_SECRET`, plus optional keys.

**Hostinger VPS (with Docker):** copy the project, create `.env.local` with a long `JWT_SECRET`, run `docker compose up -d --build`. The app is on port 3000; n8n is reachable through an SSH tunnel on port 5678. Use a domain with HTTPS for real users. Register your admin account immediately, because the first account becomes admin.

## Limitations
- Checks are pattern based: false positives are possible and a clean report is not proof of correct code.
- Limits: 500 source files, 200 KB per file, 40 MB archive. Dependency audit covers npm (first 100 packages).
