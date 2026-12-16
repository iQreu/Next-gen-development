/**
 * A small FIFO work queue with a concurrency limit. Used to load images one by
 * one (at most `concurrency` at the same time) instead of all at once.
 *
 * Aborting a job removes it from the queue if it has not started yet. If it is
 * already running, its slot is released at once and the job rejects with an
 * AbortError; the loader receives the same signal so it can cancel the work
 * (e.g. stop the download). Hidden routes and images that left the viewport
 * therefore never hold slots that a visible image is waiting for.
 */

export type Loader = (url: string, signal?: AbortSignal) => Promise<void>;

export interface EnqueueOptions {
  signal?: AbortSignal;
  /** High-priority jobs jump ahead of the waiting ones (e.g. the hero image). */
  priority?: "high" | "normal";
}

export interface LoadQueue {
  enqueue(url: string, options?: EnqueueOptions): Promise<void>;
  readonly activeCount: number;
  readonly pendingCount: number;
}

interface Job {
  url: string;
  signal?: AbortSignal;
  resolve: () => void;
  reject: (reason: unknown) => void;
  onAbort?: () => void;
}

export function abortError(): Error {
  const error = new Error("Image load aborted");
  error.name = "AbortError";
  return error;
}

export function createLoadQueue(loader: Loader, concurrency = 4): LoadQueue {
  if (concurrency < 1) throw new RangeError("concurrency must be >= 1");
  let active = 0;
  const waiting: Job[] = [];

  const run = (job: Job) => {
    active += 1;
    let finished = false;
    const finish = (settle: () => void) => {
      if (finished) return;
      finished = true;
      job.signal?.removeEventListener("abort", onRunningAbort);
      active -= 1;
      settle();
      pump();
    };
    const onRunningAbort = () => finish(() => job.reject(abortError()));
    job.signal?.addEventListener("abort", onRunningAbort, { once: true });

    let settled: Promise<void>;
    try {
      settled = loader(job.url, job.signal);
    } catch (error) {
      settled = Promise.reject(error);
    }
    settled.then(
      () => finish(job.resolve),
      (error: unknown) => finish(() => job.reject(error)),
    );
  };

  const pump = () => {
    while (active < concurrency && waiting.length > 0) {
      const job = waiting.shift() as Job;
      if (job.onAbort) job.signal?.removeEventListener("abort", job.onAbort);
      if (job.signal?.aborted) {
        job.reject(abortError());
        continue;
      }
      run(job);
    }
  };

  return {
    enqueue(url, options = {}) {
      const { signal, priority = "normal" } = options;
      if (signal?.aborted) return Promise.reject(abortError());
      return new Promise<void>((resolve, reject) => {
        const job: Job = { url, signal, resolve, reject };
        if (signal) {
          job.onAbort = () => {
            const index = waiting.indexOf(job);
            if (index !== -1) {
              waiting.splice(index, 1);
              reject(abortError());
            }
          };
          signal.addEventListener("abort", job.onAbort, { once: true });
        }
        if (priority === "high") waiting.unshift(job);
        else waiting.push(job);
        pump();
      });
    },
    get activeCount() {
      return active;
    },
    get pendingCount() {
      return waiting.length;
    },
  };
}
