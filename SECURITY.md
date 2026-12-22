# Security Policy

## Privacy & Threat Model

RepoAtlas is designed as a **local-first, static analysis application**:

- **No code execution:** Imported repository files are parsed strictly as text/AST structures and are never executed (`eval`, `Function`, dynamic script injection, or sandboxes are never used on user files).
- **No backend uploads:** ZIP archives, local folders, and analyzed snapshots stay in your browser memory and optional IndexedDB storage.
- **Public GitHub imports:** Requests go directly from your browser to `api.github.com` and `raw.githubusercontent.com`.
- **Optional credentials & AI keys:** Session tokens and BYO-key AI API keys are held **only in memory**, stripped before writing to IndexedDB, and never transmitted anywhere other than the provider endpoint you explicitly configure and consent to.

## Reporting a Vulnerability

If you discover a security vulnerability in RepoAtlas (for example, XSS via code previews, unsafe SVG/Mermaid rendering, or credential leakage):

1. Please **do not** disclose it publicly in an open issue before a fix is available.
2. Open a private GitHub Security Advisory via the repository's **Security** tab.
3. Include reproduction steps, impact assessment, and suggested remediation if available.

We aim to acknowledge reports within 72 hours.
