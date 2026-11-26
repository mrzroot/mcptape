import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { recordSession } from "./recorder.mjs";
import { replaySession } from "./replayer.mjs";
import { diffTapes, inspectTape } from "./diff.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_VERSION = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../package.json"), "utf8")
).version;

function helpText() {
  return `mcptape v${PKG_VERSION} — VCR flight recorder, offline replay & chaos proxy for MCP stdio servers

Usage:
  mcptape record --out <file.tape.jsonl> -- <server-cmd> [args...]
  mcptape replay <file.tape.jsonl> [--chaos none|latency|error|malformed|drop|truncate] [--latency-ms N] [--fail-rate 0..1] [--tool name] [--seed N]
  mcptape diff <old.tape.jsonl> <new.tape.jsonl> [--json]
  mcptape inspect <file.tape.jsonl> [--json]
  mcptape --version | --help
`;
}

export async function main(argv, io = { stdout: process.stdout, stderr: process.stderr }) {
  if (argv.length === 0 || argv.includes("-h") || argv.includes("--help")) {
    io.stdout.write(helpText());
    return 0;
  }
  if (argv.includes("-v") || argv.includes("--version")) {
    io.stdout.write(`${PKG_VERSION}\n`);
    return 0;
  }

  const sub = argv[0];
  const rest = argv.slice(1);

  if (sub === "record") {
    const sep = rest.indexOf("--");
    if (sep === -1 || sep === rest.length - 1) {
      io.stderr.write("Error: `mcptape record` requires `-- <server-command>`.\n");
      return 2;
    }
    const flags = rest.slice(0, sep);
    const command = rest.slice(sep + 1);
    let outPath = "session.tape.jsonl";
    for (let i = 0; i < flags.length; i++) {
      if ((flags[i] === "--out" || flags[i] === "-o") && flags[i + 1]) {
        outPath = flags[++i];
      }
    }
    const result = await recordSession({ command, outPath });
    return result.code;
  }

  if (sub === "replay") {
    const tapePath = rest[0];
    if (!tapePath || tapePath.startsWith("-")) {
      io.stderr.write("Error: `mcptape replay` requires <file.tape.jsonl>.\n");
      return 2;
    }
    let chaos = "none";
    let latencyMs = 0;
    let failRate;
    let tool = null;
    let seed = 1337;
    for (let i = 1; i < rest.length; i++) {
      const f = rest[i];
      if (f === "--chaos" && rest[i + 1]) chaos = rest[++i];
      else if (f === "--latency-ms" && rest[i + 1]) latencyMs = Number(rest[++i]);
      else if (f === "--fail-rate" && rest[i + 1]) failRate = Number(rest[++i]);
      else if (f === "--tool" && rest[i + 1]) tool = rest[++i];
      else if (f === "--seed" && rest[i + 1]) seed = Number(rest[++i]);
    }
    const res = await replaySession({ tapePath, chaos, latencyMs, failRate, tool, seed });
    return res.code;
  }

  if (sub === "diff") {
    const json = rest.includes("--json");
    const files = rest.filter((a) => !a.startsWith("-"));
    if (files.length < 2) {
      io.stderr.write("Error: `mcptape diff` requires <old.tape.jsonl> <new.tape.jsonl>.\n");
      return 2;
    }
    const report = diffTapes(files[0], files[1]);
    if (json) {
      io.stdout.write(JSON.stringify(report, null, 2) + "\n");
    } else {
      io.stdout.write(
        `MCP Schema Diff: ${report.compatible ? "COMPATIBLE" : "BREAKING"} (${report.breaking.length} breaking, ${report.nonBreaking.length} non-breaking, ${report.shapeDrift.length} response shape drifts)\n`
      );
      for (const b of report.breaking) io.stdout.write(`  [BREAKING] ${b.detail}\n`);
      for (const n of report.nonBreaking) io.stdout.write(`  [INFO]     ${n.detail}\n`);
      for (const d of report.shapeDrift) io.stdout.write(`  [DRIFT]    ${d.key}: ${d.before} -> ${d.after}\n`);
    }
    return report.compatible ? 0 : 1;
  }

  if (sub === "inspect") {
    const json = rest.includes("--json");
    const file = rest.find((a) => !a.startsWith("-"));
    if (!file) {
      io.stderr.write("Error: `mcptape inspect` requires <file.tape.jsonl>.\n");
      return 2;
    }
    const summary = inspectTape(file);
    if (json) {
      io.stdout.write(JSON.stringify(summary, null, 2) + "\n");
    } else {
      io.stdout.write(
        `Tape: ${file}\nExchanges: ${summary.exchanges} | Notifications: ${summary.notifications} | Errors: ${summary.errors} | Dropped: ${summary.dropped} | Avg Latency: ${summary.avgLatencyMs}ms\nTools Listed: ${summary.toolsListed.join(", ") || "-"}\nTools Called: ${Object.entries(summary.toolsCalled).map(([k, v]) => `${k}(${v})`).join(", ") || "-"}\n`
      );
    }
    return 0;
  }

  io.stderr.write(`Unknown command: ${sub}\n`);
  return 2;
}
