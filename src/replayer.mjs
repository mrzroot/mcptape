import { JsonRpcStreamParser, encodeMessage } from "./framing.mjs";
import { makeRequestKey, readTape } from "./tape.mjs";

const VALID_CHAOS = new Set(["none", "latency", "error", "malformed", "drop", "truncate"]);

/**
 * Deterministic PRNG (Mulberry32) so chaos replay is reproducible in CI.
 */
function createRng(seed = 42) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createReplayEngine(tapePath, options = {}) {
  const { meta, exchanges } = readTape(tapePath);
  const chaos = options.chaos ?? "none";
  if (!VALID_CHAOS.has(chaos)) {
    throw new Error(`Invalid chaos mode "${chaos}". Expected one of: ${[...VALID_CHAOS].join(", ")}`);
  }
  const latencyMs = Number(options.latencyMs ?? 0);
  const failRate = options.failRate !== undefined ? Number(options.failRate) : chaos === "none" ? 0 : 1;
  const targetTool = options.tool || null;
  const rng = createRng(options.seed ?? 1337);

  // Build ordered queues per exact key AND per method fallback
  const byKey = new Map();
  const byMethod = new Map();
  for (const ex of exchanges) {
    if (!byKey.has(ex.key)) byKey.set(ex.key, []);
    byKey.get(ex.key).push(ex);
    if (!byMethod.has(ex.method)) byMethod.set(ex.method, []);
    byMethod.get(ex.method).push(ex);
  }
  const keyCursors = new Map();
  const methodCursors = new Map();

  function lookupExchange(msg) {
    const key = makeRequestKey(msg);
    const list = byKey.get(key);
    if (list && list.length > 0) {
      const idx = keyCursors.get(key) ?? 0;
      keyCursors.set(key, idx + 1);
      return list[Math.min(idx, list.length - 1)];
    }
    const methodList = byMethod.get(msg.method);
    if (methodList && methodList.length > 0) {
      const idx = methodCursors.get(msg.method) ?? 0;
      methodCursors.set(msg.method, idx + 1);
      return methodList[Math.min(idx, methodList.length - 1)];
    }
    return null;
  }

  function matchesTargetTool(msg) {
    if (!targetTool) return true;
    return msg?.method === "tools/call" && msg?.params?.name === targetTool;
  }

  async function handleRequest(msg) {
    // Notifications have no id -> no response
    if (!msg || !Object.prototype.hasOwnProperty.call(msg, "id") || !msg.method) {
      return null;
    }

    const shouldChaos = chaos !== "none" && matchesTargetTool(msg) && rng() < failRate;
    // Latency chaos delays only the selected requests; without chaos, --latency-ms is a global delay.
    const delay = chaos === "latency" ? (shouldChaos ? Math.max(latencyMs, 50) : 0) : latencyMs;
    if (delay > 0) {
      await new Promise((r) => setTimeout(r, delay));
    }

    if (shouldChaos) {
      if (chaos === "drop") {
        return { action: "drop" };
      }
      if (chaos === "malformed") {
        return { action: "raw", payload: "{malformed-json-from-mcptape-chaos\n" };
      }
      if (chaos === "error") {
        return {
          action: "json",
          payload: {
            jsonrpc: "2.0",
            id: msg.id,
            error: {
              code: -32099,
              message: `mcptape chaos injected error for ${msg.method}`,
              data: { chaos: "error", tool: msg?.params?.name ?? null },
            },
          },
        };
      }
    }

    const hit = lookupExchange(msg);
    if (!hit || !hit.response) {
      return {
        action: "json",
        payload: {
          jsonrpc: "2.0",
          id: msg.id,
          error: {
            code: -32004,
            message: `mcptape: no recorded response for ${makeRequestKey(msg)}`,
          },
        },
      };
    }

    const response = structuredClone(hit.response);
    response.id = msg.id;

    if (shouldChaos && chaos === "truncate") {
      const raw = JSON.stringify(response);
      const cut = Math.max(4, Math.floor(raw.length / 2));
      return { action: "raw", payload: raw.slice(0, cut) + "\n" };
    }

    return { action: "json", payload: response };
  }

  return { meta, handleRequest };
}

export function replaySession({
  tapePath,
  chaos = "none",
  latencyMs = 0,
  failRate,
  tool = null,
  seed = 1337,
  stdin = process.stdin,
  stdout = process.stdout,
}) {
  const engine = createReplayEngine(tapePath, { chaos, latencyMs, failRate, tool, seed });

  return new Promise((resolve) => {
    let queue = Promise.resolve();
    const parser = new JsonRpcStreamParser((msg, framing) => {
      queue = queue.then(async () => {
        const res = await engine.handleRequest(msg);
        if (!res || res.action === "drop") return;
        if (res.action === "raw") {
          stdout.write(res.payload);
        } else if (res.action === "json") {
          stdout.write(encodeMessage(res.payload, framing));
        }
      });
    });

    const onData = (chunk) => parser.push(chunk);
    const onEnd = async () => {
      stdin.off("data", onData);
      await queue;
      resolve({ code: 0 });
    };

    stdin.on("data", onData);
    stdin.once("end", onEnd);
  });
}
