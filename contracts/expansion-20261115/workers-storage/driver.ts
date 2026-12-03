// Observation-only scenario driver for wa.workers-storage.queues-v1 operations.
// Adapters bind an implementation through WorkersStoragePorts; this file interprets
// operation inputs, drives real asynchronous behavior and projects observations.
// It never receives expected values or assertion code. No imports: Sentinel copies
// the exact bytes into sandbox capsules, and library maintainers can reuse it.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Rec = Record<string, any>;
type Fn = (...args: any[]) => any;
export interface WorkersStoragePorts {
  serial?(): { enqueue(fn: () => unknown): Promise<unknown> };
  keyed?(): { enqueue(key: string, fn: () => unknown): Promise<unknown> };
  promiseQueue?(timeoutMs: number): {
    enqueue(fn: () => unknown): Promise<unknown>;
    enqueueHandlers(value: unknown, onFulfilled: Fn, onRejected: Fn): Promise<unknown>;
    size(): number;
  };
  promiseQueueMap?(timeoutMs: number): {
    enqueue(key: string, fn: () => unknown): Promise<unknown>;
    enqueueHandlers(key: string, value: unknown, onFulfilled: Fn, onRejected: Fn): Promise<unknown>;
    waitIfPending(key: string): unknown;
  };
  inOrder?(): {
    enqueue(promise: Promise<unknown>): Promise<unknown>;
    cancelAll(reason?: unknown): void;
  };
  heap?(
    initial: unknown[] | undefined,
    priority: (item: any) => number,
  ): {
    push(item: unknown): void;
    pull(): unknown;
    peek(): unknown;
    size(): number;
  };
  group?(
    maxConcurrency: number,
    limits: Record<string, number>,
    delayMs: number,
  ): {
    enqueue(fn: () => unknown, options: Rec): Promise<unknown>;
    clearQueue(): void;
    getRunningTasksCount(): number;
    getEnqueuedTasksCount(): number;
  };
  lockMap?(timeoutMs: number): { lock(keys: string[], fn: () => unknown): Promise<unknown> };
  simpleBatcher?(
    config: Rec,
    fn: Fn,
  ): { accept(value: unknown): Promise<unknown>; runActiveBatch(): Promise<unknown> };
  batch?(config: Rec, fn: Fn): (value: unknown) => Promise<unknown>;
  keyedBatcher?(fn: Fn): {
    accept(value: unknown): Promise<unknown>;
    runActiveBatch(context?: unknown): Promise<unknown>;
  };
  persistedCache?(name: string, writer: Fn, config: unknown): Rec;
  persistedQueue?(name: string, backend: Rec, config: unknown): Rec;
  dangling?(): Record<'init' | 'isEmpty' | 'read' | 'add' | 'commit' | 'clear', Fn>;
  shiftTimer?(callback: Fn): Rec;
  runInBatches?(items: unknown[], fn: Fn, options: unknown): Promise<unknown>;
}
export interface WorkersStorageEnvironment {
  /** Returns and clears process-level unhandled rejections observed since the last call. */
  takeUnhandled?(): unknown[];
}
export class WorkersStoragePortUnavailable extends Error {
  readonly port: string;
  constructor(port: string) {
    super(`workers-storage-port-unavailable:${port}`);
    this.port = port;
  }
}
export const workersStorageDriverOperations = [
  'wa.queue.serial@1',
  'wa.queue.keyed-serial@1',
  'wa.queue.release-timeout@1',
  'wa.queue.in-order-settlement@1',
  'wa.queue.priority-heap@1',
  'wa.queue.group-concurrency@1',
  'wa.lock.multi-key@1',
  'wa.batch.accumulate@1',
  'wa.storage.persisted-queue@1',
  'wa.timer.shift-timer@1',
  'wa.batch.run-in-batches@1',
] as const;
const nativeSetTimeout = setTimeout;
const absent = (): Value => ({ $type: 'absent' });
const fault = (code: string): never => {
  throw new Error('workers-storage-input:' + code);
};
const isRecord = (value: unknown): value is Rec =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown, max = 200) =>
  typeof value === 'string' && value.length <= max ? value : fault('string');
