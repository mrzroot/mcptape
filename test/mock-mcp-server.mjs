#!/usr/bin/env node
import { JsonRpcStreamParser, encodeMessage } from "../src/framing.mjs";

const version = process.env.MOCK_MCP_VERSION || "v1";

const toolsV1 = [
  {
    name: "lookup_user",
    description: "Look up a user by ID",
    inputSchema: {
      type: "object",
      properties: {
        user_id: { type: "string" },
      },
      required: ["user_id"],
    },
  },
  {
    name: "ping",
    description: "Health check",
    inputSchema: { type: "object", properties: {} },
  },
];

const toolsV2 = [
  {
    name: "lookup_user",
    description: "Look up a user by ID and region",
    inputSchema: {
      type: "object",
      properties: {
        user_id: { type: "integer" },
        region: { type: "string" },
      },
      required: ["user_id", "region"],
    },
  },
];

const parser = new JsonRpcStreamParser((msg, framing) => {
  if (!msg || !Object.prototype.hasOwnProperty.call(msg, "id")) return;
  let result;
  if (msg.method === "initialize") {
    result = {
      protocolVersion: "2024-11-05",
      serverInfo: { name: "mock-mcp", version },
      capabilities: { tools: {} },
    };
  } else if (msg.method === "tools/list") {
    result = { tools: version === "v2" ? toolsV2 : toolsV1 };
  } else if (msg.method === "tools/call") {
    result = {
      content: [
        {
          type: "text",
          text: JSON.stringify({
            ok: true,
            tool: msg.params?.name,
            args: msg.params?.arguments ?? {},
            version,
          }),
        },
      ],
    };
  } else {
    process.stdout.write(
      encodeMessage(
        { jsonrpc: "2.0", id: msg.id, error: { code: -32601, message: "Method not found" } },
        framing
      )
    );
    return;
  }
  process.stdout.write(encodeMessage({ jsonrpc: "2.0", id: msg.id, result }, framing));
});

process.stdin.on("data", (chunk) => parser.push(chunk));
