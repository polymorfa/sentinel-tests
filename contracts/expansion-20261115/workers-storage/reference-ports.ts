// Authored clean-room control ports for wa.workers-storage.queues-v1. They implement the
// contract's stated semantics with ordinary TypeScript so the suite can be checked for
// satisfiability and mutation sensitivity. They are an authored fixture: a pass here is
// never WhatsApp or library evidence. No imports, so the bytes can be mirrored.
type Rec = Record<string, any>;
type Fn = (...args: any[]) => any;
const noop = () => {};
const nativeSetTimeout = setTimeout,
  nativeClearTimeout = clearTimeout;
export const referenceMutations = [
  'none',
  'serial-concurrent',
  'keyed-ignores-key',
  'timeout-from-start',
  'in-order-settles-on-completion',
  'cancel-ignores-reason',
  'heap-max-first',
  'group-ignores-limits',
  'group-global-priority',
  'lock-no-exclusion',
  'batcher-timer-resets',
  'keyed-batcher-rejects-callers',
  'cache-retains-failed-batch',
  'dangling-keeps-buffer-on-failure',
  'shift-timer-later-before-wins',
  'run-in-batches-skips-abort',
] as const;
export type ReferenceMutation = (typeof referenceMutations)[number];

class SerialQueue {
  private tail: Promise<unknown> = Promise.resolve();
  private readonly concurrent: boolean;
  constructor(concurrent: boolean) {
    this.concurrent = concurrent;
  }
  enqueue(fn: () => unknown) {
    const run = (this.concurrent ? Promise.resolve() : this.tail).then(() => fn());
    this.tail = run.then(noop, noop);
    return run;
  }
}
class TimedQueue {
  private tail: Promise<unknown> = Promise.resolve();
  private count = 0;
  private readonly timeoutMs: number;
  private readonly fromStart: boolean;
  constructor(timeoutMs: number, fromStart: boolean) {
    this.timeoutMs = timeoutMs;
    this.fromStart = fromStart;
  }
  private chain(run: Promise<unknown>) {
    this.count++;
    this.tail = release(run, this.timeoutMs, this.fromStart).then(() => {
      this.count--;
    });
    return run.then();
  }
  enqueue(fn: () => unknown) {
    let startedAt: (() => void) | undefined;
    const run = this.tail.then(() => (startedAt?.(), fn()));
    (run as Rec).onStart = (f: () => void) => (startedAt = f);
    return this.chain(run);
  }
  enqueueHandlers(value: unknown, onFulfilled: Fn, onRejected: Fn) {
    return this.chain(this.tail.then(() => value).then(onFulfilled, onRejected));
  }
  size() {
    return this.count;
  }
}
/** Resolves when `run` settles or `timeoutMs` elapses; the timer arms at enqueue unless mutated. */
function release(run: Promise<unknown>, timeoutMs: number, fromStart: boolean) {
  return new Promise<void>((resolve) => {
    run.then(
      () => resolve(),
      () => resolve(),
    );
    if (timeoutMs < 0) return;
    if (fromStart && typeof (run as Rec).onStart === 'function')
      (run as Rec).onStart(() => nativeSetTimeout(resolve, timeoutMs));
    else nativeSetTimeout(resolve, timeoutMs);
  });
}
class TimedKeyedQueue {
  private readonly entries = new Map<string, Promise<unknown>>();
  private readonly timeoutMs: number;
  private readonly ignoreKey: boolean;
  constructor(timeoutMs: number, ignoreKey = false) {
    this.timeoutMs = timeoutMs;
    this.ignoreKey = ignoreKey;
  }
  private slot(key: string) {
    return this.ignoreKey ? '' : key;
  }
  waitIfPending(key: string) {
    return this.entries.get(this.slot(key));
  }
  private chain(key: string, run: Promise<unknown>) {
    const slot = this.slot(key);
    const entry: Promise<unknown> = release(run, this.timeoutMs, false).then(() => {
      if (this.entries.get(slot) === entry) this.entries.delete(slot);
    });
    this.entries.set(slot, entry);
    return run.then();
  }
  enqueue(key: string, fn: () => unknown) {
    return this.chain(
      key,
      (this.entries.get(this.slot(key)) ?? Promise.resolve()).then(() => fn()),
    );
  }
  enqueueHandlers(key: string, value: unknown, onFulfilled: Fn, onRejected: Fn) {
    return this.chain(
      key,
      (this.entries.get(this.slot(key)) ?? Promise.resolve())
        .then(() => value)
        .then(onFulfilled, onRejected),
    );
  }
}
class InOrderQueue {
  private chain: Promise<unknown> = Promise.resolve();
  private epoch = new AbortController();
  private reason: unknown;
  private readonly mutation: ReferenceMutation;
  constructor(mutation: ReferenceMutation) {
    this.mutation = mutation;
  }
  enqueue(promise: Promise<unknown>) {
    promise.catch(noop);
    const link = this.chain.then(
      () => promise,
      () => promise,
    );
    this.chain = link;
    const signal = this.epoch.signal,
      source = this.mutation === 'in-order-settles-on-completion' ? promise : link;
    return new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => {
        if (this.mutation === 'cancel-ignores-reason' || this.reason == null) {
          const error = new Error('');
          error.name = 'AbortError';
          reject(error);
        } else reject(this.reason);
      });
      source.then(resolve, reject);
    });
  }
  cancelAll(reason?: unknown) {
    this.reason = reason;
    this.epoch.abort();
    this.epoch = new AbortController();
  }
}
class MinHeap {
  private readonly items: unknown[] = [];
  private readonly key: (item: any) => number;
  private readonly sign: number;
  constructor(key: (item: any) => number, initial: unknown[] | undefined, sign: number) {
    this.key = key;
    this.sign = sign;
    for (const item of initial ?? []) this.push(item);
  }
  private less(a: number, b: number) {
    return this.sign * this.key(this.items[a]) < this.sign * this.key(this.items[b]);
  }
  push(item: unknown) {
    this.items.push(item);
    for (let i = this.items.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (!this.less(i, parent)) break;
      [this.items[i], this.items[parent]] = [this.items[parent], this.items[i]];
      i = parent;
    }
  }
  pull() {
    if (!this.items.length) return undefined;
    const top = this.items[0],
      last = this.items.pop();
    if (this.items.length) {
      this.items[0] = last;
      for (let i = 0; ;) {
        const l = i * 2 + 1,
          r = l + 1;
        let best = i;
        if (l < this.items.length && this.less(l, best)) best = l;
        if (r < this.items.length && this.less(r, best)) best = r;
        if (best === i) break;
        [this.items[i], this.items[best]] = [this.items[best], this.items[i]];
        i = best;
      }
    }
    return top;
  }
  peek() {
    return this.items[0];
  }
  size() {
    return this.items.length;
  }
}
class GroupQueue {
  private heaps = new Map<string, MinHeap>();
  private running = new Map<string, Set<Rec>>();
  private readonly max: number;
  private readonly limits: Record<string, number>;
  private readonly delayMs: number;
  private readonly mutation: ReferenceMutation;
  constructor(
    max: number,
    limits: Record<string, number>,
    delayMs: number,
    mutation: ReferenceMutation,
  ) {
    this.max = max;
    this.limits = limits;
    this.delayMs = delayMs;
    this.mutation = mutation;
  }
  getRunningTasksCount() {
    let n = 0;
    for (const set of this.running.values()) n += set.size;
    return n;
  }
  getEnqueuedTasksCount() {
    let n = 0;
    for (const heap of this.heaps.values()) n += heap.size();
    return n;
  }
  clearQueue() {
    this.heaps = new Map();
    this.running = new Map();
  }
  enqueue(fn: () => unknown, options: Rec) {
    return new Promise((resolve, reject) => {
      const group = this.mutation === 'group-global-priority' ? '*' : String(options.group);
      if (!this.heaps.has(group))
        this.heaps.set(group, new MinHeap((t: Rec) => t.priority, undefined, 1));
      this.heaps.get(group)!.push({ ...options, group, fn, resolve, reject });
      this.dispatch();
    });
  }
  private blocked(group: string) {
    if (this.mutation === 'group-ignores-limits') return false;
    const set = this.running.get(group);
    return set === undefined ? false : set.size >= (this.limits[group] ?? Infinity);
  }
  private dispatch() {
    while (this.getRunningTasksCount() < this.max) {
      let task: Rec | undefined;
      for (const [group, heap] of this.heaps)
        if (heap.size() && !this.blocked(group)) {
          task = heap.pull() as Rec;
          break;
        }
      if (!task) return;
      if (task.signal?.aborted) {
        nativeSetTimeout(() => this.dispatch(), this.delayMs);
        continue;
      }
      if (!this.running.has(task.group)) this.running.set(task.group, new Set());
      const set = this.running.get(task.group)!;
      set.add(task);
      Promise.resolve()
        .then(() => task!.fn())
        .then(task.resolve, task.reject)
        .finally(() => {
          set.delete(task!);
          nativeSetTimeout(() => this.dispatch(), this.delayMs);
        });
    }
  }
}
function lockMap(timeoutMs: number, exclusive: boolean) {
  const queue = new TimedKeyedQueue(timeoutMs);
  return {
    lock(keys: string[], fn: () => unknown) {
      let release!: () => void;
      const released = new Promise<void>((resolve) => (release = resolve));
      const acquired = exclusive
        ? keys.map(
            (key) =>
              new Promise<void>((resolve) => {
                void queue.enqueue(key, () => (resolve(), released));
              }),
          )
        : [];
      return Promise.all(acquired)
        .then(() => fn())
        .finally(() => release());
    },
  };
}
const shiftTimerError = 'ShiftTimer must be given delayMs >= 0';
function simpleBatcher(config: Rec, fn: Fn, resetTimer: boolean) {
  let active: Rec | null = null;
  const flush = () => {
    if (!active) return Promise.resolve();
    const batch = active;
    active = null;
    nativeClearTimeout(batch.timer);
    batch.start();
    return batch.promise;
  };
  return {
    runActiveBatch: flush,
    accept(value: unknown) {
      if (!active) {
        const args: unknown[] = [];
        let start!: () => void;
        const promise = new Promise<unknown[]>((resolve) => (start = () => resolve(args))).then(
          (a) => fn(a),
        );
        active = { args, promise, start, timer: nativeSetTimeout(() => flush(), config.delayMs) };
      } else if (resetTimer) {
        nativeClearTimeout(active.timer);
        active.timer = nativeSetTimeout(() => flush(), config.delayMs);
      }
      const batch = active!,
        index = batch.args.push(value) - 1;
      if (config.maxSize != null && batch.args.length >= config.maxSize) void flush();
      return batch.promise.then((results: unknown[]) => results[index]);
    },
  };
}
function keyedBatcher(fn: Fn, rejectCallers: boolean) {
  let items: unknown[] = [];
  let pending = deferredMap();
  return {
    accept(item: unknown) {
      items.push(item);
      return pending.promise.then((map: Map<unknown, unknown>) => {
        const value = map.get(item);
        if (value == null)
          throw new Error('This should not happen because we just added it to the batch');
        return value;
      });
    },
    runActiveBatch(context?: unknown) {
      if (!items.length) return Promise.resolve(new Map());
      const batch = items,
        target = pending;
      items = [];
      pending = deferredMap();
      const result = Promise.resolve(fn(batch, context));
      if (rejectCallers) result.catch((e) => target.reject(e));
      return result.then((map) => (target.resolve(map), map));
    },
  };
}
function deferredMap() {
  let resolve!: (value: Map<unknown, unknown>) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<Map<unknown, unknown>>((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
}
/** Size/timer flushes are not awaited by the source; their rejections reach `leak`. */
function persistedCache(
  _name: string,
  writer: Fn,
  initial: unknown,
  retainFailed: boolean,
  leak: (rejection: Promise<unknown>) => void,
) {
  let buffer: unknown[] = [],
    config: Rec = (initial as Rec) ?? {},
    timer: ReturnType<typeof setTimeout> | undefined,
    batch = deferredMap();
  async function flush() {
    if (!buffer.length) return;
    nativeClearTimeout(timer);
    timer = undefined;
    const items = buffer,
      target = batch;
    buffer = [];
    batch = deferredMap();
    try {
      await writer(items);
      target.resolve(new Map());
    } catch (error) {
      if (retainFailed) buffer = items.concat(buffer);
      target.reject(error);
      throw error;
    }
  }
  return {
    commit: () => flush(),
    config(next: Rec) {
      config = next;
    },
    add(item: unknown) {
      buffer.push(item);
      const current = batch;
      if (config.cacheSize != null && buffer.length >= config.cacheSize) leak(flush());
      if (config.maxDelay != null) {
        nativeClearTimeout(timer);
        timer = undefined;
        if (!(config.maxDelay >= 0)) throw new Error(shiftTimerError);
        timer = nativeSetTimeout(() => {
          timer = undefined;
          leak(flush());
        }, config.maxDelay);
      }
      return current.promise.then(noop);
    },
  };
}
function persistedQueue(name: string, backend: Rec, config: unknown, leak: Sink) {
  const subscribers = new Set<Fn>(),
    publish = (type: string) => subscribers.forEach((s) => s({ type }));
  const cache = persistedCache(
    name,
    (items: unknown[]) => backend.write(name, items),
    config,
    false,
    leak,
  );
  return {
    subscribe(callback: Fn) {
      subscribers.add(callback);
      return () => subscribers.delete(callback);
    },
    addAndCommit(items: unknown) {
      publish('new_entity');
      return backend.write(name, items).then((value: unknown) => (publish('flush'), value));
    },
    commit: () => cache.commit(),
    read: (options: unknown) => backend.read(name, options),
    get: (id: unknown) => backend.get(name, id),
    keys: () => backend.keys(name),
    index: (index: unknown) => backend.index(name, index),
    ack: (ids: unknown) => backend.ack(name, ids),
    delete: (id: unknown) => backend.delete(name, id),
    clear: () => backend.clear(name),
    count: () => backend.count(name),
  };
}
function danglingModule(keepOnFailure: boolean, leak: Sink) {
  let instance: Rec | null = null,
    buffer: unknown[] = [];
  const current = () => {
    if (!instance) throw new Error('Dangling queue not initialized');
    return instance;
  };
  return {
    init(backend: Rec) {
      if (!instance) instance = persistedQueue('danglingQueue', backend, undefined, leak);
      return instance;
    },
    isEmpty: () =>
      current()
        .read({ limit: 1 })
        .then((rows: unknown[]) => rows.length === 0),
    read: () => current().read(),
    add(item: unknown) {
      buffer.push(item);
    },
    async commit() {
      const items = buffer;
      buffer = [];
      try {
        await current().addAndCommit(items);
      } catch (error) {
        if (keepOnFailure) buffer = items;
        throw error;
      }
    },
    clear: () => current().clear(),
  };
}
/** Independent bound/debounce timer model with the contract's documented coalescing window. */
function shiftTimer(callback: Fn, mutation: ReferenceMutation) {
  let timer: ReturnType<typeof setTimeout> | undefined,
    at = 0,
    armedFor = 0,
    before = 0,
    after = 0,
    payload: unknown;
  const check = (ms: unknown) => {
    if (!((ms as number) >= 0)) throw new Error(shiftTimerError);
  };
  const reset = () => {
    if (timer !== undefined) nativeClearTimeout(timer);
    timer = undefined;
    at = armedFor = before = after = 0;
    payload = undefined;
  };
  const fire = () => {
    const value = payload;
    timer = undefined;
    at = armedFor = before = after = 0;
    payload = undefined;
    callback(value);
  };
  const schedule = (target: number, delay: number, value: unknown) => {
    payload = value;
    at = target;
    if (timer !== undefined) {
      if (Math.abs(target - armedFor) < 16) return;
      nativeClearTimeout(timer);
    }
    timer = nativeSetTimeout(fire, delay);
    armedFor = target;
  };
  const debounceFrom = (now: number, ms: number, value: unknown) => {
    const target = now + ms;
    if (after !== 0 && target < after) return;
    if (before !== 0 && before < target) {
      if (at < before) schedule(before, before - now, value);
    } else if (at < target) schedule(target, ms, value);
  };
  return {
    onOrBefore(ms: number, value?: unknown) {
      check(ms);
      const target = Date.now() + ms;
      const laterWins = mutation === 'shift-timer-later-before-wins';
      if (before !== 0 && (laterWins ? before > target : before < target)) return;
      if (after !== 0 && target < after) return;
      before = target;
      if (timer === undefined || target < at || laterWins) schedule(target, ms, value);
    },
    onOrAfter(ms: number, value?: unknown) {
      check(ms);
      const target = Date.now() + ms;
      if (after !== 0 && target < after) return;
      if (before !== 0 && before < target) return;
      after = target;
      if (timer === undefined || at < target) schedule(target, ms, value);
    },
    debounce(ms: number, value?: unknown) {
      check(ms);
      debounceFrom(Date.now(), ms, value);
    },
    debounceAndCap(ms: number, cap: number, value?: unknown) {
      check(ms);
      check(cap);
      const now = Date.now(),
        bound = now + cap;
      if ((after === 0 || after <= bound) && (before === 0 || bound < before)) before = bound;
      debounceFrom(now, ms, value);
    },
    forceRunNow(value?: unknown) {
      if (timer !== undefined) nativeClearTimeout(timer);
      payload = value;
      fire();
    },
    forceRunNowIfScheduled() {
      if (timer !== undefined) {
        nativeClearTimeout(timer);
        fire();
      }
    },
    cancel: reset,
    isScheduled: () => timer !== undefined,
  };
}
async function runInBatches(
  items: unknown[],
  fn: Fn,
  options: Rec | undefined,
  skipAbort: boolean,
) {
  const size = options?.batchSize ?? 1000,
    delay = options?.delayMs ?? 0;
  for (let i = 0; i < items.length; i += size) {
    if (!skipAbort && options?.abortController?.signal.aborted) return;
    await fn(items.slice(i, i + size));
    await new Promise((resolve) => nativeSetTimeout(resolve, delay));
  }
}
type Sink = (rejection: Promise<unknown>) => void;
/**
 * Fresh port set per invocation, matching one sandbox process per invocation. Without a
 * sink, source-unhandled flush rejections stay genuinely unhandled; a test host can pass
 * a sink that records them explicitly instead (reference-only accommodation).
 */
export function createReferencePorts(
  mutation: ReferenceMutation = 'none',
  sink?: (reason: unknown) => void,
) {
  const leak: Sink = (rejection) => {
    if (sink) rejection.catch(sink);
    else void rejection;
  };
  return {
    serial: () => new SerialQueue(mutation === 'serial-concurrent'),
    keyed: () => {
      const queue = new TimedKeyedQueue(-1, mutation === 'keyed-ignores-key');
      return { enqueue: (key: string, fn: () => unknown) => queue.enqueue(key, fn) };
    },
    promiseQueue: (timeoutMs: number) =>
      new TimedQueue(timeoutMs, mutation === 'timeout-from-start'),
    promiseQueueMap: (timeoutMs: number) => new TimedKeyedQueue(timeoutMs),
    inOrder: () => new InOrderQueue(mutation),
    heap: (initial: unknown[] | undefined, key: (item: any) => number) =>
      new MinHeap(key, initial, mutation === 'heap-max-first' ? -1 : 1),
    group: (max: number, limits: Record<string, number>, delayMs: number) =>
      new GroupQueue(max, limits, delayMs, mutation),
    lockMap: (timeoutMs: number) => lockMap(timeoutMs, mutation !== 'lock-no-exclusion'),
    simpleBatcher: (config: Rec, fn: Fn) =>
      simpleBatcher(config, fn, mutation === 'batcher-timer-resets'),
    batch: (config: Rec, fn: Fn) => {
      const batcher = simpleBatcher(config, fn, mutation === 'batcher-timer-resets');
      return (value: unknown) => batcher.accept(value);
    },
    keyedBatcher: (fn: Fn) => keyedBatcher(fn, mutation === 'keyed-batcher-rejects-callers'),
    persistedCache: (name: string, writer: Fn, config: unknown) =>
      persistedCache(name, writer, config, mutation === 'cache-retains-failed-batch', leak),
    persistedQueue: (name: string, backend: Rec, config: unknown) =>
      persistedQueue(name, backend, config, leak),
    dangling: () => danglingModule(mutation === 'dangling-keeps-buffer-on-failure', leak),
    shiftTimer: (callback: Fn) => shiftTimer(callback, mutation),
    runInBatches: (items: unknown[], fn: Fn, options: unknown) =>
      runInBatches(
        items,
        fn,
        options as Rec | undefined,
        mutation === 'run-in-batches-skips-abort',
      ),
  };
}
