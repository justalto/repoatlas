<p align="center">
  <img src="docs/assets/banner.jpg" alt="RepoAtlas — Understand Any Codebase. Visually." width="100%" />
</p>

<p align="center">
  <img src="docs/assets/logo.svg" alt="RepoAtlas Logo" width="56" height="56" />
</p>

<h1 align="center">RepoAtlas</h1>

<p align="center">
  <strong>Understand Any Codebase. Visually.</strong>
  <br />
  Stop reading hundreds of files. Start understanding the entire codebase visually.
</p>

<p align="center">
  <a href="https://justalto.github.io/repoatlas/"><img src="https://img.shields.io/badge/Live%20Demo-justalto.github.io%2Frepoatlas-8B5CF6?style=for-the-badge" alt="Live Demo" /></a>
  <a href="https://github.com/justalto/repoatlas/actions/workflows/ci.yml"><img src="https://github.com/justalto/repoatlas/actions/workflows/ci.yml/badge.svg" alt="CI Status" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-38BDF8.svg?style=for-the-badge" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/API%20Key-Not%20Required-10B981?style=for-the-badge" alt="Zero API Key Required" />
</p>

<p align="center">
  <a href="https://justalto.github.io/repoatlas/">Live Demo</a> &nbsp;·&nbsp;
  <a href="#features">Features</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="#supported-languages">Supported Languages</a> &nbsp;·&nbsp;
  <a href="#privacy--security">Privacy</a> &nbsp;·&nbsp;
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

---

## Why RepoAtlas?

Onboarding onto an unfamiliar codebase is slow: you grep for entry points, bounce between dozens of files, and piece together imports, API routes, and module boundaries in your head.

**RepoAtlas** solves this directly in your browser — with **no CLI setup, no mandatory AI API key, and zero server uploads**. Paste a public GitHub URL, drop a ZIP archive, or select a local project folder to get an interactive visual map in seconds.

## Demo

<p align="center">
  <img src="docs/assets/demo.gif" alt="RepoAtlas interactive walkthrough" width="100%" />
</p>

## Screenshots

<table>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/01-dashboard.png" alt="RepoAtlas Dashboard" />
      <p align="center"><em>Dashboard with real IndexedDB analysis metrics</em></p>
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/02-architecture.png" alt="Architecture Explorer" />
      <p align="center"><em>Interactive Architecture Explorer (React Flow + Dagre)</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/04-dependencies.png" alt="Dependency Graph" />
      <p align="center"><em>Dependency Graph with direct vs transitive depth</em></p>
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/05-file-explorer.png" alt="File Explorer" />
      <p align="center"><em>File Explorer with syntax highlighting & module links</em></p>
    </td>
  </tr>
  <tr>
    <td width="50%">
      <img src="docs/assets/screenshots/06-api-explorer.png" alt="API Explorer" />
      <p align="center"><em>Detected API endpoints across Express, Fastify & FastAPI</em></p>
    </td>
    <td width="50%">
      <img src="docs/assets/screenshots/09-export-center.png" alt="Export Center" />
      <p align="center"><em>Export Center — SVG, PNG, Mermaid, JSON & Markdown</em></p>
    </td>
  </tr>
</table>

## Features

- **Zero-Install Repository Importer** — Import any public GitHub URL (`owner/repo` shorthand supported), drag-and-drop a `.zip` archive, select a local folder, or explore built-in sample repositories parsed live.
- **Browser-Local Static Analysis Engine** — Runs off the main thread in a Web Worker using the **TypeScript Compiler AST API** (`typescript@5.9`) and an indentation-aware **Python structural parser**.
- **Interactive Architecture Explorer** — Zoom, pan, search, filter by layer (`entry`, `route`, `controller`, `service`, `component`, `state`, `data`, `utility`), filter by relationship confidence (`detected` vs `inferred`), collapse/expand folder groups for larger repos, and inspect node symbols/imports/dependents.
- **Dependency Graph** — Separate dependency explorer showing internal imports, external package references, direct vs transitive hop depth traversal, and **Tarjan SCC** circular dependency candidates.
- **File Explorer** — Folder tree, path search, file-type filter, syntax-highlighted code viewer (`highlight.js`), metadata, and clickable links to importers/imports and graph nodes.
- **API Explorer** — Detects common routes, HTTP methods, handlers, and middleware for **Express, Fastify, Hono, Next.js App/Pages API, FastAPI, Flask, and Django**, with both table and visual relationship map views.
- **Evidence-Backed Code Insights** — Surfaces largest files, most connected modules, possible circular dependencies, orphan module candidates, high-coupling hotspots, entry points, dependency concentration, and language mix.
- **Global Search (`⌘K` / `Ctrl+K`)** — Instant search across files, modules, functions, classes, components, API routes, and packages.
- **Export Center** — Generate and download standalone **SVG**, high-DPI **PNG**, **Mermaid** diagrams (architecture & dependencies), **JSON** graph data, **Markdown** documentation, and full Analysis Reports.
- **Local Persistence (IndexedDB)** — Save, rename, reopen, export, delete, or wipe analyzed snapshots locally.
- **Optional BYO-Key AI Interface** — Core features work 100% without AI. Optional provider support (OpenAI-compatible, Gemini, Anthropic, local Ollama) is gated behind explicit user consent and never persists API keys.
- **Theme & Responsive UX** — Futuristic dark mode by default, optional light mode, and mobile-friendly navigation.

## Example Architecture Diagram

Every repository analyzed in RepoAtlas can be exported as a GitHub-renderable Mermaid diagram:

