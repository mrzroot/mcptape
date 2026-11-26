export interface TapeExchange {
  type: "exchange";
  seq: number;
  ts: string;
  latencyMs: number;
  method: string;
  key: string;
  request: Record<string, unknown>;
  response: Record<string, unknown> | null;
  dropped?: boolean;
}

export interface DiffIssue {
  kind: string;
  tool: string;
  param?: string;
  from?: string;
  to?: string;
  detail: string;
}

export interface DiffReport {
  compatible: boolean;
  breaking: DiffIssue[];
  nonBreaking: DiffIssue[];
  shapeDrift: Array<{ key: string; before: string; after: string }>;
  summary: {
    oldTools: number;
    newTools: number;
    breakingCount: number;
    nonBreakingCount: number;
    shapeDriftCount: number;
  };
}

export function diffTapes(oldPath: string, newPath: string): DiffReport;
export function inspectTape(tapePath: string): Record<string, unknown>;
export function readTape(filePath: string): {
  meta: Record<string, unknown>;
  exchanges: TapeExchange[];
  notifications: Array<Record<string, unknown>>;
};
export function recordSession(opts: { command: string[]; outPath: string }): Promise<{ code: number; recordsCount: number; outPath: string }>;
export function replaySession(opts: {
  tapePath: string;
  chaos?: "none" | "latency" | "error" | "malformed" | "drop" | "truncate";
  latencyMs?: number;
  failRate?: number;
  tool?: string | null;
  seed?: number;
}): Promise<{ code: number }>;
export function main(argv: string[]): Promise<number>;
