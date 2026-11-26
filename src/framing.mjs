/**
 * Framing-aware JSON-RPC 2.0 stdio parser & serializer.
 * Supports both newline-delimited JSON (NDJSON) and LSP-style Content-Length framing.
 */

export class JsonRpcStreamParser {
  constructor(onMessage, onMalformed) {
    this.buffer = Buffer.alloc(0);
    this.onMessage = onMessage;
    this.onMalformed = onMalformed || (() => {});
    this.detectedFraming = null;
  }

  push(chunk) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, "utf8");
    this.buffer = Buffer.concat([this.buffer, buf]);
    this.#drain();
  }

  #drain() {
    while (this.buffer.length > 0) {
      // Trim leading whitespace before checking framing
      let start = 0;
      while (
        start < this.buffer.length &&
        (this.buffer[start] === 0x20 ||
          this.buffer[start] === 0x09 ||
          this.buffer[start] === 0x0d ||
          this.buffer[start] === 0x0a)
      ) {
        start++;
      }
      if (start > 0) {
        this.buffer = this.buffer.subarray(start);
        if (this.buffer.length === 0) break;
      }

      // Check Content-Length header
      const headPreview = this.buffer.subarray(0, Math.min(64, this.buffer.length)).toString("latin1");
      if (/^Content-Length:/i.test(headPreview)) {
        const sepIdx = this.buffer.indexOf("\r\n\r\n");
        const lfSepIdx = sepIdx === -1 ? this.buffer.indexOf("\n\n") : -1;
        const headerEnd = sepIdx !== -1 ? sepIdx : lfSepIdx;
        const sepLen = sepIdx !== -1 ? 4 : 2;
        if (headerEnd === -1) break; // wait for full header

        const headerText = this.buffer.subarray(0, headerEnd).toString("latin1");
        const match = /Content-Length:\s*(\d+)/i.exec(headerText);
        if (!match) {
          this.onMalformed(headerText);
          this.buffer = this.buffer.subarray(headerEnd + sepLen);
          continue;
        }
        const len = Number.parseInt(match[1], 10);
        const totalNeed = headerEnd + sepLen + len;
        if (this.buffer.length < totalNeed) break; // wait for full body

        this.detectedFraming = "content-length";
        const bodyBuf = this.buffer.subarray(headerEnd + sepLen, totalNeed);
        this.buffer = this.buffer.subarray(totalNeed);
        this.#emitJson(bodyBuf.toString("utf8"), "content-length");
        continue;
      }

      // NDJSON mode
      const nlIdx = this.buffer.indexOf(0x0a);
      if (nlIdx === -1) break; // wait for newline
      const line = this.buffer.subarray(0, nlIdx).toString("utf8").replace(/\r$/, "");
      this.buffer = this.buffer.subarray(nlIdx + 1);
      if (!line.trim()) continue;
      if (!this.detectedFraming) this.detectedFraming = "ndjson";
      this.#emitJson(line, "ndjson");
    }
  }

  #emitJson(raw, framing) {
    try {
      const msg = JSON.parse(raw);
      this.onMessage(msg, framing);
    } catch (err) {
      this.onMalformed(raw, err);
    }
  }
}

export function encodeMessage(msg, framing = "ndjson") {
  const json = JSON.stringify(msg);
  if (framing === "content-length") {
    const byteLen = Buffer.byteLength(json, "utf8");
    return Buffer.from(`Content-Length: ${byteLen}\r\n\r\n${json}`, "utf8");
  }
  return Buffer.from(`${json}\n`, "utf8");
}