const int = (value: unknown, min: number, max: number) =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max
    ? (value as number)
    : fault('integer');
const list = (value: unknown, max: number) =>
  Array.isArray(value) && value.length <= max ? value : fault('list');
const sleep = (ms: number) => new Promise<void>((resolve) => nativeSetTimeout(resolve, ms));
export async function quiesce() {
  for (let i = 0; i < 8; i++) await sleep(0);
}
/** Portable input to native values. Tagged absent becomes undefined; tagged floats revive. */
export function revive(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(revive);
  if (!isRecord(value)) return value;
  if (value.$type === 'absent') return undefined;
  if (value.$type === 'float64')
    return { nan: NaN, infinity: Infinity, '-infinity': -Infinity, '-0': -0 }[String(value.value)];
  const out: Rec = {};
  for (const key of Object.keys(value)) out[key] = revive(value[key]);
  return out;
}
/** Native values to portable observations; undefined, Maps and nonportable numbers stay distinct. */
export function project(value: unknown, depth = 0): Value {
  if (depth > 24) return { kind: 'unrepresentable', type: 'depth' };
  if (value === undefined) return absent();
  if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
  if (typeof value === 'number')
    return Number.isNaN(value)
      ? { $type: 'float64', value: 'nan' }
      : value === Infinity
        ? { $type: 'float64', value: 'infinity' }
        : value === -Infinity
          ? { $type: 'float64', value: '-infinity' }
          : Object.is(value, -0)
            ? { $type: 'float64', value: '-0' }
            : value;
  if (value instanceof Map)
    return {
      kind: 'map',
      entries: [...value.entries()].map(([k, v]) => [project(k, depth + 1), project(v, depth + 1)]),
    };
  if (Array.isArray(value)) return value.map((item) => project(item, depth + 1));
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, Value> = {};
    for (const key of Object.keys(value)) out[key] = project((value as Rec)[key], depth + 1);
    return out;
  }
  return { kind: 'unrepresentable', type: typeof value };
}
export function classify(thrown: unknown): Value {
  if (thrown === undefined) return { type: 'undefined' };
  if (thrown === null) return { type: 'null' };
  if (typeof thrown === 'string') return { type: 'string', value: thrown };
  if (typeof thrown === 'number') return { type: 'number', value: project(thrown) };
  if (typeof thrown === 'object' && typeof (thrown as Rec).message === 'string')
    return {
      type: 'error',
      name: String((thrown as Rec).name),
      message: String((thrown as Rec).message).slice(0, 500),
    };
  return { type: 'other', typeof: typeof thrown };
}
function deferred() {
  let resolve!: (value: unknown) => void, reject!: (reason: unknown) => void;
  const promise = new Promise<unknown>((a, b) => {
    resolve = a;
    reject = b;
  });
  promise.catch(() => {});
  return { promise, resolve, reject };
}
/** Per-scenario observation buckets: settlements observed during a step belong to that step. */
function recorder() {
  let started: string[] = [],
    settled: Value[] = [],
    syncThrows: Value[] = [];
  const tasks = new Map<string, ReturnType<typeof deferred>>();
  const task = (name: string) => {
    const existing = tasks.get(text(name));
    if (existing) return existing;
    const created = deferred();
    tasks.set(name, created);
    return created;
  };
  return {
    task,
    start: (name: string) => started.push(name),
    observe(handle: string, promise: unknown) {
      Promise.resolve(promise).then(
        (value) => settled.push({ handle, status: 'fulfilled', value: project(value) }),
        (reason) => settled.push({ handle, status: 'rejected', thrown: classify(reason) }),
      );
    },
    call(handle: string, fn: () => unknown) {
      try {
        this.observe(handle, fn());
      } catch (error) {
        syncThrows.push({ handle, thrown: classify(error) });
      }
    },
    settle(step: Rec) {
      const target = task(step.task);
      if (step.outcome === 'resolve') target.resolve(revive(step.value));
      else if (step.outcome === 'reject') target.reject(new Error(text(step.message)));
      else fault('outcome');
    },
    body(step: Rec) {
      const name = text(step.task),
        target = task(name);
      return () => {
        started.push(name);
        if (step.body === 'deferred' || step.body === undefined) return target.promise;
        if (step.body === 'return') return revive(step.value);
        if (step.body === 'throw') throw new Error(text(step.message));
        return fault('body');
      };
    },
    take() {
      const out = { started, settled, syncThrows };
      started = [];
      settled = [];
      syncThrows = [];
      return out;
    },
  };
}
function need<K extends keyof WorkersStoragePorts>(ports: WorkersStoragePorts, name: K) {
  const port = ports[name];
  if (typeof port !== 'function') throw new WorkersStoragePortUnavailable(String(name));
  return (port as Fn).bind(ports) as NonNullable<WorkersStoragePorts[K]>;
}
async function serialScenario(ports: WorkersStoragePorts, keyed: boolean, scenario: Rec) {
  const queue = keyed ? need(ports, 'keyed')() : need(ports, 'serial')();
  const r = recorder(),
    out: Value[] = [];
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'enqueue') {
      const body = r.body(step);
      r.call(text(step.handle), () =>
        keyed ? (queue as Rec).enqueue(text(step.key), body) : (queue as Rec).enqueue(body),
      );
    } else if (step.kind === 'settle') r.settle(step);
    else fault('serial-step');
    await quiesce();
    const { started, settled } = r.take();
    out.push({ started, settled });
  }
  return { steps: out };
}
async function timeoutScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const timeoutMs = int(scenario.timeoutMs, -1, 5000),
    keyed = scenario.variant === 'keyed';
  if (!keyed && scenario.variant !== 'single') fault('variant');
  const queue: Rec = keyed
    ? need(ports, 'promiseQueueMap')(timeoutMs)
    : need(ports, 'promiseQueue')(timeoutMs);
  const probe = (list(scenario.probeKeys ?? [], 16) as unknown[]).map((k) => text(k));
  const r = recorder(),
    out: Value[] = [];
  const onFulfilled = (value: unknown) => 'F:' + String(value);
  const onRejected = (error: unknown) => 'R:' + String((error as Rec)?.message);
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'enqueue') {
      const body = r.body(step);
      r.call(text(step.handle), () =>
        keyed ? queue.enqueue(text(step.key), body) : queue.enqueue(body),
      );
    } else if (step.kind === 'enqueue-handlers') {
      const value = r.task(step.task).promise;
      r.call(text(step.handle), () =>
        keyed
          ? queue.enqueueHandlers(text(step.key), value, onFulfilled, onRejected)
          : queue.enqueueHandlers(value, onFulfilled, onRejected),
      );
    } else if (step.kind === 'settle') r.settle(step);
    else if (step.kind === 'wait') await sleep(int(step.ms, 0, 5000));
    else fault('timeout-step');
    await quiesce();
    const { started, settled } = r.take();
    out.push(
      keyed
        ? {
            started,
            settled,
            pending: probe.filter((k) => queue.waitIfPending(k) !== undefined).sort(),
          }
        : { started, settled, size: project(queue.size()) },
    );
  }
  return { steps: out };
}
async function inOrderScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const queue = need(ports, 'inOrder')(),
    r = recorder(),
    out: Value[] = [];
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'enqueue') {
      const promise = r.task(step.task).promise;
      r.call(text(step.handle), () => queue.enqueue(promise));
    } else if (step.kind === 'settle') r.settle(step);
    else if (step.kind === 'cancel') {
      const reason = step.reason as Rec;
      if (reason?.kind === 'absent') queue.cancelAll();
      else
        queue.cancelAll(
          reason?.kind === 'null'
            ? null
            : reason?.kind === 'number'
              ? int(reason.value, -1000, 1000)
              : reason?.kind === 'string'
                ? text(reason.value)
                : reason?.kind === 'error'
                  ? new Error(text(reason.message))
                  : fault('reason'),
        );
    } else fault('in-order-step');
    await quiesce();
    out.push({ settled: r.take().settled });
  }
  return { steps: out };
}
function heapScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const item = (v: Rec) => {
    if (!isRecord(v) || typeof v.priority !== 'number' || !Number.isFinite(v.priority))
      fault('item');
    return { id: text(v.id), priority: v.priority };
  };
  const initial =
    scenario.initial === null ? undefined : (list(scenario.initial, 512) as Rec[]).map(item);
  const heap = need(ports, 'heap')(initial, (x: Rec) => x.priority);
  const values: Value[] = [];
  for (const op of list(scenario.ops, 600) as Rec[]) {
    if (op.kind === 'push') values.push((heap.push(item(op)), null));
    else if (op.kind === 'pull') values.push(project(heap.pull()));
    else if (op.kind === 'peek') values.push(project(heap.peek()));
    else if (op.kind === 'size') values.push(project(heap.size()));
    else fault('heap-op');
  }
  return { values };
}
async function groupScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const limits: Record<string, number> = {};
  if (!isRecord(scenario.groupLimits)) fault('limits');
  for (const key of Object.keys(scenario.groupLimits))
    limits[text(key)] = int(scenario.groupLimits[key], 0, 64);
  const queue = need(ports, 'group')(
    int(scenario.maxConcurrency, 0, 64),
    limits,
    int(scenario.delayMs, 0, 2000),
  );
  const r = recorder(),
    controllers = new Map<string, AbortController>(),
    out: Value[] = [];
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'enqueue') {
      const options: Rec = { group: text(step.group), priority: int(step.priority, -1e6, 1e6) };
      if (step.signal === true) {
        const controller = new AbortController();
        controllers.set(text(step.task), controller);
        options.signal = controller.signal;
      }
      const body = r.body(step);
      r.call(text(step.handle), () => queue.enqueue(body, options));
    } else if (step.kind === 'settle') r.settle(step);
    else if (step.kind === 'abort') (controllers.get(text(step.task)) ?? fault('abort')).abort();
    else if (step.kind === 'clear') queue.clearQueue();
    else if (step.kind === 'wait') await sleep(int(step.ms, 0, 5000));
    else fault('group-step');
    await quiesce();
    const { started, settled } = r.take();
    out.push({
      started,
      settled,
      running: project(queue.getRunningTasksCount()),
      enqueued: project(queue.getEnqueuedTasksCount()),
    });
  }
  return { steps: out };
}
async function lockScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const locks = need(ports, 'lockMap')(int(scenario.timeoutMs, -1, 5000)),
    r = recorder(),
    out: Value[] = [];
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'lock') {
      const keys = (list(step.keys, 16) as unknown[]).map((k) => text(k)),
        body = r.body(step);
      r.call(text(step.handle), () => locks.lock(keys, body));
    } else if (step.kind === 'settle') r.settle(step);
    else if (step.kind === 'wait') await sleep(int(step.ms, 0, 5000));
    else fault('lock-step');
    await quiesce();
    const { started, settled } = r.take();
    out.push({ started, settled });
  }
  return { steps: out };
}
async function batchScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const behaviors = list(scenario.behaviors ?? [], 32) as Rec[],
    invocations: Value[] = [];
  let calls = 0;
  const result = (items: unknown[], keyed: boolean): unknown => {
    const behavior = behaviors[calls++] ?? { kind: 'map' };
    const value = (item: unknown) => 'r:' + String(item);
    if (behavior.kind === 'throw') throw new Error(text(behavior.message));
    if (behavior.kind === 'reject') return Promise.reject(new Error(text(behavior.message)));
    if (keyed)
      return new Map(
        items
          .filter((item) => behavior.kind !== 'missing' || item !== behavior.drop)
          .map((item) => [item, value(item)]),
      );
    if (behavior.kind === 'short') return items.slice(0, int(behavior.count, 0, 64)).map(value);
    if (behavior.kind === 'indexed') return items.map((_, i) => i);
    if (behavior.kind === 'map') return items.map(value);
    return fault('behavior');
  };
  const mode = scenario.mode;
  let accept: (value: unknown) => unknown, runBatch: ((context: unknown) => unknown) | undefined;
  if (mode === 'keyed') {
    const batcher = need(
      ports,
      'keyedBatcher',
    )((items: unknown[], context: unknown) => {
      invocations.push({ args: project(items.slice()), context: project(context) });
      return result(items, true);
    });
    accept = (v) => batcher.accept(v);
    runBatch = (context) => batcher.runActiveBatch(context);
  } else {
    const config = {
      delayMs: int(scenario.delayMs, 0, 10000),
      maxSize: scenario.maxSize === null ? null : int(scenario.maxSize, 0, 64),
    };
    const fn = (items: unknown[]) => {
      invocations.push({ args: project(items.slice()) });
      return result(items, false);
    };
    if (mode === 'simple') {
      const batcher = need(ports, 'simpleBatcher')(config, fn);
      accept = (v) => batcher.accept(v);
      runBatch = () => batcher.runActiveBatch();
    } else if (mode === 'batch') accept = need(ports, 'batch')(config, fn);
    else return fault('mode');
  }
  const r = recorder(),
    out: Value[] = [];
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'accept') r.call(text(step.handle), () => accept(revive(step.value)));
    else if (step.kind === 'run' && runBatch) {
      const context = revive(step.context);
      r.call(text(step.handle), () => runBatch!(context));
    } else if (step.kind === 'wait') await sleep(int(step.ms, 0, 5000));
    else fault('batch-step');
    await quiesce();
    const { settled, syncThrows } = r.take();
    out.push({ invocations: invocations.splice(0), settled, syncThrows });
  }
  return { steps: out };
}
const backendMethods = ['write', 'read', 'get', 'keys', 'index', 'ack', 'delete', 'clear', 'count'];
function scriptedBackend(
  script: Rec,
  calls: Value[],
  deferreds: Map<string, ReturnType<typeof deferred>>,
) {
  if (!isRecord(script)) fault('script');
  const queues: Record<string, Rec[]> = {};
  for (const key of Object.keys(script)) {
    if (!backendMethods.includes(key)) fault('script-method');
    queues[key] = (list(script[key], 64) as Rec[]).slice();
  }
  const backend: Rec = {};
  for (const method of backendMethods)
    backend[method] = function (...args: unknown[]) {
      calls.push({ method, args: project(args) });
      const reply = queues[method]?.shift();
      if (!reply) return Promise.resolve(undefined);
      if (reply.kind === 'value') return Promise.resolve(revive(reply.value));
      if (reply.kind === 'reject') return Promise.reject(new Error(text(reply.message)));
      if (reply.kind === 'deferred') {
        const pending = deferred();
        deferreds.set(text(reply.id), pending);
        return pending.promise;
      }
      return fault('reply');
    };
  return backend;
}
const queueMethods = [
  'addAndCommit',
  'read',
  'get',
  'keys',
  'index',
  'ack',
  'delete',
  'clear',
  'count',
  'commit',
];
const danglingMethods = ['init', 'isEmpty', 'read', 'add', 'commit', 'clear'];
async function persistedScenario(
  ports: WorkersStoragePorts,
  scenario: Rec,
  env: WorkersStorageEnvironment,
) {
  const calls: Value[] = [],
    events: Value[] = [],
    deferreds = new Map<string, ReturnType<typeof deferred>>(),
    backend = scriptedBackend(scenario.script ?? {}, calls, deferreds),
    r = recorder(),
    out: Value[] = [],
    unsubscribers = new Map<string, () => void>(),
    instances: unknown[] = [];
  const target = scenario.target;
  let cache: Rec | undefined, queue: Rec | undefined, dangling: Rec | undefined;
  if (target === 'cache')
    cache = need(ports, 'persistedCache')(
      text(scenario.name),
      (...args: unknown[]) => backend.write(...args),
      revive(scenario.config),
    );
  else if (target === 'queue')
    queue = need(ports, 'persistedQueue')(text(scenario.name), backend, revive(scenario.config));
  else if (target === 'dangling') dangling = need(ports, 'dangling')();
  else fault('target');
  env.takeUnhandled?.();
  for (const step of list(scenario.steps, 300) as Rec[]) {
    if (step.kind === 'add' && cache)
      r.call(text(step.handle), () => cache!.add(revive(step.value)));
    else if (step.kind === 'commit' && (cache || queue))
      r.call(text(step.handle), () => (cache ?? queue)!.commit());
    else if (step.kind === 'config' && cache) cache.config(revive(step.config));
    else if (step.kind === 'subscribe' && queue) {
      const sub = text(step.sub);
      unsubscribers.set(
        sub,
        queue.subscribe((event: Rec) => events.push({ sub, type: String(event?.type) })),
      );
    } else if (step.kind === 'unsubscribe' && queue)
      (unsubscribers.get(text(step.sub)) ?? fault('sub'))();
    else if (step.kind === 'call' && queue) {
      const method = text(step.method);
      if (!queueMethods.includes(method)) fault('queue-method');
      const arg = step.arg;
      r.call(text(step.handle), () =>
        isRecord(arg) && arg.$type === 'absent' ? queue![method]() : queue![method](revive(arg)),
      );
    } else if (step.kind === 'dangling' && dangling) {
      const method = text(step.method);
      if (!danglingMethods.includes(method)) fault('dangling-method');
      r.call(text(step.handle), () => {
        if (method === 'init') {
          const instance = dangling!.init(backend);
          if (!instances.includes(instance)) instances.push(instance);
          return { instance: instances.indexOf(instance) };
        }
        return method === 'add' ? dangling!.add(revive(step.arg)) : dangling![method]();
      });
    } else if (step.kind === 'backend-settle') {
      const pending = deferreds.get(text(step.id)) ?? fault('backend-id');
      if (step.outcome === 'resolve') pending.resolve(revive(step.value));
      else pending.reject(new Error(text(step.message)));
    } else if (step.kind === 'wait') await sleep(int(step.ms, 0, 5000));
    else fault('persisted-step');
    await quiesce();
    const { settled, syncThrows } = r.take();
    out.push({
      calls: calls.splice(0),
      events: events.splice(0),
      settled,
      syncThrows,
      unhandled: (env.takeUnhandled?.() ?? []).map(classify),
    });
  }
  return { steps: out };
}
async function timerScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const fired: Value[] = [],
    timer = need(ports, 'shiftTimer')((payload: unknown) => fired.push(project(payload))),
    methods = [
      'onOrBefore',
      'onOrAfter',
      'debounce',
      'debounceAndCap',
      'forceRunNow',
      'forceRunNowIfScheduled',
      'cancel',
      'isScheduled',
    ],
    out: Value[] = [];
  for (const step of list(scenario.steps, 100) as Rec[]) {
    let returned: Value = absent();
    if (step.kind === 'call') {
      const method = text(step.method);
      if (!methods.includes(method)) fault('timer-method');
      const args = (list(step.args, 4) as unknown[]).map(revive);
      try {
        returned = project(timer[method](...args));
      } catch (error) {
        returned = { thrown: classify(error) };
      }
    } else if (step.kind === 'wait') await sleep(int(step.ms, 0, 5000));
    else fault('timer-step');
    await quiesce();
    out.push({ fired: fired.splice(0), returned, scheduled: project(timer.isScheduled()) });
  }
  return { steps: out };
}
async function batchesScenario(ports: WorkersStoragePorts, scenario: Rec) {
  const count = int(scenario.count, 0, 5000),
    items = Array.from({ length: count }, (_, i) => i),
    batches: Value[] = [];
  const abortAfter = scenario.abortAfterBatch ?? null,
    throwAt = scenario.throwAtBatch ?? null;
  const controller =
    abortAfter !== null || scenario.abortBefore === true ? new AbortController() : undefined;
  if (scenario.abortBefore === true) controller!.abort();
  let options: unknown;
  if (scenario.options !== null) {
    if (!isRecord(scenario.options)) fault('options');
    options = {
      ...(revive(scenario.options) as Rec),
      ...(controller ? { abortController: controller } : {}),
    };
  } else if (controller) fault('options-null-abort');
  const fn = (slice: number[]) => {
    const index =
      batches.push({ first: slice[0]!, last: slice[slice.length - 1]!, length: slice.length }) - 1;
    if (index === abortAfter) controller!.abort();
    if (index === throwAt) return Promise.reject(new Error('batch-' + index));
    return undefined;
  };
  const outcome = await Promise.race([
    Promise.resolve()
      .then(() => need(ports, 'runInBatches')(items, fn, options))
      .then(
        (value) => ({ status: 'fulfilled', value: project(value) }),
        (reason) => ({ status: 'rejected', thrown: classify(reason) }),
      ),
    sleep(10000).then(() => ({ status: 'pending' })),
  ]);
  return { batches, outcome: outcome as Value };
}
/** Runs every scenario sequentially with fresh implementation instances. */
export async function runWorkersStorageOperation(
  ports: WorkersStoragePorts,
  operation: string,
  input: unknown,
  env: WorkersStorageEnvironment = {},
): Promise<Value> {
  if (!isRecord(input) || Object.keys(input).join() !== 'scenarios') fault('envelope');
  const scenarios = list((input as Rec).scenarios, 32) as Rec[];
  if (!scenarios.length) fault('empty');
  if (
    operation === 'wa.storage.persisted-queue@1' &&
    scenarios.some((s) => s?.target === 'dangling') &&
    scenarios.length !== 1
  )
    fault('dangling-singleton-needs-fresh-process');
  const results: Value[] = [];
  for (const scenario of scenarios) {
    if (!isRecord(scenario)) fault('scenario');
    if (operation === 'wa.queue.serial@1')
      results.push(await serialScenario(ports, false, scenario));
    else if (operation === 'wa.queue.keyed-serial@1')
      results.push(await serialScenario(ports, true, scenario));
    else if (operation === 'wa.queue.release-timeout@1')
      results.push(await timeoutScenario(ports, scenario));
    else if (operation === 'wa.queue.in-order-settlement@1')
      results.push(await inOrderScenario(ports, scenario));
    else if (operation === 'wa.queue.priority-heap@1') results.push(heapScenario(ports, scenario));
    else if (operation === 'wa.queue.group-concurrency@1')
      results.push(await groupScenario(ports, scenario));
    else if (operation === 'wa.lock.multi-key@1') results.push(await lockScenario(ports, scenario));
    else if (operation === 'wa.batch.accumulate@1')
      results.push(await batchScenario(ports, scenario));
    else if (operation === 'wa.storage.persisted-queue@1')
      results.push(await persistedScenario(ports, scenario, env));
    else if (operation === 'wa.timer.shift-timer@1')
      results.push(await timerScenario(ports, scenario));
    else if (operation === 'wa.batch.run-in-batches@1')
      results.push(await batchesScenario(ports, scenario));
    else throw new WorkersStoragePortUnavailable('operation:' + operation);
  }
  return { results };
}
