# Changelog

All notable changes to **RepoAtlas** are documented here.

## [1.0.0] - 2026-12-22

### Added
- Browser-local static analysis engine running inside a dedicated Web Worker.
- TypeScript Compiler AST parser (`typescript@5.9`) for `.ts`, `.tsx`, `.js`, `.jsx`, `.mts`, `.cts`, `.mjs`, `.cjs`.
- Indentation-aware structural Python parser (`.py`) with FastAPI, Flask, and Django route detection.
- Structural JSON (`package.json`, `tsconfig.json`), CSS, and HTML parsers.
- Repository importer supporting public GitHub URLs, `owner/repo` shorthand, ZIP archives (JSZip), local project folders/files, and built-in live-parsed sample repositories.
- Interactive **Architecture Explorer** (React Flow + Dagre layout) with layer filtering, edge confidence filtering (`detected` vs `inferred`), folder grouping expand/collapse, node details drawer, and SVG/PNG exports.
- Dedicated **Dependency Graph** view with direct vs transitive hop depth slider, external package toggle, and Tarjan SCC circular dependency candidate highlighting.
- **File Explorer** with folder tree, language filters, highlight.js syntax highlighting, metadata, and linked imports/dependents.
- **API Explorer** supporting Express, Fastify, Hono, Next.js App/Pages API, FastAPI, Flask, and Django with both table and visual map views.
- **Code Insights** generator surfacing evidence-backed observations (cycle candidates, entry points, hubs, coupling hotspots, largest files, orphan candidates, dependency concentration, and language distribution).
- Global `⌘K` / `Ctrl+K` search palette across files, modules, symbols, API routes, and packages.
- **Export Center** with live previews and downloads for SVG, PNG, Mermaid (Architecture & Dependencies), JSON graph data, Markdown documentation, and full Analysis Reports.
- **Saved Projects** persistence via IndexedDB with reopen, rename, export, delete, and clear-all controls.
- Optional BYO-key AI provider interface (OpenAI-compatible, Gemini, Anthropic, local Ollama) with explicit user consent gate.
- Futuristic dark mode default with optional light mode and responsive mobile navigation.
- MIT license, GitHub Actions CI, GitHub Pages deployment workflow, issue/PR templates, and community governance docs.
