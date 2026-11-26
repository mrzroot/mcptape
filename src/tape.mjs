import fs from "node:fs";
import path from "node:path";

/**
 * Tape cassette format (.tape.jsonl):
 * Line 1: {"type":"meta","version":1,"recordedAt":"...","command":[...]}
 * Subsequent lines:
 *   {"type":"exchange","seq":1,"ts":...,"latencyMs":12,"method":"tools/call","key":"...","request":{...},"response":{...}}
 *   {"type":"notification","seq":2,"ts":...,"direction":"server->client","method":"...","message":{...}}
 */

export function makeRequestKey(msg) {
  const method = msg?.method ?? "";
  const params = msg?.params ?? null;
  if (method === "tools/call" && params && typeof params === "object") {
    return `${method}:${params.name ?? ""}:${stableStringify(params.arguments ?? {})}`;
  }
  if (method === "resources/read" && params && typeof params === "object") {
    return `${method}:${params.uri ?? ""}`;
  }
  if (method === "prompts/get" && params && typeof params === "object") {
    return `${method}:${params.name ?? ""}:${stableStringify(params.arguments ?? {})}`;
  }
  if (method === "initialize") {
    return "initialize";
  }
  return `${method}:${stableStringify(params)}`;
}

export function stableStringify(val) {
  if (val === null || val === undefined) return "null";
  if (typeof val !== "object") return JSON.stringify(val);
  if (Array.isArray(val)) return `[${val.map(stableStringify).join(",")}]`;
  const keys = Object.keys(val).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(val[k])}`).join(",")}}`;
}

export function writeTape(filePath, meta, records) {
  fs.mkdirSync(path.dirname(path.resolve(filePath)), { recursive: true });
  const lines = [JSON.stringify({ type: "meta", version: 1, ...meta })];
  for (const rec of records) {
    lines.push(JSON.stringify(rec));
  }
  fs.writeFileSync(filePath, lines.join("\n") + "\n", "utf8");
}

export function readTape(filePath) {
  const raw = fs.readFileSync(filePath, "utf8");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  let meta = { version: 1 };
  const exchanges = [];
  const notifications = [];

  for (const line of lines) {
    const entry = JSON.parse(line);
    if (entry.type === "meta") {
      meta = entry;
    } else if (entry.type === "exchange") {
      exchanges.push(entry);
    } else if (entry.type === "notification") {
      notifications.push(entry);
    }
  }
  return { meta, exchanges, notifications };
}
