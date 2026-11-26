import { readTape } from "./tape.mjs";

function extractToolMap(exchanges) {
  const tools = new Map();
  for (const ex of exchanges) {
    if (ex.method === "tools/list" && ex.response?.result?.tools) {
      for (const tool of ex.response.result.tools) {
        tools.set(tool.name, tool);
      }
    }
  }
  return tools;
}

function shapeOf(val) {
  if (val === null) return "null";
  if (Array.isArray(val)) return val.length > 0 ? `array<${shapeOf(val[0])}>` : "array<empty>";
  if (typeof val === "object") {
    const entries = Object.keys(val)
      .sort()
      .map((k) => `${k}:${shapeOf(val[k])}`);
    return `{${entries.join(",")}}`;
  }
  return typeof val;
}

export function diffTapes(oldPath, newPath) {
  const oldTape = readTape(oldPath);
  const newTape = readTape(newPath);

  const oldTools = extractToolMap(oldTape.exchanges);
  const newTools = extractToolMap(newTape.exchanges);

  const breaking = [];
  const nonBreaking = [];

  for (const [name, oldTool] of oldTools.entries()) {
    if (!newTools.has(name)) {
      breaking.push({ kind: "tool_removed", tool: name, detail: `Tool "${name}" was removed.` });
      continue;
    }
    const newTool = newTools.get(name);
    const oldSchema = oldTool.inputSchema ?? {};
    const newSchema = newTool.inputSchema ?? {};
    const oldProps = oldSchema.properties ?? {};
    const newProps = newSchema.properties ?? {};
    const oldReq = new Set(oldSchema.required ?? []);
    const newReq = new Set(newSchema.required ?? []);

    for (const reqKey of newReq) {
      if (!oldReq.has(reqKey)) {
        breaking.push({
          kind: "required_param_added",
          tool: name,
          param: reqKey,
          detail: `Tool "${name}" added new required parameter "${reqKey}".`,
        });
      }
    }
    for (const propName of Object.keys(oldProps)) {
      if (!Object.prototype.hasOwnProperty.call(newProps, propName)) {
        breaking.push({
          kind: "param_removed",
          tool: name,
          param: propName,
          detail: `Tool "${name}" removed parameter "${propName}".`,
        });
      } else if (oldProps[propName]?.type !== newProps[propName]?.type) {
        breaking.push({
          kind: "param_type_changed",
          tool: name,
          param: propName,
          from: oldProps[propName]?.type ?? "unknown",
          to: newProps[propName]?.type ?? "unknown",
          detail: `Tool "${name}" parameter "${propName}" changed type (${oldProps[propName]?.type} -> ${newProps[propName]?.type}).`,
        });
      }
    }
    for (const propName of Object.keys(newProps)) {
      if (!Object.prototype.hasOwnProperty.call(oldProps, propName) && !newReq.has(propName)) {
        nonBreaking.push({
          kind: "optional_param_added",
          tool: name,
          param: propName,
          detail: `Tool "${name}" added optional parameter "${propName}".`,
        });
      }
    }
  }

  for (const name of newTools.keys()) {
    if (!oldTools.has(name)) {
      nonBreaking.push({ kind: "tool_added", tool: name, detail: `Tool "${name}" was added.` });
    }
  }

  // Response shape drift check for matching request keys
  const oldRespByKey = new Map();
  for (const ex of oldTape.exchanges) {
    if (ex.method !== "tools/list" && ex.response?.result !== undefined) {
      oldRespByKey.set(ex.key, shapeOf(ex.response.result));
    }
  }
  const shapeDrift = [];
  for (const ex of newTape.exchanges) {
    if (ex.method !== "tools/list" && ex.response?.result !== undefined && oldRespByKey.has(ex.key)) {
      const prev = oldRespByKey.get(ex.key);
      const curr = shapeOf(ex.response.result);
      if (prev !== curr) {
        shapeDrift.push({ key: ex.key, before: prev, after: curr });
      }
    }
  }

  return {
    compatible: breaking.length === 0,
    breaking,
    nonBreaking,
    shapeDrift,
    summary: {
      oldTools: oldTools.size,
      newTools: newTools.size,
      breakingCount: breaking.length,
      nonBreakingCount: nonBreaking.length,
      shapeDriftCount: shapeDrift.length,
    },
  };
}

export function inspectTape(tapePath) {
  const { meta, exchanges, notifications } = readTape(tapePath);
  const methods = {};
  const toolsCalled = {};
  let errors = 0;
  let dropped = 0;
  let totalLatency = 0;

  for (const ex of exchanges) {
    methods[ex.method] = (methods[ex.method] || 0) + 1;
    totalLatency += Number(ex.latencyMs || 0);
    if (ex.dropped) dropped++;
    if (ex.response?.error) errors++;
    if (ex.method === "tools/call") {
      const name = ex.request?.params?.name || "<unknown>";
      toolsCalled[name] = (toolsCalled[name] || 0) + 1;
    }
  }

  const toolsListed = [];
  for (const ex of exchanges) {
    if (ex.method === "tools/list" && Array.isArray(ex.response?.result?.tools)) {
      for (const t of ex.response.result.tools) {
        if (!toolsListed.includes(t.name)) toolsListed.push(t.name);
      }
    }
  }

  return {
    meta,
    exchanges: exchanges.length,
    notifications: notifications.length,
    errors,
    dropped,
    avgLatencyMs: exchanges.length > 0 ? Math.round((totalLatency / exchanges.length) * 10) / 10 : 0,
    methods,
    toolsListed,
    toolsCalled,
  };
}
