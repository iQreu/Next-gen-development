import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createNdjsonParser, readNdjson } from "./ndjson.ts";

function streamOf(chunks: Uint8Array[]): ReadableStream<Uint8Array> {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      for (const chunk of chunks) controller.enqueue(chunk);
      controller.close();
    },
  });
}

describe("createNdjsonParser", () => {
  it("emits values only once their line is complete", () => {
    const values: unknown[] = [];
    const parser = createNdjsonParser((value) => values.push(value));
    parser.push('{"type":"meta","total":2}\n{"type":"it');
    assert.deepEqual(values, [{ type: "meta", total: 2 }]);
    parser.push('em","index":0}\n');
    assert.deepEqual(values, [
      { type: "meta", total: 2 },
      { type: "item", index: 0 },
    ]);
  });

  it("ignores blank lines and tolerates CRLF", () => {
    const values: unknown[] = [];
    const parser = createNdjsonParser((value) => values.push(value));
    parser.push('{"a":1}\r\n\r\n{"b":2}\r\n');
    assert.deepEqual(values, [{ a: 1 }, { b: 2 }]);
  });

  it("flushes a last line without a trailing newline", () => {
    const values: unknown[] = [];
    const parser = createNdjsonParser((value) => values.push(value));
    parser.push('{"type":"done","count":0}');
    assert.equal(values.length, 0);
    parser.flush();
    assert.deepEqual(values, [{ type: "done", count: 0 }]);
  });
});

describe("readNdjson", () => {
  it("handles a multi-byte character split across chunks", async () => {
    const bytes = new TextEncoder().encode('{"title":"Księżyc"}\n{"title":"Słońce"}\n');
    // Split inside the two-byte "ę" and in the middle of the second line.
    const splitAt = bytes.indexOf(0xc4) + 1;
    const chunks = [bytes.slice(0, splitAt), bytes.slice(splitAt, splitAt + 15), bytes.slice(splitAt + 15)];
    const values: Array<{ title: string }> = [];
    await readNdjson<{ title: string }>(streamOf(chunks), (value) => values.push(value));
    assert.deepEqual(values, [{ title: "Księżyc" }, { title: "Słońce" }]);
  });

  it("delivers items as they arrive, before the stream ends", async () => {
    const encoder = new TextEncoder();
    let push!: (text: string | null) => void;
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        push = (text) => (text === null ? controller.close() : controller.enqueue(encoder.encode(text)));
      },
    });
    const seen: unknown[] = [];
    const done = readNdjson(stream, (value) => seen.push(value));
    push('{"type":"meta"}\n');
    await new Promise((resolve) => setTimeout(resolve, 10));
    assert.deepEqual(seen, [{ type: "meta" }]);
    push('{"type":"item"}\n');
    push(null);
    await done;
    assert.deepEqual(seen, [{ type: "meta" }, { type: "item" }]);
  });

  it("rejects with SyntaxError on a malformed line", async () => {
    const chunks = [new TextEncoder().encode('{"ok":true}\n{broken\n')];
    const values: unknown[] = [];
    await assert.rejects(readNdjson(streamOf(chunks), (value) => values.push(value)), SyntaxError);
    assert.deepEqual(values, [{ ok: true }]);
  });
});
