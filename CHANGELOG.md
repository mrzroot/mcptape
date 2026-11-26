# Changelog

All notable changes to `mcptape` are documented in this file.

## [1.0.0] - 2026-11-26

### Added
- `mcptape record`: transparent stdio JSON-RPC 2.0 recorder supporting both NDJSON and `Content-Length` framing.
- `mcptape replay`: offline deterministic cassette server with chaos injection (`latency`, `error`, `malformed`, `drop`, `truncate`), `--tool` targeting, and seeded PRNG (`--seed`).
- `mcptape diff`: MCP `tools/list` schema regression detector (removed tools, added required params, removed params, type changes) and response shape drift reporting with `--json` and CI exit code `1` on breaking changes.
- `mcptape inspect`: summary report for recorded exchanges, latency, errors, and invoked tools.
- Interactive bilingual (EN / فارسی) browser cassette inspector & chaos simulator on GitHub Pages.
