import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

import {
  JsonRpcStreamParser,
  encodeMessage,
  diffTapes,
  inspectTape,
  readTape,
} from "../src/index.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLI_PATH = path.resolve(__dirname, "../bin/mcptape.mjs");
const MOCK_SERVER = path.resolve(__dirname, "./mock-mcp-server.mjs");

function runStdioRpc(cmd, args, requests, { framing = "ndjson", env = {} } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, {
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env, ...env },
    });
    const responses = [];
    const rawLines = [];
    let stderr = "";
    const parser = new JsonRpcStreamParser(
      (msg) => responses.push(msg),
      (raw) => rawLines.push(raw)
    );

    child.stdout.on("data", (c) => parser.push(c));
    child.stderr.on("data", (c) => (stderr += c.toString("utf8")));
    child.on("error", reject);
    child.on("close", (code) => resolve({ code, responses, rawLines, stderr }));

    for (const req of requests) {
      child.stdin.write(encodeMessage(req, framing));
    }
    child.stdin.end();
  });
}

test("record -> inspect -> replay roundtrip works for NDJSON and Content-Length", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mcptape-test-"));
  const tapePath = path.join(tmpDir, "session.tape.jsonl");
  const requests = [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { clientInfo: { name: "test" } } },
    { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} },
    {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "lookup_user", arguments: { user_id: "u_42" } },
    },
  ];

  // Record with NDJSON
  const rec = await runStdioRpc(
    process.execPath,
    [CLI_PATH, "record", "--out", tapePath, "--", process.execPath, MOCK_SERVER],
    requests
  );
  assert.equal(rec.code, 0);
  assert.equal(rec.responses.length, 3);
  assert.ok(fs.existsSync(tapePath));

  const summary = inspectTape(tapePath);
  assert.equal(summary.exchanges, 3);
  assert.deepEqual(summary.toolsListed, ["lookup_user", "ping"]);
  assert.equal(summary.toolsCalled.lookup_user, 1);

  // Replay offline (without spawning mock server) using Content-Length framing
  const rep = await runStdioRpc(
    process.execPath,
    [CLI_PATH, "replay", tapePath],
    requests,
    { framing: "content-length" }
  );
  assert.equal(rep.code, 0);
  assert.equal(rep.responses.length, 3);
  assert.deepEqual(rep.responses[2].result, rec.responses[2].result);
});

test("replay injects deterministic chaos error and latency", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mcptape-chaos-"));
  const tapePath = path.join(tmpDir, "chaos.tape.jsonl");
  const requests = [
    { jsonrpc: "2.0", id: 1, method: "tools/list", params: {} },
    {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/call",
      params: { name: "lookup_user", arguments: { user_id: "u_1" } },
    },
  ];

  await runStdioRpc(
    process.execPath,
    [CLI_PATH, "record", "--out", tapePath, "--", process.execPath, MOCK_SERVER],
    requests
  );

  // Inject error ONLY on tool lookup_user
  const errReplay = await runStdioRpc(
    process.execPath,
    [CLI_PATH, "replay", tapePath, "--chaos", "error", "--fail-rate", "1", "--tool", "lookup_user"],
    requests
  );
  assert.equal(errReplay.responses.length, 2);
  assert.ok(errReplay.responses[0].result, "tools/list should succeed");
  assert.equal(errReplay.responses[1].error.code, -32099);

  // Inject latency
  const started = Date.now();
  const latReplay = await runStdioRpc(
    process.execPath,
    [CLI_PATH, "replay", tapePath, "--chaos", "latency", "--latency-ms", "60", "--tool", "lookup_user"],
    requests
  );
  const elapsed = Date.now() - started;
  assert.equal(latReplay.responses.length, 2);
  assert.ok(elapsed >= 50, `Expected >=50ms delay, got ${elapsed}ms`);
});

test("diff detects breaking MCP tools/list schema regressions", async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mcptape-diff-"));
  const v1Tape = path.join(tmpDir, "v1.tape.jsonl");
  const v2Tape = path.join(tmpDir, "v2.tape.jsonl");
  const requests = [{ jsonrpc: "2.0", id: 1, method: "tools/list", params: {} }];

  await runStdioRpc(
    process.execPath,
    [CLI_PATH, "record", "--out", v1Tape, "--", process.execPath, MOCK_SERVER],
    requests,
    { env: { MOCK_MCP_VERSION: "v1" } }
  );
  await runStdioRpc(
    process.execPath,
    [CLI_PATH, "record", "--out", v2Tape, "--", process.execPath, MOCK_SERVER],
    requests,
    { env: { MOCK_MCP_VERSION: "v2" } }
  );

  const report = diffTapes(v1Tape, v2Tape);
  assert.equal(report.compatible, false);
  const kinds = report.breaking.map((b) => b.kind).sort();
  assert.deepEqual(kinds, ["param_type_changed", "required_param_added", "tool_removed"]);

  // CLI exit code should be 1 on breaking schema diff
  const diffCli = await runStdioRpc(process.execPath, [CLI_PATH, "diff", v1Tape, v2Tape, "--json"], []);
  assert.equal(diffCli.code, 1);
  assert.equal(readTape(v1Tape).exchanges.length, 1);
});

test("latency chaos scoped with --tool delays only that tool", async () => {
  const { createReplayEngine } = await import("../src/replayer.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mcptape-lat-"));
  const tape = path.join(dir, "t.jsonl");
  const call = (id, name) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: {} } });
  fs.writeFileSync(tape, [
    { type: "meta", version: 1 },
    { type: "exchange", request: call(1, "slow"), response: { jsonrpc: "2.0", id: 1, result: {} } },
    { type: "exchange", request: call(2, "fast"), response: { jsonrpc: "2.0", id: 2, result: {} } },
  ].map((x) => JSON.stringify(x)).join("\n") + "\n");
  const engine = createReplayEngine(tape, { chaos: "latency", latencyMs: 300, tool: "slow" });
  const time = async (msg) => { const t = Date.now(); await engine.handleRequest(msg); return Date.now() - t; };
  assert.ok((await time(call(1, "slow"))) >= 280);
  assert.ok((await time(call(2, "fast"))) < 150);
});
