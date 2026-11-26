import { spawn } from "node:child_process";
import { JsonRpcStreamParser, encodeMessage } from "./framing.mjs";
import { makeRequestKey, writeTape } from "./tape.mjs";

export function recordSession({
  command,
  outPath,
  stdin = process.stdin,
  stdout = process.stdout,
  stderr = process.stderr,
  env = process.env,
}) {
  if (!command || command.length === 0) {
    throw new Error("Missing server command after `--`.");
  }

  return new Promise((resolve, reject) => {
    const [cmd, ...args] = command;
    const child = spawn(cmd, args, {
      stdio: ["pipe", "pipe", "pipe"],
      env,
      shell: false,
    });

    const pending = new Map();
    const records = [];
    let seq = 0;
    let clientFraming = "ndjson";
    let flushed = false;

    const flushTape = () => {
      if (flushed) return;
      flushed = true;
      // Record any unanswered pending requests as dropped
      for (const [, p] of pending.entries()) {
        records.push({
          type: "exchange",
          seq: p.seq,
          ts: p.ts,
          latencyMs: Date.now() - p.startedAt,
          method: p.method,
          key: p.key,
          request: p.msg,
          response: null,
          dropped: true,
        });
      }
      pending.clear();
      records.sort((a, b) => a.seq - b.seq);
      writeTape(
        outPath,
        {
          recordedAt: new Date().toISOString(),
          command,
          framing: clientFraming,
        },
        records
      );
    };

    const clientParser = new JsonRpcStreamParser((msg, framing) => {
      clientFraming = framing;
      if (msg && Object.prototype.hasOwnProperty.call(msg, "id") && msg.method) {
        seq++;
        pending.set(String(msg.id), {
          seq,
          ts: new Date().toISOString(),
          startedAt: Date.now(),
          method: msg.method,
          key: makeRequestKey(msg),
          msg,
        });
      } else if (msg && msg.method && !Object.prototype.hasOwnProperty.call(msg, "id")) {
        seq++;
        records.push({
          type: "notification",
          seq,
          ts: new Date().toISOString(),
          direction: "client->server",
          method: msg.method,
          message: msg,
        });
      }
      if (!child.killed && child.stdin.writable) {
        child.stdin.write(encodeMessage(msg, framing));
      }
    });

    const serverParser = new JsonRpcStreamParser((msg, framing) => {
      if (msg && Object.prototype.hasOwnProperty.call(msg, "id") && !msg.method) {
        const keyId = String(msg.id);
        const reqInfo = pending.get(keyId);
        if (reqInfo) {
          pending.delete(keyId);
          records.push({
            type: "exchange",
            seq: reqInfo.seq,
            ts: reqInfo.ts,
            latencyMs: Date.now() - reqInfo.startedAt,
            method: reqInfo.method,
            key: reqInfo.key,
            request: reqInfo.msg,
            response: msg,
          });
        }
      } else if (msg && msg.method) {
        seq++;
        records.push({
          type: "notification",
          seq,
          ts: new Date().toISOString(),
          direction: "server->client",
          method: msg.method,
          message: msg,
        });
      }
      stdout.write(encodeMessage(msg, framing));
    });

    const onStdinData = (chunk) => clientParser.push(chunk);
    const onStdinEnd = () => {
      if (child.stdin.writable) child.stdin.end();
    };

    stdin.on("data", onStdinData);
    stdin.on("end", onStdinEnd);

    child.stdout.on("data", (chunk) => serverParser.push(chunk));
    child.stderr.on("data", (chunk) => stderr.write(chunk));

    child.on("error", (err) => {
      stdin.off("data", onStdinData);
      stdin.off("end", onStdinEnd);
      flushTape();
      reject(err);
    });

    child.on("close", (code) => {
      stdin.off("data", onStdinData);
      stdin.off("end", onStdinEnd);
      flushTape();
      resolve({ code: code ?? 0, recordsCount: records.length, outPath });
    });
  });
}
