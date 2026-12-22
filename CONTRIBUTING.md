# Contributing to RepoAtlas

Thank you for your interest in contributing to **RepoAtlas**! Every improvement — from bug fixes and parser upgrades to documentation and UI polish — helps developers understand unfamiliar codebases faster.

## Development Setup

```bash
git clone https://github.com/justalto/repoatlas.git
cd repoatlas
npm install
npm run dev
```

## Quality Checks Before Opening a PR

```bash
npm run typecheck
npm test
npm run build
```

## Good First Areas to Contribute

- **Language Parsers (`src/core/parsers/`)**: Add Go, Rust, Java, Ruby, or PHP structural parsers.
- **API Route Detection**: Add support for NestJS, Koa, Gin, or Spring Boot route patterns.
- **Graph Visualization (`src/components/graphs/`)**: Improve grouping ergonomics, layout presets, or keyboard navigation.
- **Export Formats (`src/core/export/`)**: Add PlantUML, DOT/Graphviz, or static HTML report export.
- **Accessibility & Docs**: Improve ARIA labels, screen-reader hints, and tutorials.

## Contribution Rules

1. Never execute imported repository source code.
2. Keep core analysis 100% browser-local with zero mandatory API keys.
3. Clearly distinguish `detected` facts from `inferred` heuristics.
4. Never commit API keys, tokens, or personal credentials.
5. Add Vitest unit tests for parser or analysis engine changes.

## Pull Request Process

1. Fork the repository and create a branch (`git checkout -b feat/your-feature`).
2. Make focused, well-documented changes.
3. Ensure `npm run typecheck`, `npm test`, and `npm run build` pass.
4. Open a Pull Request describing the motivation, changes, and test results.
