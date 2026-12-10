# Architecture - ID Marketplace Tools

## Overview

Suite of web tools dan CLI untuk seller marketplace Indonesia. Target: non-technical sellers yang butuh tools praktis tanpa ribet.

## Tech Stack

This table is the source of truth for every new tool. Do not add a framework or build step without updating this file first.

| Layer | Technology | Reason |
|-------|-----------|--------|
| Web tools (default) | Node.js 22 + Express 4 | Single process, no build step, easy to curl-test and deploy |
| Web frontend | Vanilla HTML/CSS/JS in `public/` | No React/Vite/Tailwind build, fast daily iteration |
| CLI tools | Go 1.21+ or Python 3 stdlib | Fast binary or zero-dependency scripts |
| Storage | JSON files / SQLite (local-first) | Simple start, no external service required |
| Database (future) | PostgreSQL | Only when a tool genuinely needs shared state |
| Chrome Extensions | Manifest V3 | Future-proof, Chrome Web Store |

Legacy tools (#01-#35) use a mix of Node, Go, Python, and React. They stay as they are. New tools follow the policy above.

## Stack Policy

This repository accepts five shapes of tool. Pick the shape that fits the problem instead of
forcing everything into a web app.

| Shape | Stack | Entry point | Notes |
|-------|-------|-------------|-------|
| Web app | Node.js 22 + Express 4 | `server.js` + `public/index.html` | Default for interactive tools. Port is `8000 + project number`. |
| Web app (Python) | Python 3 stdlib | `index.html` or `public/index.html` | Uses `http.server`, no framework, no build step. |
| CLI | Go 1.21+ | `main.go` | Fast build, single binary, stdlib only. |
| CLI (Rust) | Rust 1.75+ edition 2021 | `src/main.rs` | Single static binary, `cargo test`, no crates.io dependency. |
| CLI (Python) | Python 3 stdlib | `main.py` or `cli.py` | Zero-dependency scripts for batch work and exports. |
| Chrome extension | Manifest V3 | `manifest.json` | No remote code, minimal permissions, all JS bundled locally. |

1. **New web tool:** Node.js 22 + Express, static frontend in `public/`, no bundler. Port is `8000 + project number` (e.g. #49 -> 8049). Python web tools use `http.server` only.
2. **New CLI tool:** Go, Rust, or Python stdlib only. No external dependency unless justified in the tool README. CLI tools do not need a port or HTML.
3. **New Chrome extension:** Manifest V3, `manifest_version: 3`, at least one JS file, and one of `background`, `action`, `content_scripts`, or `side_panel`. No remote scripts.
4. **Never** introduce React, Vite, Next.js, Tailwind, or another server framework for a new tool unless Architecture.md is updated first.
5. Every UI follows `DESIGN.md`. Every tool has `README.md`, tests, and a source-grounded default.
6. Code and comments in English, user-facing text in Bahasa Indonesia.

`scripts/check-tool-conventions.sh` enforces these shapes and rejects folders that mix them.
`.github/workflows/checks.yml` runs the matching test command per shape: `npm test` for Node,
`go vet` + `go test` for Go, `cargo fmt --check` + `cargo clippy` + `cargo test` for Rust,
`py_compile` + `unittest` for Python, and `node --check` + `node --test` for extensions.

Rust tools use the standard library only. A crate from crates.io is not allowed for a new tool,
the same way Python tools cannot import `requests` or `pandas`.

## Legacy Tools (Exempt)

These tools predate the convention checker. They are exempt from retrofitting and should not
be changed just to satisfy the checker. The list matches the current failures from
`scripts/check-all.sh` (46 tools pass, 14 are exempt).

| Tool | Exemption reason |
|------|------------------|
| `01-marketplace-fee-calculator` | No supported stack detected (no `package.json`, Go, Python, or Chrome manifest). |
| `02-listing-seo-analyzer` | Missing `test/`; `PORT` is not `8002`. |
| `04-fee-breakdown-calculator` | Python web tool has no `index.html` or `public/index.html`. |
| `06-dropship-calculator` | Python web tool has no `index.html` or `public/index.html`. |
| `08-komplain-response-generator` | Python web tool has no `index.html` or `public/index.html`. |
| `11-shipping-cost-estimator` | Missing `test/`; no `start` script; `PORT` is not `8011`. |
| `12-supplier-scorer` | Go web tool has no `public/index.html` and is not a CLI with `main.go`. |
| `13-competitor-price-monitor` | Missing `test/`; no `test` script; `PORT` is not `8013`. |
| `14-promo-cost-calculator` | Go web tool has no `public/index.html` and is not a CLI with `main.go`. |
| `16-listing-consistency-checker` | Missing `test/`; no `test` script; `PORT` is not `8016`. |
| `26-omzet-gabungan-tracker` | Missing `test/`; no `start` script. |
| `28-toco-migration-calculator` | Missing `test/`; no `test` script. |
| `32-fmcg-trend-analyzer` | Missing `test/`; no `test` script. |
| `35-program-diskon-checker` | Missing `test/`; no `test` script. |

Rules:

- New tools must pass `scripts/check-tool-conventions.sh`.
- CI checks only the `NN-*` folders changed in a PR or push, so this list does not block
  unrelated work.
- Fixing a legacy tool is welcome in a dedicated PR; remove it from this list once it passes.

## Project Structure

```
id-marketplace-tools/
├── NN-slug-tool/                # Web tool (default)
│   ├── server.js                # Express app, PORT = 8000 + NN
│   ├── lib/                     # Business logic
│   ├── public/
│   │   └── index.html           # Static UI, inline CSS/JS
│   ├── test/
│   │   └── *.test.js            # node:test or plain assert runner
│   ├── package.json             # express, start, test
│   └── README.md                # Run / Fitur / API / Test
├── NN-slug-cli/                 # CLI tool
│   ├── main.go                  # or server.py + public/ for legacy Python web tools
│   └── README.md
├── scripts/
│   └── check-tool-conventions.sh
├── research/
│   └── ideas-YYYY-MM-DD.json
├── README.md                    # One table row per tool
├── LESSONS.md                   # Dated entry per run
└── DESIGN.md                    # Visual contract
```

## Architecture Patterns

### Web Tools (Node + Express)
- `server.js` exposes JSON endpoints under `/api/` and serves `public/` statically.
- Business logic lives in `lib/` and is unit-tested without starting the server.
- `express.json({ limit: '64kb' })`; reject malformed JSON with 400 and oversized payloads with 413.
- Local-first: data lives in JSON files or in-memory; no auth unless a tool needs it.
- Bind to localhost in development and verify every endpoint with `curl` before commit.

### CLI Tools (Go / Python)
- Stdlib only, flag-based arguments, CSV/JSON input and output.
- Errors are checked and wrapped with context.
- Tests use table-driven cases (Go) or `test_*.py` (Python).

### Chrome Extensions (MV3)
- Background service worker, content scripts for scraping, popup UI.
- Storage: `chrome.storage.local`.

## Data Flow

```
User Input (Web/CLI/Extension)
    ↓
Parser/Validator
    ↓
Business Logic (fee, tax, audit, etc. in lib/)
    ↓
Output (JSON API / CSV export / letter / dashboard)
```

## Deployment

| Tool | Deploy Target |
|------|--------------|
| Web Tools | Node process (Railway/Fly/VPS) or local |
| CLI Tools | GitHub Releases (binary) or source |
| Extensions | Chrome Web Store |

## Scalability

- Web: stateless Express process, horizontal scaling possible.
- CLI: parallel processing where useful.
- Extensions: background sync for real-time updates.

## Security

- No API keys or secrets in code; use environment variables.
- Rate limiting for external API calls.
- Input validation on every endpoint.
- No sensitive data in logs or committed data files.
