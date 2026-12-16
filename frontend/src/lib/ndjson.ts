/**
 * Incremental NDJSON (newline-delimited JSON) parsing.
 * Chunks can split a line (or a multi-byte UTF-8 character) anywhere; the
 * parser buffers the unfinished tail until the next newline arrives.
 */

export interface NdjsonParser {
  /** Feed decoded text. Emits every complete line it contains. */
  push(text: string): void;
  /** Emit whatever is left in the buffer (a last line without trailing newline). */
  flush(): void;
}

export function createNdjsonParser<T>(onValue: (value: T) => void): NdjsonParser {
  let buffer = "";

  const emit = (line: string) => {
    const trimmed = line.trim();
    if (trimmed) onValue(JSON.parse(trimmed) as T);
  };

  return {
    push(text) {
      buffer += text;
      let newline = buffer.indexOf("\n");
      while (newline !== -1) {
        const line = buffer.slice(0, newline);
        buffer = buffer.slice(newline + 1);
        emit(line);
        newline = buffer.indexOf("\n");
      }
    },
    flush() {
      const rest = buffer;
      buffer = "";
      emit(rest);
    },
  };
}

/**
 * Reads a byte stream with a reader + TextDecoder and calls `onValue` for every
 * JSON line as soon as it is complete. Resolves when the stream ends.
 */
export async function readNdjson<T>(
  body: ReadableStream<Uint8Array>,
  onValue: (value: T) => void,
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  const parser = createNdjsonParser<T>(onValue);
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parser.push(decoder.decode(value, { stream: true }));
    }
    parser.push(decoder.decode());
    parser.flush();
  } catch (error) {
    // Stop the underlying download; ignore failures of an already-errored stream.
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
}
