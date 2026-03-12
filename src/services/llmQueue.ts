/**
 * Sequential LLM execution queue.
 *
 * Only one LLM job runs at a time. New jobs wait in a FIFO queue.
 * Each job can be cancelled, which sets an abort flag and calls
 * the provided cancel callback (e.g. stopCompletion).
 */

/**
 * DOMException is not available in Hermes (React Native JS engine).
 * Use this drop-in that matches the AbortError interface callers expect.
 */
class AbortError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AbortError';
  }
}

export interface LlmJob<T = string> {
  id: string;
  execute: (signal: AbortSignal) => Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
  abortController: AbortController;
}

type QueueChangeListener = (info: {
  running: string | null;
  pending: number;
}) => void;

class LlmQueue {
  private queue: LlmJob[] = [];
  private running: LlmJob | null = null;
  private listeners = new Set<QueueChangeListener>();

  /** Enqueue a job. Returns a promise that resolves when the job finishes. */
  enqueue<T = string>(
    id: string,
    execute: (signal: AbortSignal) => Promise<T>,
  ): { promise: Promise<T>; cancel: () => void } {
    const abortController = new AbortController();
    let resolve!: (value: T) => void;
    let reject!: (reason: unknown) => void;

    const promise = new Promise<T>((res, rej) => {
      resolve = res;
      reject = rej;
    });

    const job: LlmJob<T> = {
      id,
      execute: execute as (signal: AbortSignal) => Promise<unknown>,
      resolve: resolve as (value: unknown) => void,
      reject,
      abortController,
    } as unknown as LlmJob<T>;

    this.queue.push(job as unknown as LlmJob);
    this.notify();
    this.processNext();

    const cancel = () => this.cancelJob(id);
    return { promise, cancel };
  }

  /** Cancel a specific job. If running, aborts it. If pending, removes it. */
  cancelJob(id: string): void {
    // Cancel running job
    if (this.running?.id === id) {
      this.running.abortController.abort();
      return; // processNext will be called when the running job finishes
    }

    // Remove from pending queue
    const idx = this.queue.findIndex(j => j.id === id);
    if (idx !== -1) {
      const job = this.queue.splice(idx, 1)[0];
      job.reject(new AbortError('Job cancelled'));
      this.notify();
    }
  }

  /** Cancel all pending and running jobs. */
  cancelAll(): void {
    // Cancel running
    if (this.running) {
      this.running.abortController.abort();
    }
    // Reject all pending
    for (const job of this.queue) {
      job.reject(new AbortError('Queue cleared'));
    }
    this.queue = [];
    this.notify();
  }

  /** Whether a job is currently executing. */
  get isRunning(): boolean {
    return this.running !== null;
  }

  /** Number of pending (not running) jobs. */
  get pendingCount(): number {
    return this.queue.length;
  }

  /** ID of the currently running job, or null. */
  get runningJobId(): string | null {
    return this.running?.id ?? null;
  }

  /** Subscribe to queue state changes. */
  onChange(listener: QueueChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    const info = {
      running: this.running?.id ?? null,
      pending: this.queue.length,
    };
    this.listeners.forEach(fn => fn(info));
  }

  private async processNext(): Promise<void> {
    if (this.running || this.queue.length === 0) return;

    const job = this.queue.shift()!;
    this.running = job;
    this.notify();

    try {
      const result = await job.execute(job.abortController.signal);
      if (!job.abortController.signal.aborted) {
        job.resolve(result);
      } else {
        job.reject(new AbortError('Job cancelled'));
      }
    } catch (err) {
      job.reject(err);
    } finally {
      this.running = null;
      this.notify();
      this.processNext();
    }
  }
}

/** Singleton queue shared across the app. */
export const llmQueue = new LlmQueue();
