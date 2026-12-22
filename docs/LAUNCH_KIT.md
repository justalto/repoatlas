# RepoAtlas — Organic Launch Campaign Kit

Everything below focuses on demonstrating genuine developer utility without hype, spam, or fabricated metrics.

---

## 1. Hacker News (`Show HN`)

**Title:**
`Show HN: RepoAtlas – Browser-local codebase visualizer (no API key, no CLI)`

**Body:**
> Hi HN,
>
> I built **RepoAtlas**, an open-source, browser-local tool for exploring unfamiliar codebases visually. Paste a public GitHub repository URL, drop a ZIP archive, or select a local project folder and it maps out the architecture inside a Web Worker — with zero installation, zero mandatory API keys, and no code uploaded to any RepoAtlas server.
>
> What it currently does:
> - Parses JS/TS/JSX/TSX with the TypeScript Compiler AST API (`typescript@5.9`) and Python with an indentation-aware structural parser (plus JSON, CSS, and HTML).
> - Renders an interactive **Architecture Explorer** (React Flow + Dagre) with folder grouping, expand/collapse, and explicit `detected` vs `inferred` edge labels.
> - Generates a **Dependency Graph** with direct vs transitive hop-depth traversal and Tarjan SCC circular dependency candidate detection.
> - Maps Express, Fastify, Hono, Next.js App/Pages API, FastAPI, Flask, and Django routes in **API Explorer**.
> - Exports standalone SVG, high-DPI PNG, Mermaid diagrams, JSON graph data, and Markdown architecture documentation.
>
> What it does *not* do yet:
> - It never executes imported code.
> - Python parsing is structural (not CPython `ast` / tree-sitter yet).
> - Optional AI explanations exist behind a BYO-key interface with explicit user consent, and stay completely disabled by default.
>
> Live demo: https://justalto.github.io/repoatlas/
> Source (MIT): https://github.com/justalto/repoatlas
>
> I'd love feedback on parser edge cases, large-repo ergonomics, and which languages to prioritize next (Go/Rust vs Java).

---

## 2. Reddit (`r/webdev`, `r/typescript`, `r/opensource`)

**Title:**
`I built an open-source, zero-install codebase visualizer that runs AST parsing entirely in your browser (no API keys)`

**Key points to emphasize (tailor to each subreddit's self-promo rules):**
- Show the animated GIF first — developers evaluate visual tools in 3 seconds.
- Emphasize privacy: ZIP and local folder imports never leave the browser.
- Share one concrete technical challenge: bundling `typescript@5.9`'s `createSourceFile` inside a Vite Web Worker (vs TS 7 native Go binaries) and using Tarjan's SCC algorithm for cycle candidates.
- Invite PRs / language parser requests (link to `CONTRIBUTING.md`).

---

## 3. DEV Community Article Outline

**Title:** `Why I Built a Browser-Local Codebase Visualizer Instead of Another AI CLI`

1. **The problem**: Onboarding onto a 100+ file repo shouldn't require installing a Python environment, configuring an LLM key, and waiting 2 minutes for a CLI dump.
2. **Design decision — Zero-server, AST-first**:
   - Why `detected` vs `inferred` edges build trust.
   - Running the TypeScript Compiler API in a Web Worker.
   - Handling unauthenticated GitHub rate limits by fetching trees from `api.github.com` and file bodies from `raw.githubusercontent.com`.
3. **Architecture walkthrough** (embed Mermaid diagram exported directly from RepoAtlas on itself!).
4. **Honest limitations & roadmap**: Go/Rust/tree-sitter WASM, incremental diff maps for PRs, and VS Code extension.
5. **Try it & contribute** (links to live demo + MIT repo).

---

## 4. X / Twitter Launch Thread

**Tweet 1:**
Stop reading hundreds of files just to understand a new repo.

I built **RepoAtlas** — an open-source codebase visualizer that runs entirely in your browser.

No CLI. No API key. No uploads.

Live demo: https://justalto.github.io/repoatlas/
GitHub: https://github.com/justalto/repoatlas
[Attach demo.gif]

**Tweet 2:**
Under the hood:
- TypeScript Compiler AST parser in a Web Worker
- Structural Python parser (FastAPI, Flask, Django)
- Tarjan SCC circular dependency detection
- Direct vs transitive hop depth slider
- Every edge tagged `detected` vs `inferred`

**Tweet 3:**
Exports that actually fit your workflow:
→ Standalone dark/light SVG
→ 2x PNG for PRs & docs
→ GitHub-renderable Mermaid diagrams
→ JSON graph data
→ Full Markdown architecture report

MIT licensed. Contributions & parser PRs welcome.

---

## 5. Product Hunt Listing Copy

- **Tagline:** Understand any codebase visually — locally in your browser.
- **Short Description:** RepoAtlas turns GitHub repos, ZIP archives, and local folders into interactive architecture maps, dependency graphs, API explorers, and exportable docs with zero install or API keys.
- **First Comment:** Share why browser-local privacy + zero-setup AST visualization matters, ask makers which framework/language parser they need most.

---

## 6. 60-Second Demo Video Script

- **0:00–0:08**: Open Dashboard — show clean dark UI, live metrics on `pulseflow-platform`. Voiceover: *"Ever opened an unfamiliar repo and spent an hour jumping across 40 files? Meet RepoAtlas."*
- **0:08–0:22**: Switch to **Architecture Explorer**, click `workflowService.ts`, show inspector drawer + amber dashed cycle candidate link to `schedulerService.ts`.
- **0:22–0:34**: Switch to **Dependency Graph**, focus a module, drag the depth slider from `1` → `3` to contrast direct vs transitive links, toggle external packages.
- **0:34–0:44**: Click **API Explorer** → toggle **Visual API Map**, then hit `⌘K` to search `/worker/jobs` and jump straight into highlighted Python code.
- **0:44–0:54**: Open **Export Center**, preview Mermaid diagram + standalone SVG, click Download.
- **0:54–1:00**: Show `New Analysis` ZIP drop + GitHub URL bar. *"100% browser-local. MIT open source. Try RepoAtlas now."*