```mermaid
flowchart LR
  subgraph frontend["src"]
    main["main.tsx (Entry Point)"]
    app["App.tsx (Component)"]
    hook["useWorkflows.ts (State)"]
    client["apiClient.ts (Service)"]
  end
  subgraph backend["src/server"]
    server["server.ts (Entry Point)"]
    routes["workflows.ts (Routes)"]
    ctrl["workflowController.ts (Controller)"]
    svcA["workflowService.ts (Service)"]
    svcB["schedulerService.ts (Service)"]
    repo["workflowRepository.ts (Data)"]
  end
  main --> app --> hook --> client
  server --> routes --> ctrl --> svcA --> repo
  svcA -. "cycle" .-> svcB
  svcB -. "cycle" .-> svcA
```

## Quick Start

Use the live web app immediately:

**[https://justalto.github.io/repoatlas/](https://justalto.github.io/repoatlas/)**

Or run locally in under a minute:

```bash
git clone https://github.com/justalto/repoatlas.git
cd repoatlas
npm install
npm run dev
```

## Installation & Scripts

| Command | Description |
| :--- | :--- |
| `npm install` | Install dependencies |
| `npm run dev` | Start Vite development server |
| `npm run typecheck` | Run strict TypeScript checking (`tsc -b`) |
| `npm test` | Run Vitest unit tests |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |

## Supported Languages

| Language | Extensions | Parser Engine | Extracted Constructs |
| :--- | :--- | :--- | :--- |
| TypeScript / TSX | `.ts`, `.mts`, `.cts`, `.tsx` | TypeScript Compiler AST API | Imports, re-exports, dynamic `import()`, `require()`, exports, functions, classes, methods, React components, hooks, interfaces, types, Express/Fastify/Hono/Next.js routes |
| JavaScript / JSX | `.js`, `.mjs`, `.cjs`, `.jsx` | TypeScript Compiler AST API | Same as above |
| Python | `.py`, `.pyw` | Indentation-aware structural parser | `import`, `from ... import`, relative dots, `__all__`, classes, methods, functions/async functions, decorators, FastAPI/Flask/Django routes |
| JSON | `.json` | Structural JSON parser | `package.json` dependencies & entry hints, `tsconfig.json` path aliases |
| CSS | `.css`, `.scss` | Structural CSS scanner | `@import` edges, CSS custom properties |
| HTML | `.html`, `.htm` | DOMParser / fallback scanner | Local `<script src>`, `<link rel="stylesheet">`, document title |

## Technology Stack

- **Frontend:** React 19, TypeScript 5.9, Vite 8, Tailwind CSS
- **Graph Visualization:** React Flow (`@xyflow/react`), Dagre (`@dagrejs/dagre`)
- **Static Analysis:** TypeScript Compiler API, custom structural Python/JSON/CSS/HTML parsers, Web Workers
- **Archives & Exports:** JSZip, Mermaid, native SVG/Canvas PNG generation
- **Syntax Highlighting:** `highlight.js`
- **Persistence:** IndexedDB (`idb`)
- **Testing:** Vitest, jsdom, Playwright

## RepoAtlas Architecture

```mermaid
flowchart LR
  Input["GitHub URL / ZIP / Local / Sample"] --> Importer["Importers (ignoreRules, JSZip, GitHub API)"]
  Importer --> Worker["Web Worker (analyzer.ts)"]
  Worker --> Parsers["Parsers (TS AST / Python / JSON / CSS / HTML)"]
  Parsers --> Resolver["Path & Alias Resolver"]
  Resolver --> Graph["Dependency Engine (Tarjan SCC)"]
  Graph --> Arch["Architecture Layer Classifier"]
  Graph --> Insights["Evidence-Backed Insights"]
  Graph --> Search["Global Search Index"]
  Arch --> Views["React Flow Views & Inspector"]
  Graph --> Export["Export Center (SVG / PNG / Mermaid / JSON / MD)"]
  Arch --> IDB["Local IndexedDB Storage"]
```

## Privacy & Security

- **Zero code execution:** Imported repository files are analyzed strictly as text/AST structures — never executed.
- **Zero backend uploads:** ZIP archives, local folders, and saved projects remain exclusively in your browser memory and IndexedDB.
- **Direct GitHub fetching:** Public repository trees load from `api.github.com` and file bodies from `raw.githubusercontent.com` to conserve rate limits.
- **Optional credentials stay in memory:** Optional GitHub tokens and AI API keys are never persisted to IndexedDB or hardcoded.
- See [SECURITY.md](SECURITY.md) for the complete threat model.

## Limitations

- Python parsing uses a fast browser-local structural parser rather than CPython `ast` or tree-sitter WASM; complex dynamic imports or metaprogramming may be missed.
- API route detection covers common framework conventions and does not execute runtime routers or custom wrappers.
- Unauthenticated GitHub API requests are subject to GitHub's 60 requests/hour quota; large repositories can be analyzed locally via ZIP upload with no quota limit.
- To maintain smooth 60fps rendering, flat graph views cap simultaneously visible nodes and automatically group folders on larger repositories.
- Insights labeled `inferred` or `candidate` are structural heuristics, not confirmed bugs.

## Roadmap

- [ ] Add Go, Rust, and Java structural parsers (`tree-sitter` WASM opt-in)
- [ ] PR diff architecture overlay showing impacted modules and blast radius
- [ ] Interactive path-finder ("trace shortest import path between A and B")
- [ ] Shareable static HTML bundle export
- [ ] Keyboard navigation and accessibility audit enhancements

## Contributing

Contributions of all sizes are welcome! Check [CONTRIBUTING.md](CONTRIBUTING.md) and look for issues labeled `good first issue` or `help wanted`.

## License

Released under the [MIT License](LICENSE).

---

<p align="center">
  If RepoAtlas helps you understand your codebase, consider starring this repository ⭐
</p>
