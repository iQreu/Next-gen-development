import { NetworkError } from "./api.ts";
import { errorMessage } from "./errors.ts";

export interface BatchResult<T> {
  done: T[];
  failed: T[];
  /** Why the first failed one failed. */
  reason: string | null;
}

/**
 * One request per item: the API has no bulk endpoints. A failure does not stop
 * the rest, except when the server is gone. `onProgress` hears the number of
 * items dealt with before each request.
 */
export async function runEach<T>(
  items: readonly T[],
  work: (item: T) => Promise<void>,
  onProgress?: (done: number, total: number) => void,
): Promise<BatchResult<T>> {
  const result: BatchResult<T> = { done: [], failed: [], reason: null };
  for (const [index, item] of items.entries()) {
    onProgress?.(index, items.length);
    try {
      await work(item);
      result.done.push(item);
    } catch (error) {
      result.failed.push(item);
      result.reason ??= errorMessage(error);
      if (error instanceof NetworkError) {
        result.failed.push(...items.slice(index + 1));
        break;
      }
    }
  }
  return result;
}
