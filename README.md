<p align="center"><a href="https://mrzroot.github.io/mcptape/"><picture><source media="(prefers-color-scheme: dark)" srcset=".github/assets/mrz-banner-dark.svg"><img src=".github/assets/mrz-banner-light.svg" alt="mcptape (ام‌سی‌پی‌تیپ): MCP VCR & chaos proxy" width="100%"></picture></a></p>

# mcptape

> **Deterministic VCR flight recorder, offline replay proxy, chaos injector, and schema diff tool for MCP stdio servers.**

[فارسی](README.fa.md) · [Interactive Demo & Docs](https://mrzroot.github.io/mcptape/)

AI coding agents (Claude Code, Cursor, Gemini CLI, Codex) talk to Model Context Protocol (MCP) servers over `stdio`. Testing those integrations in CI is slow, flaky, and expensive when every test run hits live APIs or LLMs.

`mcptape` records real JSON-RPC 2.0 traffic into deterministic `.tape.jsonl` cassettes, replays them offline as a real stdio MCP server, injects reproducible faults to test agent resilience, and catches breaking `tools/list` schema regressions before they ship.

The browser studio compares two cassette schemas and shows the method, response state, and recorded duration for each exchange. Use the playback slider to follow the same position in both recordings.

## Features

- **Zero runtime dependencies** (Node.js 18+ ESM, plus TypeScript declarations in `src/index.d.ts`).
- **Framing-aware**: supports both newline-delimited JSON (NDJSON) and LSP-style `Content-Length` framing.
- **Offline CI replay**: serve recorded tool calls without API keys, network access, or LLM cost.
- **Deterministic chaos proxy**: inject `latency`, `error`, `malformed`, `drop`, or `truncate` faults globally or scoped to `--tool <name>` with `--seed`.
- **Schema & shape diff**: fail CI (`exit 1`) when an MCP server removes a tool, adds a required parameter, removes a parameter, or changes parameter types.

## Install

```bash
npm install -g mcptape
# or run directly from repo:
node bin/mcptape.mjs --help
```

## Quick Start

### 1. Record a real MCP session

```bash
mcptape record --out fixtures/github.tape.jsonl -- npx -y @modelcontextprotocol/server-github
```

### 2. Replay offline in CI (zero network, zero cost)

Point your MCP client config at `mcptape replay`:

```bash
mcptape replay fixtures/github.tape.jsonl
```

### 3. Chaos-test your AI agent's error handling

```bash
# Inject JSON-RPC error -32099 on 50% of calls to `create_issue`
mcptape replay fixtures/github.tape.jsonl --chaos error --fail-rate 0.5 --tool create_issue --seed 42

# Simulate a slow upstream MCP tool (400ms latency)
mcptape replay fixtures/github.tape.jsonl --chaos latency --latency-ms 400 --tool search_code
```

### 4. Catch breaking MCP schema changes in CI

```bash
mcptape diff fixtures/v1.tape.jsonl fixtures/v2.tape.jsonl --json
```

Exits `0` if backwards-compatible, `1` if any tool was removed, a required parameter was added, a parameter was removed, or a parameter type changed.

### 5. Inspect a cassette

```bash
mcptape inspect fixtures/github.tape.jsonl --json
```

## Running Tests

```bash
npm test
```

## License

[MIT](LICENSE)
