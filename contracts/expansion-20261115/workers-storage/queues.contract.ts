// Workers, storage, queues and offline recovery: executable shared contract, version 1.
// Self-contained (no imports) so Sentinel can mirror the exact bytes. Expected values,
// oracle models and generators stay here; adapters receive operation inputs only.
// Queue/lock/batch/timer cases characterize source-read semantics of the cited WA
// modules (see metadata) or independent ordering specs. Synthetic storage backends are
// scripted authored replies, never genuine IndexedDB/CacheStorage persistence.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
}
type Rec = Record<string, any>;

export const workersStorageOperations = {
  serial: 'wa.queue.serial@1',
  keyed: 'wa.queue.keyed-serial@1',
  timeout: 'wa.queue.release-timeout@1',
  inOrder: 'wa.queue.in-order-settlement@1',
  heap: 'wa.queue.priority-heap@1',
  group: 'wa.queue.group-concurrency@1',
  lock: 'wa.lock.multi-key@1',
  batch: 'wa.batch.accumulate@1',
  persisted: 'wa.storage.persisted-queue@1',
  timer: 'wa.timer.shift-timer@1',
  batches: 'wa.batch.run-in-batches@1',
} as const;
export const workersStorageSeeds = [
  0x51554555, 0x4b455945, 0x494e4f52, 0x48454150, 0x47524f55, 0x4c4f434b,
] as const;
export const workersStorageScope = {
  id: 'wa.workers-storage.queues-v1',
  version: 1,
  flush: 'After every step the adapter awaits 8 zero-delay macrotask turns before snapshotting.',
  timing:
    'wait steps use real native timers; every timing case keeps at least 90ms between a timer expiry and the snapshot that distinguishes it.',
  lcg: 'uint32 state, multiplier 1664525, increment 1013904223; draws use the high 32-bit fraction.',
} as const;

const absent: Value = { $type: 'absent' };
const err = (message: string, name = 'Error'): Value => ({ type: 'error', name, message });
const str = (value: string): Value => ({ type: 'string', value });
const ok = (handle: string, value: Value): Value => ({ handle, status: 'fulfilled', value });
const no = (handle: string, thrown: Value): Value => ({ handle, status: 'rejected', thrown });
const rng = (seed: number) => {
  let state = seed >>> 0;
  return (n: number) => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return Math.floor((state / 4294967296) * n);
  };
};
const shuffle = <T>(draw: (n: number) => number, values: T[]) => {
  const out = values.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};
const isRecord = (value: unknown): value is Rec =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const steps = (started: string[], settled: Value[], extra: Rec = {}): Value => ({
  started,
  settled,
  ...extra,
});
async function observe(context: Context, operation: string, scenarios: Value[]) {
  const observed: unknown = await context.subject.invoke(operation, { scenarios });
  context.assert.equal(
    isRecord(observed) &&
      Array.isArray(observed.results) &&
      observed.results.length === scenarios.length,
    true,
  );
  return (observed as Rec).results as Value[];
}
const enq = (handle: string, task: string, extra: Rec = {}): Value => ({
  kind: 'enqueue',
  handle,
  task,
  body: 'deferred',
  ...extra,
});
const settle = (task: string, value: Value): Value => ({
  kind: 'settle',
  task,
  outcome: 'resolve',
  value,
});
const fail = (task: string, message: string): Value => ({
  kind: 'settle',
  task,
  outcome: 'reject',
  message,
});
const wait = (ms: number): Value => ({ kind: 'wait', ms });

// ---- Serial and keyed serial queues: independent FIFO-per-key oracle ----
function serialOracle(input: Rec[]) {
  const tasks = new Map<string, Rec>(),
    queues = new Map<string, Rec[]>();
  return input.map((step) => {
    const started: string[] = [],
      settled: Value[] = [];
    if (step.kind === 'enqueue') {
      const task = { ...step, key: step.key ?? '', started: false } as Rec;
      tasks.set(step.task, task);
      if (!queues.has(task.key)) queues.set(task.key, []);
      queues.get(task.key)!.push(task);
    } else
      tasks.get(step.task)!.outcome =
        step.outcome === 'resolve'
          ? { status: 'fulfilled', value: step.value }
          : { status: 'rejected', thrown: err(step.message) };
    for (const queue of queues.values())
      while (queue.length) {
        const head = queue[0]!;
        if (!head.started) {
          head.started = true;
          started.push(head.task);
          if (head.body === 'return') head.outcome = { status: 'fulfilled', value: head.value };
          if (head.body === 'throw')
            head.outcome = { status: 'rejected', thrown: err(head.message) };
        }
        if (!head.outcome) break;
        settled.push({ handle: head.handle, ...head.outcome });
        queue.shift();
      }
    return steps(started, settled);
  });
}
const primitive = (draw: (n: number) => number, i: number): Value =>
  [`v${i}`, i * 7 - 3, null, absent, i % 2 === 0, '', 0][draw(7)]!;
function generateSerial(seed: number, count: number, keys: string[]) {
  const draw = rng(seed);
  return Array.from({ length: count }, () => {
    const n = 3 + draw(6),
      out: Rec[] = [],
      pending: string[] = [];
    let next = 0;
    while (next < n || pending.length) {
      if (next < n && (!pending.length || draw(3) > 0)) {
        const roll = draw(10),
          task = `t${next}`;
        const body =
          roll < 7
            ? { body: 'deferred' }
            : roll < 9
              ? { body: 'return', value: primitive(draw, next) }
              : { body: 'throw', message: `sync-${next}` };
        out.push({
          kind: 'enqueue',
          handle: `h${next}`,
          task,
          ...(keys.length ? { key: keys[draw(keys.length)]! } : {}),
          ...body,
        });
        if (body.body === 'deferred') pending.push(task);
        next++;
      } else {
        const task = pending.splice(draw(pending.length), 1)[0]!;
        out.push(
          (draw(4) === 0
            ? fail(task, `fail-${task}`)
            : settle(task, primitive(draw, next + 11))) as Rec,
        );
      }
    }
    return out;
  });
}
const serialHand: [string, Value[]][] = [
  [
    'fifo-settle-before-start',
    [enq('a', 'A'), enq('b', 'B'), settle('B', 'vb'), settle('A', 'va')],
  ],
  ['rejection-does-not-block-successor', [enq('a', 'A'), enq('b', 'B'), fail('A', 'boom')]],
  [
    'sync-throw-isolated',
    [
      enq('a', 'A', { body: 'throw', message: 'sync' }),
      enq('b', 'B', { body: 'return', value: 'v' }),
    ],
  ],
  [
    'returned-values-keep-null-zero-empty-absent-false',
    [null, 'null', 0, '', absent, false].map((value, i) =>
      enq(`h${i}`, `T${i}`, { body: 'return', value }),
    ),
  ],
  [
    'structured-resolution-preserved',
    [enq('a', 'A'), settle('A', { list: [1, 'two', null], nested: { flag: true } })],
  ],
  ['idle-queue-restarts-immediately', [enq('a', 'A'), settle('A', 1), enq('b', 'B')]],
  [
    'rejected-before-start-observed-at-start',
    [enq('a', 'A'), enq('b', 'B'), fail('B', 'early'), settle('A', 'x')],
  ],
  [
    'mixed-bodies-run-in-order',
    [
      enq('a', 'A'),
      enq('b', 'B', { body: 'return', value: 2 }),
      enq('c', 'C', { body: 'throw', message: 'c' }),
      enq('d', 'D'),
      settle('A', 1),
      settle('D', 4),
    ],
  ],
  [
    'ten-deferred-reverse-settlement',
    [
      ...Array.from({ length: 10 }, (_, i) => enq(`h${i}`, `T${i}`)),
      ...Array.from({ length: 10 }, (_, i) => settle(`T${9 - i}`, 9 - i)),
    ],
  ],
];
const keyedHand: [string, Value[]][] = [
  ['independent-keys-concurrent', [enq('a', 'A', { key: 'x' }), enq('b', 'B', { key: 'y' })]],
  [
    'same-key-serializes-other-key-free',
    [
      enq('a', 'A', { key: 'x' }),
      enq('b', 'B', { key: 'x' }),
      enq('c', 'C', { key: 'y' }),
      settle('C', 'c'),
      settle('A', 'a'),
      settle('B', 'b'),
    ],
  ],
  [
    'key-reuse-after-drain',
    [enq('a', 'A', { key: 'x' }), settle('A', 1), enq('b', 'B', { key: 'x' })],
  ],
  [
    'distinct-string-keys',
    [
      enq('a', 'A', { key: '1' }),
      enq('b', 'B', { key: '01' }),
      enq('c', 'C', { key: '' }),
      enq('d', 'D', { key: ' ' }),
    ],
  ],
  [
    'failure-isolated-per-key',
    [
      enq('a', 'A', { key: 'x' }),
      enq('b', 'B', { key: 'y' }),
      enq('c', 'C', { key: 'x' }),
      fail('A', 'x-failed'),
      settle('B', 'y-ok'),
      settle('C', 'x-next'),
    ],
  ],
  [
    'sync-bodies-across-keys',
    [
      enq('a', 'A', { key: 'x', body: 'throw', message: 'x' }),
      enq('b', 'B', { key: 'y', body: 'return', value: null }),
      enq('c', 'C', { key: 'x', body: 'return', value: 0 }),
    ],
  ],
];

// ---- Release timeout, size and pending-key state (PromiseQueue/PromiseQueueMap) ----
const single = (started: string[], settled: Value[], size: number) =>
  steps(started, settled, { size });
const keyed = (started: string[], settled: Value[], pending: string[]) =>
  steps(started, settled, { pending });
const timeoutCases: [string, Rec, Value[]][] = [
  [
    'no-timeout-holds-successor',
    {
      variant: 'single',
      timeoutMs: -1,
      steps: [enq('a', 'A'), enq('b', 'B'), wait(300), settle('A', 'a'), settle('B', 'b')],
    },
    [
      single(['A'], [], 1),
      single([], [], 2),
      single([], [], 2),
      single(['B'], [ok('a', 'a')], 1),
      single([], [ok('b', 'b')], 0),
    ],
  ],
  [
    'enqueue-time-timeout-releases-chain',
    {
      variant: 'single',
      timeoutMs: 300,
      steps: [
        enq('a', 'A'),
        enq('b', 'B'),
        enq('c', 'C'),
        wait(20),
        wait(430),
        settle('C', 'c'),
        settle('A', 'a'),
        fail('B', 'b'),
      ],
    },
    [
      single(['A'], [], 1),
      single([], [], 2),
      single([], [], 3),
      single([], [], 3),
      single(['B', 'C'], [], 0),
      single([], [ok('c', 'c')], 0),
      single([], [ok('a', 'a')], 0),
      single([], [no('b', err('b'))], 0),
    ],
  ],
  [
    'expired-chain-starts-late-enqueue',
    {
      variant: 'single',
      timeoutMs: 150,
      steps: [enq('a', 'A'), wait(600), enq('b', 'B'), settle('B', 'b'), settle('A', 'a')],
    },
    [
      single(['A'], [], 1),
      single([], [], 0),
      single(['B'], [], 1),
      single([], [ok('b', 'b')], 0),
      single([], [ok('a', 'a')], 0),
    ],
  ],
  [
    'early-settle-then-successor-timer-from-enqueue',
    {
      variant: 'single',
      timeoutMs: 400,
      steps: [
        enq('a', 'A'),
        enq('b', 'B'),
        wait(200),
        settle('A', 'a'),
        wait(300),
        enq('c', 'C'),
        settle('B', 'b'),
        settle('C', 'c'),
      ],
    },
    [
      single(['A'], [], 1),
      single([], [], 2),
      single([], [], 2),
      single(['B'], [ok('a', 'a')], 1),
      single([], [], 0),
      single(['C'], [], 1),
      single([], [ok('b', 'b')], 1),
      single([], [ok('c', 'c')], 0),
    ],
  ],
  [
    'zero-timeout-does-not-serialize',
    {
      variant: 'single',
      timeoutMs: 0,
      steps: [enq('a', 'A'), enq('b', 'B'), settle('B', 'b'), settle('A', 'a')],
    },
    [
      single(['A'], [], 0),
      single(['B'], [], 0),
      single([], [ok('b', 'b')], 0),
      single([], [ok('a', 'a')], 0),
    ],
  ],
  [
    'sync-throw-releases-size',
    {
      variant: 'single',
      timeoutMs: -1,
      steps: [enq('a', 'A', { body: 'throw', message: 'x' }), enq('b', 'B'), settle('B', 1)],
    },
    [single(['A'], [no('a', err('x'))], 0), single(['B'], [], 1), single([], [ok('b', 1)], 0)],
  ],
  [
    'handlers-run-after-predecessor',
    {
      variant: 'single',
      timeoutMs: -1,
      steps: [
        enq('a', 'A'),
        { kind: 'enqueue-handlers', handle: 'h', task: 'D' },
        settle('D', 'd'),
        settle('A', 'a'),
      ],
    },
    [
      single(['A'], [], 1),
      single([], [], 2),
      single([], [], 2),
      single([], [ok('a', 'a'), ok('h', 'F:d')], 0),
    ],
  ],
  [
    'keyed-expiry-clears-pending-entry',
    {
      variant: 'keyed',
      timeoutMs: 150,
      probeKeys: ['x', 'y'],
      steps: [
        enq('a', 'A', { key: 'x' }),
        enq('b', 'B', { key: 'y' }),
        settle('B', 'b'),
        wait(600),
        enq('c', 'C', { key: 'x' }),
        settle('C', 'c'),
        settle('A', 'a'),
      ],
    },
    [
      keyed(['A'], [], ['x']),
      keyed(['B'], [], ['x', 'y']),
      keyed([], [ok('b', 'b')], ['x']),
      keyed([], [], []),
      keyed(['C'], [], ['x']),
      keyed([], [ok('c', 'c')], []),
      keyed([], [ok('a', 'a')], []),
    ],
  ],
  [
    'keyed-entry-held-by-latest-wrapper',
    {
      variant: 'keyed',
      timeoutMs: -1,
      probeKeys: ['x'],
      steps: [
        enq('a', 'A', { key: 'x' }),
        enq('b', 'B', { key: 'x' }),
        settle('A', 'a'),
        settle('B', 'b'),
      ],
    },
    [
      keyed(['A'], [], ['x']),
      keyed([], [], ['x']),
      keyed(['B'], [ok('a', 'a')], ['x']),
      keyed([], [ok('b', 'b')], []),
    ],
  ],
  [
    'keyed-handlers-recover-rejection',
    {
      variant: 'keyed',
      timeoutMs: -1,
      probeKeys: ['k'],
      steps: [{ kind: 'enqueue-handlers', handle: 'h', task: 'D', key: 'k' }, fail('D', 'bad')],
    },
    [keyed([], [], ['k']), keyed([], [ok('h', 'R:bad')], [])],
  ],
];

// ---- In-order settlement with cancelAll (WAInOrderPromiseQueue) ----
const reasonThrown = (reason: Rec): Value =>
  reason.kind === 'absent' || reason.kind === 'null'
    ? err('', 'AbortError')
    : reason.kind === 'number'
      ? { type: 'number', value: reason.value }
      : reason.kind === 'string'
        ? str(reason.value)
        : err(reason.message);
function inOrderOracle(input: Rec[]) {
  const entries: Rec[] = [],
    outcomes = new Map<string, Value>();
  return input.map((step) => {
    const settled: Value[] = [];
    if (step.kind === 'enqueue') entries.push({ handle: step.handle, task: step.task });
    else if (step.kind === 'settle')
      outcomes.set(
        step.task,
        step.outcome === 'resolve'
          ? { status: 'fulfilled', value: step.value }
          : { status: 'rejected', thrown: err(step.message) },
      );
    else
      for (const entry of entries)
        if (!entry.done) {
          entry.done = true;
          settled.push(no(entry.handle, reasonThrown(step.reason)));
        }
    for (const entry of entries) {
      const outcome = outcomes.get(entry.task) as Rec | undefined;
      if (!outcome) break;
      if (!entry.done) {
        entry.done = true;
        settled.push({ handle: entry.handle, ...outcome });
      }
    }
    return { settled };
  });
}
const cancel = (reason: Value): Value => ({ kind: 'cancel', reason });
const inOrderHand: [string, Value[]][] = [
  [
    'settles-in-enqueue-order',
    [
      enq('a', 'A'),
      enq('b', 'B'),
      enq('c', 'C'),
      settle('C', 'c'),
      settle('B', 'b'),
      settle('A', 'a'),
    ],
  ],
  ['rejection-does-not-block', [enq('a', 'A'), enq('b', 'B'), fail('A', 'x'), settle('B', 'b')]],
  [
    'cancel-string-reason',
    [
      enq('a', 'A'),
      enq('b', 'B'),
      cancel({ kind: 'string', value: 'stop' }),
      settle('A', 'a'),
      settle('B', 'b'),
    ],
  ],
  ['cancel-absent-reason-abort-error', [enq('a', 'A'), cancel({ kind: 'absent' })]],
  ['cancel-null-reason-abort-error', [enq('a', 'A'), cancel({ kind: 'null' })]],
  ['cancel-zero-reason-thrown', [enq('a', 'A'), cancel({ kind: 'number', value: 0 })]],
  ['cancel-empty-string-reason-thrown', [enq('a', 'A'), cancel({ kind: 'string', value: '' })]],
  ['cancel-error-reason', [enq('a', 'A'), cancel({ kind: 'error', message: 'halt' })]],
  [
    'post-cancel-enqueue-waits-for-cancelled-task',
    [
      enq('a', 'A'),
      cancel({ kind: 'string', value: 'stop' }),
      enq('b', 'B'),
      settle('B', 'b'),
      settle('A', 'a'),
    ],
  ],
  [
    'settled-handle-unaffected-by-cancel',
    [enq('a', 'A'), settle('A', 'a'), enq('b', 'B'), cancel({ kind: 'string', value: 'stop' })],
  ],
  [
    'latest-cancel-reason-per-epoch',
    [
      enq('a', 'A'),
      cancel({ kind: 'string', value: 'one' }),
      enq('b', 'B'),
      cancel({ kind: 'string', value: 'two' }),
    ],
  ],
  [
    'cancel-empty-queue-noop',
    [cancel({ kind: 'string', value: 'x' }), enq('a', 'A'), settle('A', 'a')],
  ],
];
function generateInOrder(seed: number, count: number) {
  const draw = rng(seed);
  return Array.from({ length: count }, () => {
    const n = 3 + draw(5),
      out: Rec[] = [],
      pending: string[] = [];
    let next = 0;
    while (next < n || pending.length) {
      const roll = draw(10);
      if (next < n && (!pending.length || roll < 5)) {
        out.push(enq(`h${next}`, `t${next}`) as Rec);
        pending.push(`t${next++}`);
      } else if (roll === 9)
        out.push(
          cancel(
            [
              { kind: 'absent' },
              { kind: 'null' },
              { kind: 'number', value: draw(3) },
              { kind: 'string', value: `r${draw(9)}` },
              { kind: 'error', message: `e${draw(9)}` },
            ][draw(5)]!,
          ) as Rec,
        );
      else {
        const task = pending.splice(draw(pending.length), 1)[0]!;
        out.push(
          (draw(4) === 0 ? fail(task, `f-${task}`) : settle(task, primitive(draw, n))) as Rec,
        );
      }
    }
    return out;
  });
}

// ---- Priority heap: independent minimum-priority oracle ----
function heapExpected(scenario: Rec, actual: unknown): Value[] {
  const items: Rec[] = (scenario.initial ?? []).map((item: Rec) => ({ ...item })),
    out: Value[] = [],
    observed = Array.isArray(actual) ? actual : [];
  scenario.ops.forEach((op: Rec, index: number) => {
    if (op.kind === 'push') {
      items.push({ id: op.id, priority: op.priority });
      return void out.push(null);
    }
    if (op.kind === 'size') return void out.push(items.length);
    if (!items.length) return void out.push(absent);
    const min = Math.min(...items.map((item) => item.priority)),
      candidates = items.filter((item) => item.priority === min),
      seen = observed[index] as Rec | undefined,
      chosen =
        candidates.find((item) => isRecord(seen) && seen.id === item.id && seen.priority === min) ??
        candidates[0]!;
    out.push({ id: chosen.id, priority: chosen.priority });
    if (op.kind === 'pull') items.splice(items.indexOf(chosen), 1);
  });
  return out;
}
const push = (id: string, priority: number): Value => ({ kind: 'push', id, priority });
const pull: Value = { kind: 'pull' },
  peek: Value = { kind: 'peek' },
  size: Value = { kind: 'size' };
const heapHand: [string, Rec][] = [
  [
    'ascending-pushes',
    {
      initial: [],
      ops: [...[1, 2, 3, 4, 5].map((p) => push(`i${p}`, p)), ...Array(6).fill(pull), size],
    },
  ],
  [
    'descending-pushes',
    { initial: [], ops: [...[5, 4, 3, 2, 1].map((p) => push(`i${p}`, p)), ...Array(5).fill(pull)] },
  ],
  [
    'interleaved-push-pull',
    {
      initial: [],
      ops: [
        push('a', 8),
        push('b', 3),
        pull,
        push('c', 1),
        push('d', 9),
        pull,
        peek,
        pull,
        size,
        pull,
        pull,
      ],
    },
  ],
  [
    'constructor-initial-items',
    {
      initial: [
        { id: 'c', priority: 3 },
        { id: 'a', priority: 1 },
        { id: 'b', priority: 2 },
      ],
      ops: [size, pull, pull, pull, pull],
    },
  ],
  [
    'constructor-null-initial',
    { initial: null, ops: [size, peek, pull, push('a', 1), peek, size] },
  ],
  [
    'negative-fractional-extreme-priorities',
    {
      initial: [],
      ops: [
        push('a', -5),
        push('b', 0.5),
        push('c', -0.25),
        push('d', 1e9),
        push('e', -1e9),
        push('f', 0),
        ...Array(6).fill(pull),
      ],
    },
  ],
  [
    'peek-does-not-remove',
    { initial: [], ops: [push('a', 2), push('b', 1), peek, peek, size, pull, peek, size] },
  ],
  [
    'ties-any-minimum',
    {
      initial: [],
      ops: [push('a', 1), push('b', 1), push('c', 2), push('d', 1), ...Array(4).fill(pull)],
    },
  ],
  ['pull-empty-then-push', { initial: [], ops: [pull, peek, size, push('a', 4), pull, pull] }],
  [
    'large-permutation-128',
    (() => {
      const order = shuffle(
        rng(0x31323820),
        Array.from({ length: 128 }, (_, i) => i),
      );
      return {
        initial: [],
        ops: [...order.map((p) => push(`n${p}`, p)), ...Array(129).fill(pull)],
      };
    })(),
  ],
];
function generateHeap(seed: number, count: number, range: number) {
  const draw = rng(seed);
  return Array.from({ length: count }, (_, sequence) => {
    const ops: Value[] = [],
      length = 30 + draw(31);
    let id = 0;
    for (let i = 0; i < length; i++) {
      const roll = draw(10);
      ops.push(
        roll < 5
          ? push(`g${sequence}-${id++}`, draw(range) - (range >> 2))
          : roll < 8
            ? pull
            : roll < 9
              ? peek
              : size,
      );
    }
    return { initial: [], ops };
  });
}

// ---- Group-limited concurrent priority queue (WAConcurrentPriorityPromiseQueue) ----
function groupOracle(scenario: Rec) {
  const tasks = new Map<string, Rec>(),
    limit = (group: string) => scenario.groupLimits[group] ?? Infinity;
  let heaps = new Map<string, Rec[]>(),
    running = new Map<string, Set<Rec>>();
  const count = () => [...running.values()].reduce((sum, set) => sum + set.size, 0);
  const queued = () => [...heaps.values()].reduce((sum, heap) => sum + heap.length, 0);
  return scenario.steps.map((step: Rec) => {
    const started: string[] = [],
      settled: Value[] = [];
    if (step.kind === 'enqueue') {
      const task = { ...step, aborted: false } as Rec;
      tasks.set(step.task, task);
      if (!heaps.has(step.group)) heaps.set(step.group, []);
      heaps.get(step.group)!.push(task);
    } else if (step.kind === 'settle' || step.kind === 'fail') {
      const task = tasks.get(step.task)!;
      task.outcome =
        step.outcome === 'resolve'
          ? { status: 'fulfilled', value: step.value }
          : { status: 'rejected', thrown: err(step.message) };
    } else if (step.kind === 'abort') tasks.get(step.task)!.aborted = true;
    else if (step.kind === 'clear') {
      heaps = new Map();
      running = new Map();
    }
    const finishing: Rec[] = [];
    for (let changed = true; changed;) {
      changed = false;
      for (const task of tasks.values())
        if (task.set && task.outcome && !task.reported) {
          task.reported = true;
          task.set.delete(task);
          settled.push({ handle: task.handle, ...task.outcome });
          finishing.push(task);
          changed = true;
        }
      if (step.kind === 'wait' || scenario.delayMs === 0 || !finishing.length)
        while (count() < scenario.maxConcurrency) {
          let picked: Rec | undefined;
          for (const [group, heap] of heaps)
            if (heap.length && !((running.get(group)?.size ?? -1) >= limit(group))) {
              const min = Math.min(...heap.map((t) => t.priority));
              picked = heap.splice(
                heap.findIndex((t) => t.priority === min),
                1,
              )[0]!;
              break;
            }
          if (!picked) break;
          if (picked.aborted) continue;
          if (!running.has(picked.group)) running.set(picked.group, new Set());
          picked.set = running.get(picked.group)!;
          picked.set.add(picked);
          started.push(picked.task);
          changed = true;
        }
    }
    return steps(started, settled, { running: count(), enqueued: queued() });
  });
}
const genq = (task: string, group: string, priority: number, extra: Rec = {}): Value => ({
  kind: 'enqueue',
  handle: task.toLowerCase(),
  task,
  group,
  priority,
  signal: false,
  ...extra,
});
const groupHand: [string, Rec][] = [
  [
    'global-limit-two',
    {
      maxConcurrency: 2,
      groupLimits: {},
      delayMs: 0,
      steps: [
        genq('A', 'g', 1),
        genq('B', 'g', 2),
        genq('C', 'g', 3),
        settle('A', 'a'),
        settle('B', 'b'),
        settle('C', 'c'),
      ],
    },
  ],
  [
    'priority-within-group',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [
        genq('A', 'g', 5),
        genq('B', 'g', 3),
        genq('C', 'g', 1),
        genq('D', 'g', 4),
        settle('A', 1),
        settle('C', 3),
        settle('B', 2),
        settle('D', 4),
      ],
    },
  ],
  [
    'group-limit-blocks-only-its-group',
    {
      maxConcurrency: 3,
      groupLimits: { g1: 1 },
      delayMs: 0,
      steps: [
        genq('A', 'g1', 1),
        genq('B', 'g1', 2),
        genq('C', 'g2', 1),
        settle('C', 'c'),
        settle('A', 'a'),
        settle('B', 'b'),
      ],
    },
  ],
  [
    'group-insertion-order-beats-priority',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [
        genq('A', 'g1', 9),
        genq('B', 'g2', 1),
        genq('C', 'g1', 5),
        settle('A', 'a'),
        settle('C', 'c'),
        settle('B', 'b'),
      ],
    },
  ],
  [
    'aborted-before-dispatch-skipped-never-settles',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [
        genq('A', 'g', 1),
        genq('B', 'g', 2, { signal: true }),
        { kind: 'abort', task: 'B' },
        genq('C', 'g', 3),
        settle('A', 'a'),
        settle('C', 'c'),
      ],
    },
  ],
  [
    'abort-after-start-no-effect',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [genq('A', 'g', 1, { signal: true }), { kind: 'abort', task: 'A' }, settle('A', 'a')],
    },
  ],
  [
    'rejection-propagates-and-continues',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [genq('A', 'g', 1), genq('B', 'g', 2), fail('A', 'x'), settle('B', 'b')],
    },
  ],
  [
    'clear-drops-queued-and-resets-running-count',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [
        genq('A', 'g', 1),
        genq('B', 'g', 2),
        { kind: 'clear' },
        genq('C', 'g', 3),
        settle('A', 'a'),
        settle('C', 'c'),
      ],
    },
  ],
  [
    'zero-concurrency-never-runs',
    { maxConcurrency: 0, groupLimits: {}, delayMs: 0, steps: [genq('A', 'g', 1)] },
  ],
  [
    'zero-group-limit-admits-first-task-only',
    {
      maxConcurrency: 2,
      groupLimits: { g: 0 },
      delayMs: 0,
      steps: [genq('A', 'g', 1), genq('B', 'g', 2), settle('A', 'a')],
    },
  ],
  [
    'delay-defers-next-dispatch',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 200,
      steps: [genq('A', 'g', 1), genq('B', 'g', 2), settle('A', 'a'), wait(600), settle('B', 'b')],
    },
  ],
  [
    'pre-settled-task-completes-on-dispatch',
    {
      maxConcurrency: 1,
      groupLimits: {},
      delayMs: 0,
      steps: [genq('A', 'g', 1), genq('B', 'g', 2), settle('B', 'early'), settle('A', 'a')],
    },
  ],
];
function generateGroup(seed: number, count: number) {
  const draw = rng(seed);
  return Array.from({ length: count }, () => {
    const groups = ['g0', 'g1', 'g2'].slice(0, 2 + draw(2)),
      groupLimits: Rec = {};
    for (const group of groups) if (draw(2)) groupLimits[group] = 1 + draw(2);
    const scenario = { maxConcurrency: 1 + draw(3), groupLimits, delayMs: 0, steps: [] as Rec[] };
    const n = 4 + draw(5),
      priorities = shuffle(
        draw,
        Array.from({ length: n }, (_, i) => i * 3 + 1),
      );
    let next = 0;
    for (let guard = 0; guard < 64; guard++) {
      const states = groupOracle(scenario),
        runningTasks = new Set<string>();
      states.forEach((state: Rec) => state.started.forEach((t: string) => runningTasks.add(t)));
      for (const step of scenario.steps)
        if (step.kind === 'settle' || step.kind === 'fail') runningTasks.delete(step.task);
      const live = [...runningTasks];
      if (next < n && (!live.length || draw(2))) {
        scenario.steps.push(
          genq(`T${next}`, groups[draw(groups.length)]!, priorities[next]!) as Rec,
        );
        next++;
      } else if (live.length) {
        const task = live[draw(live.length)]!;
        scenario.steps.push((draw(5) === 0 ? fail(task, `f${task}`) : settle(task, task)) as Rec);
      } else break;
    }
    return scenario;
  });
}

// ---- Multi-key two-phase lock (WALockMap) ----
function lockOracle(input: Rec[]) {
  const queues = new Map<string, Rec[]>(),
    locks = new Map<string, Rec>();
  return input.map((step) => {
    const started: string[] = [],
      settled: Value[] = [];
    if (step.kind === 'lock') {
      const lock = { ...step, entries: [] as Rec[] } as Rec;
      locks.set(step.task, lock);
      for (const key of step.keys) {
        const entry = { lock };
        if (!queues.has(key)) queues.set(key, []);
        queues.get(key)!.push(entry);
        lock.entries.push({ key, entry });
      }
    } else if (step.kind === 'settle')
      locks.get(step.task)!.outcome =
        step.outcome === 'resolve'
          ? { status: 'fulfilled', value: step.value }
          : { status: 'rejected', thrown: err(step.message) };
    for (let changed = true; changed;) {
      changed = false;
      for (const lock of locks.values()) {
        if (!lock.started && lock.entries.every((e: Rec) => queues.get(e.key)![0] === e.entry)) {
          lock.started = true;
          started.push(lock.task);
          changed = true;
        }
        if (lock.started && lock.outcome && !lock.done) {
          lock.done = true;
          settled.push({ handle: lock.handle, ...lock.outcome });
          for (const e of lock.entries)
            queues.get(e.key)!.splice(queues.get(e.key)!.indexOf(e.entry), 1);
          changed = true;
        }
      }
    }
    return steps(started.sort(), sortSettled(settled));
  });
}
const sortSettled = (values: Value[]) =>
  values.slice().sort((a, b) => String((a as Rec).handle).localeCompare(String((b as Rec).handle)));
const normalizeLockSteps = (value: unknown) =>
  Array.isArray(value)
    ? value.map((step) =>
        isRecord(step) && Array.isArray(step.started) && Array.isArray(step.settled)
          ? { ...step, started: step.started.slice().sort(), settled: sortSettled(step.settled) }
          : step,
      )
    : value;
const lock = (task: string, keys: string[]): Value => ({
  kind: 'lock',
  handle: task.toLowerCase(),
  task,
  keys,
});
const lockHand: [string, number, Value[]][] = [
  [
    'single-key-mutual-exclusion',
    -1,
    [lock('A', ['k']), lock('B', ['k']), settle('A', 'a'), settle('B', 'b')],
  ],
  ['disjoint-keys-concurrent', -1, [lock('A', ['x']), lock('B', ['y'])]],
  [
    'overlapping-set-waits-for-all-keys',
    -1,
    [
      lock('A', ['x']),
      lock('B', ['y']),
      lock('C', ['x', 'y']),
      settle('A', 'a'),
      settle('B', 'b'),
      settle('C', 'c'),
    ],
  ],
  [
    'opposite-key-order-no-deadlock',
    -1,
    [lock('A', ['x', 'y']), lock('B', ['y', 'x']), settle('A', 'a'), settle('B', 'b')],
  ],
  ['duplicate-key-self-deadlock', -1, [lock('A', ['k', 'k']), lock('B', ['k']), wait(200)]],
  ['empty-key-list-runs-immediately', -1, [lock('A', []), settle('A', 'a')]],
  [
    'failure-releases-keys',
    -1,
    [lock('A', ['k']), lock('B', ['k']), fail('A', 'x'), settle('B', 'b')],
  ],
  [
    'fifo-among-waiters',
    -1,
    [
      lock('A', ['k']),
      lock('B', ['k']),
      lock('C', ['k']),
      settle('A', 1),
      settle('B', 2),
      settle('C', 3),
    ],
  ],
  [
    'two-phase-convoy',
    -1,
    [
      lock('A', ['x']),
      lock('B', ['x', 'y']),
      lock('C', ['y']),
      settle('A', 'a'),
      settle('B', 'b'),
      settle('C', 'c'),
    ],
  ],
];
const lockTimed: [string, number, Value[], Value[]][] = [
  [
    'timeout-breaks-mutual-exclusion',
    150,
    [lock('A', ['k']), lock('B', ['k']), wait(20), wait(600), settle('A', 'a'), settle('B', 'b')],
    [
      steps(['A'], []),
      steps([], []),
      steps([], []),
      steps(['B'], []),
      steps([], [ok('a', 'a')]),
      steps([], [ok('b', 'b')]),
    ],
  ],
  [
    'timeout-rescues-duplicate-key-deadlock',
    150,
    [lock('A', ['k', 'k']), wait(20), wait(600), settle('A', 'a')],
    [steps([], []), steps([], []), steps(['A'], []), steps([], [ok('a', 'a')])],
  ],
];
function generateLock(seed: number, count: number) {
  const draw = rng(seed);
  return Array.from({ length: count }, () => {
    const keys = ['a', 'b', 'c'],
      out: Rec[] = [];
    let next = 0;
    for (let guard = 0; guard < 40; guard++) {
      const states = lockOracle(out),
        live = new Set<string>();
      (states as Rec[]).forEach((s) => s.started.forEach((t: string) => live.add(t)));
      for (const step of out) if (step.kind === 'settle') live.delete(step.task);
      if (next < 6 && (!live.size || draw(2))) {
        const chosen = shuffle(draw, keys).slice(0, 1 + draw(2));
        out.push(lock(`T${next++}`, chosen) as Rec);
      } else if (live.size) {
        const task = [...live][draw(live.size)]!;
        out.push((draw(5) === 0 ? fail(task, `f${task}`) : settle(task, task)) as Rec);
      } else break;
    }
    return out;
  });
}

// ---- Batchers (WABatcher createSimpleBatcher/batch/createBatcher) ----
const accept = (handle: string, value: Value): Value => ({ kind: 'accept', handle, value });
const run = (handle: string, context: Value = absent): Value => ({ kind: 'run', handle, context });
const batchStep = (invocations: Value[], settled: Value[], syncThrows: Value[] = []): Value => ({
  invocations,
  settled: sortSettled(settled),
  syncThrows,
});
const normalizeBatchSteps = (value: unknown) =>
  Array.isArray(value)
    ? value.map((step) =>
        isRecord(step) && Array.isArray(step.settled)
          ? { ...step, settled: sortSettled(step.settled) }
          : step,
      )
    : value;
const mapValue = (entries: [Value, Value][]): Value => ({ kind: 'map', entries });
const batchCases: [string, Rec, Value[]][] = [
  [
    'delay-flushes-accumulated-batch',
    {
      mode: 'simple',
      delayMs: 150,
      maxSize: null,
      behaviors: [],
      steps: [accept('a', 'x'), accept('b', 'y'), wait(600)],
    },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep([{ args: ['x', 'y'] }], [ok('a', 'r:x'), ok('b', 'r:y')]),
    ],
  ],
  [
    'max-size-flushes-on-reaching-accept',
    {
      mode: 'simple',
      delayMs: 5000,
      maxSize: 2,
      behaviors: [],
      steps: [accept('a', 'x'), accept('b', 'y'), accept('c', 'z'), run('r')],
    },
    [
      batchStep([], []),
      batchStep([{ args: ['x', 'y'] }], [ok('a', 'r:x'), ok('b', 'r:y')]),
      batchStep([], []),
      batchStep([{ args: ['z'] }], [ok('c', 'r:z'), ok('r', ['r:z'])]),
    ],
  ],
  [
    'max-size-one-runs-each-accept',
    {
      mode: 'simple',
      delayMs: 5000,
      maxSize: 1,
      behaviors: [],
      steps: [accept('a', 1), accept('b', 2)],
    },
    [batchStep([{ args: [1] }], [ok('a', 'r:1')]), batchStep([{ args: [2] }], [ok('b', 'r:2')])],
  ],
  [
    'run-without-active-batch',
    { mode: 'simple', delayMs: 100, maxSize: null, behaviors: [], steps: [run('r')] },
    [batchStep([], [ok('r', absent)])],
  ],
  [
    'short-result-yields-absent-for-missing-index',
    {
      mode: 'simple',
      delayMs: 100,
      maxSize: null,
      behaviors: [{ kind: 'short', count: 1 }],
      steps: [accept('a', 'x'), accept('b', 'y'), wait(500)],
    },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep([{ args: ['x', 'y'] }], [ok('a', 'r:x'), ok('b', absent)]),
    ],
  ],
  [
    'positional-results-keep-native-zero',
    {
      mode: 'simple',
      delayMs: 100,
      maxSize: null,
      behaviors: [{ kind: 'indexed' }],
      steps: [accept('a', 'x'), accept('b', 'x'), run('r')],
    },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep([{ args: ['x', 'x'] }], [ok('a', 0), ok('b', 1), ok('r', [0, 1])]),
    ],
  ],
  [
    'sync-throw-rejects-whole-batch',
    {
      mode: 'simple',
      delayMs: 5000,
      maxSize: null,
      behaviors: [{ kind: 'throw', message: 'bad' }],
      steps: [accept('a', 'x'), accept('b', 'y'), run('r')],
    },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep(
        [{ args: ['x', 'y'] }],
        [no('a', err('bad')), no('b', err('bad')), no('r', err('bad'))],
      ),
    ],
  ],
  [
    'rejection-rejects-whole-batch',
    {
      mode: 'simple',
      delayMs: 5000,
      maxSize: null,
      behaviors: [{ kind: 'reject', message: 'nope' }],
      steps: [accept('a', 'x'), run('r')],
    },
    [batchStep([], []), batchStep([{ args: ['x'] }], [no('a', err('nope')), no('r', err('nope'))])],
  ],
  [
    'timer-starts-at-batch-creation-not-extended',
    {
      mode: 'simple',
      delayMs: 300,
      maxSize: null,
      behaviors: [],
      steps: [accept('a', 'x'), wait(200), accept('b', 'y'), wait(200), wait(300)],
    },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep([], []),
      batchStep([{ args: ['x', 'y'] }], [ok('a', 'r:x'), ok('b', 'r:y')]),
      batchStep([], []),
    ],
  ],
  [
    'new-batch-after-flush',
    {
      mode: 'simple',
      delayMs: 100,
      maxSize: null,
      behaviors: [],
      steps: [accept('a', 'x'), wait(400), accept('b', 'y'), wait(400)],
    },
    [
      batchStep([], []),
      batchStep([{ args: ['x'] }], [ok('a', 'r:x')]),
      batchStep([], []),
      batchStep([{ args: ['y'] }], [ok('b', 'r:y')]),
    ],
  ],
  [
    'batch-wrapper-accept-only',
    {
      mode: 'batch',
      delayMs: 5000,
      maxSize: 2,
      behaviors: [],
      steps: [accept('a', 'x'), accept('b', 'y')],
    },
    [batchStep([], []), batchStep([{ args: ['x', 'y'] }], [ok('a', 'r:x'), ok('b', 'r:y')])],
  ],
  [
    'keyed-run-resolves-by-key',
    { mode: 'keyed', behaviors: [], steps: [accept('a', 'x'), accept('b', 'y'), run('r', 'ctx')] },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep(
        [{ args: ['x', 'y'], context: 'ctx' }],
        [
          ok('a', 'r:x'),
          ok('b', 'r:y'),
          ok(
            'r',
            mapValue([
              ['x', 'r:x'],
              ['y', 'r:y'],
            ]),
          ),
        ],
      ),
    ],
  ],
  [
    'keyed-run-empty-skips-invocation',
    { mode: 'keyed', behaviors: [], steps: [run('r')] },
    [batchStep([], [ok('r', mapValue([]))])],
  ],
  [
    'keyed-missing-key-rejects-only-that-caller',
    {
      mode: 'keyed',
      behaviors: [{ kind: 'missing', drop: 'y' }],
      steps: [accept('a', 'x'), accept('b', 'y'), run('r')],
    },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep(
        [{ args: ['x', 'y'], context: absent }],
        [
          ok('a', 'r:x'),
          no('b', err('This should not happen because we just added it to the batch')),
          ok('r', mapValue([['x', 'r:x']])),
        ],
      ),
    ],
  ],
  [
    'keyed-sync-throw-escapes-run-and-strands-callers',
    {
      mode: 'keyed',
      behaviors: [{ kind: 'throw', message: 'boom' }],
      steps: [accept('a', 'x'), run('r'), accept('c', 'z'), run('r2'), wait(200)],
    },
    [
      batchStep([], []),
      batchStep([{ args: ['x'], context: absent }], [], [{ handle: 'r', thrown: err('boom') }]),
      batchStep([], []),
      batchStep(
        [{ args: ['z'], context: absent }],
        [ok('c', 'r:z'), ok('r2', mapValue([['z', 'r:z']]))],
      ),
      batchStep([], []),
    ],
  ],
  [
    'keyed-rejection-strands-callers',
    {
      mode: 'keyed',
      behaviors: [{ kind: 'reject', message: 'no' }],
      steps: [accept('a', 'x'), run('r'), wait(200)],
    },
    [
      batchStep([], []),
      batchStep([{ args: ['x'], context: absent }], [no('r', err('no'))]),
      batchStep([], []),
    ],
  ],
  [
    'keyed-duplicate-item-shares-result',
    { mode: 'keyed', behaviors: [], steps: [accept('a', 'x'), accept('b', 'x'), run('r')] },
    [
      batchStep([], []),
      batchStep([], []),
      batchStep(
        [{ args: ['x', 'x'], context: absent }],
        [ok('a', 'r:x'), ok('b', 'r:x'), ok('r', mapValue([['x', 'r:x']]))],
      ),
    ],
  ],
];

// ---- Persisted queue cache, queue forwarding and dangling singleton (scripted backend) ----
const call = (method: string, args: Value[]): Value => ({ method, args });
const pStep = (calls: Value[], settled: Value[], extra: Rec = {}): Value => ({
  calls,
  events: [],
  settled: sortSettled(settled),
  syncThrows: [],
  unhandled: [],
  ...extra,
});
const normalizePersisted = normalizeBatchSteps;
const add = (handle: string, value: Value): Value => ({ kind: 'add', handle, value });
const commit = (handle: string): Value => ({ kind: 'commit', handle });
const backendSettle = (id: string, value: Value): Value => ({
  kind: 'backend-settle',
  id,
  outcome: 'resolve',
  value,
});
const reply = (value: Value): Value => ({ kind: 'value', value });
const replyReject = (message: string): Value => ({ kind: 'reject', message });
const replyDeferred = (id: string): Value => ({ kind: 'deferred', id });
const shiftError = 'ShiftTimer must be given delayMs >= 0';
const cacheCases: [string, Rec, Value[]][] = [
  [
    'commit-writes-accumulated-batch',
    {
      target: 'cache',
      name: 'q',
      config: null,
      script: {},
      steps: [add('a', 1), add('b', 2), commit('c')],
    },
    [
      pStep([], []),
      pStep([], []),
      pStep([call('write', [[1, 2]])], [ok('a', absent), ok('b', absent), ok('c', absent)]),
    ],
  ],
  [
    'cache-size-threshold-flushes',
    {
      target: 'cache',
      name: 'q',
      config: { cacheSize: 2 },
      script: {},
      steps: [add('a', 'x'), add('b', 'y'), add('c', 'z')],
    },
    [
      pStep([], []),
      pStep([call('write', [['x', 'y']])], [ok('a', absent), ok('b', absent)]),
      pStep([], []),
    ],
  ],
  [
    'max-delay-is-reset-by-each-add',
    {
      target: 'cache',
      name: 'q',
      config: { maxDelay: 300 },
      script: {},
      steps: [add('a', 'x'), wait(200), add('b', 'y'), wait(200), wait(300)],
    },
    [
      pStep([], []),
      pStep([], []),
      pStep([], []),
      pStep([], []),
      pStep([call('write', [['x', 'y']])], [ok('a', absent), ok('b', absent)]),
    ],
  ],
  [
    'empty-commit-skips-write',
    { target: 'cache', name: 'q', config: null, script: {}, steps: [commit('c')] },
    [pStep([], [ok('c', absent)])],
  ],
  [
    'write-failure-rejects-batch-and-drops-items',
    {
      target: 'cache',
      name: 'q',
      config: null,
      script: { write: [replyReject('disk')] },
      steps: [add('a', 'x'), add('b', 'y'), commit('c'), commit('d')],
    },
    [
      pStep([], []),
      pStep([], []),
      pStep(
        [call('write', [['x', 'y']])],
        [no('a', err('disk')), no('b', err('disk')), no('c', err('disk'))],
      ),
      pStep([], [ok('d', absent)]),
    ],
  ],
  [
    'size-flush-failure-is-unhandled',
    {
      target: 'cache',
      name: 'q',
      config: { cacheSize: 1 },
      script: { write: [replyReject('full')] },
      steps: [add('a', 'x'), add('b', 'y')],
    },
    [
      pStep([call('write', [['x']])], [no('a', err('full'))], { unhandled: [err('full')] }),
      pStep([call('write', [['y']])], [ok('b', absent)]),
    ],
  ],
  [
    'timer-flush-failure-is-unhandled',
    {
      target: 'cache',
      name: 'q',
      config: { maxDelay: 100 },
      script: { write: [replyReject('late')] },
      steps: [add('a', 'x'), wait(400)],
    },
    [
      pStep([], []),
      pStep([call('write', [['x']])], [no('a', err('late'))], { unhandled: [err('late')] }),
    ],
  ],
  [
    'deferred-write-separates-next-batch',
    {
      target: 'cache',
      name: 'q',
      config: null,
      script: { write: [replyDeferred('w1')] },
      steps: [add('a', 'x'), commit('c'), add('b', 'y'), backendSettle('w1', 'ok'), commit('d')],
    },
    [
      pStep([], []),
      pStep([call('write', [['x']])], []),
      pStep([], []),
      pStep([], [ok('a', absent), ok('c', absent)]),
      pStep([call('write', [['y']])], [ok('b', absent), ok('d', absent)]),
    ],
  ],
  [
    'config-replacement-applies-to-next-add',
    {
      target: 'cache',
      name: 'q',
      config: null,
      script: {},
      steps: [add('a', 'x'), { kind: 'config', config: { cacheSize: 1 } }, add('b', 'y')],
    },
    [
      pStep([], []),
      pStep([], []),
      pStep([call('write', [['x', 'y']])], [ok('a', absent), ok('b', absent)]),
    ],
  ],
  [
    'null-absent-and-omitted-thresholds-disable',
    {
      target: 'cache',
      name: 'q',
      config: { cacheSize: null, maxDelay: absent },
      script: {},
      steps: [
        add('a', 1),
        add('b', 2),
        wait(300),
        { kind: 'config', config: {} },
        add('c', 3),
        wait(300),
      ],
    },
    [pStep([], []), pStep([], []), pStep([], []), pStep([], []), pStep([], []), pStep([], [])],
  ],
  [
    'cache-size-zero-flushes-each-add',
    {
      target: 'cache',
      name: 'q',
      config: { cacheSize: 0 },
      script: {},
      steps: [add('a', 'x'), add('b', 'y')],
    },
    [
      pStep([call('write', [['x']])], [ok('a', absent)]),
      pStep([call('write', [['y']])], [ok('b', absent)]),
    ],
  ],
  [
    'max-delay-zero-flushes-after-turn',
    { target: 'cache', name: 'q', config: { maxDelay: 0 }, script: {}, steps: [add('a', 'x')] },
    [pStep([call('write', [['x']])], [ok('a', absent)])],
  ],
  [
    'negative-max-delay-throws-after-buffering',
    {
      target: 'cache',
      name: 'q',
      config: { maxDelay: -1 },
      script: {},
      steps: [add('a', 'x'), commit('c')],
    },
    [
      pStep([], [], { syncThrows: [{ handle: 'a', thrown: err(shiftError) }] }),
      pStep([call('write', [['x']])], [ok('c', absent)]),
    ],
  ],
];
const queueCall = (handle: string, method: string, arg: Value = absent): Value => ({
  kind: 'call',
  handle,
  method,
  arg,
});
const event = (sub: string, type: string): Value => ({ sub, type });
const queueCases: [string, Rec, Value[]][] = [
  [
    'add-and-commit-publishes-around-write',
    {
      target: 'queue',
      name: 'pq',
      config: null,
      script: { write: [replyDeferred('w')] },
      steps: [
        { kind: 'subscribe', sub: 's1' },
        queueCall('h', 'addAndCommit', ['e1', 'e2']),
        backendSettle('w', 'stored'),
      ],
    },
    [
      pStep([], []),
      pStep([call('write', ['pq', ['e1', 'e2']])], [], { events: [event('s1', 'new_entity')] }),
      pStep([], [ok('h', 'stored')], { events: [event('s1', 'flush')] }),
    ],
  ],
  [
    'read-methods-forward-name-and-argument',
    {
      target: 'queue',
      name: 'pq',
      config: null,
      script: {
        read: [reply([{ id: 1 }])],
        get: [reply('g')],
        keys: [reply(['k'])],
        index: [reply(null)],
        count: [reply(0)],
      },
      steps: [
        queueCall('r', 'read', { limit: 1 }),
        queueCall('g', 'get', 7),
        queueCall('k', 'keys'),
        queueCall('i', 'index', 'by'),
        queueCall('n', 'count'),
      ],
    },
    [
      pStep([call('read', ['pq', { limit: 1 }])], [ok('r', [{ id: 1 }])]),
      pStep([call('get', ['pq', 7])], [ok('g', 'g')]),
      pStep([call('keys', ['pq'])], [ok('k', ['k'])]),
      pStep([call('index', ['pq', 'by'])], [ok('i', null)]),
      pStep([call('count', ['pq'])], [ok('n', 0)]),
    ],
  ],
  [
    'mutating-methods-forward-name-and-argument',
    {
      target: 'queue',
      name: 'pq',
      config: null,
      script: { ack: [reply(true)], delete: [replyReject('locked')], clear: [reply(absent)] },
      steps: [queueCall('a', 'ack', [3, 4]), queueCall('d', 'delete', 5), queueCall('c', 'clear')],
    },
    [
      pStep([call('ack', ['pq', [3, 4]])], [ok('a', true)]),
      pStep([call('delete', ['pq', 5])], [no('d', err('locked'))]),
      pStep([call('clear', ['pq'])], [ok('c', absent)]),
    ],
  ],
  [
    'write-failure-publishes-no-flush',
    {
      target: 'queue',
      name: 'pq',
      config: null,
      script: { write: [replyReject('quota')] },
      steps: [{ kind: 'subscribe', sub: 's1' }, queueCall('h', 'addAndCommit', ['e'])],
    },
    [
      pStep([], []),
      pStep([call('write', ['pq', ['e']])], [no('h', err('quota'))], {
        events: [event('s1', 'new_entity')],
      }),
    ],
  ],
  [
    'unsubscribe-stops-delivery-and-order-is-subscription-order',
    {
      target: 'queue',
      name: 'pq',
      config: null,
      script: {},
      steps: [
        { kind: 'subscribe', sub: 's1' },
        { kind: 'subscribe', sub: 's2' },
        { kind: 'subscribe', sub: 's3' },
        { kind: 'unsubscribe', sub: 's2' },
        queueCall('h', 'addAndCommit', []),
      ],
    },
    [
      pStep([], []),
      pStep([], []),
      pStep([], []),
      pStep([], []),
      pStep([call('write', ['pq', []])], [ok('h', absent)], {
        events: [
          event('s1', 'new_entity'),
          event('s3', 'new_entity'),
          event('s1', 'flush'),
          event('s3', 'flush'),
        ],
      }),
    ],
  ],
  [
    'commit-is-noop-because-queue-never-fills-cache',
    {
      target: 'queue',
      name: 'pq',
      config: { cacheSize: 1 },
      script: {},
      steps: [queueCall('h', 'addAndCommit', ['e']), commit('c')],
    },
    [pStep([call('write', ['pq', ['e']])], [ok('h', absent)]), pStep([], [ok('c', absent)])],
  ],
];
const dangling = (handle: string, method: string, arg: Value = absent): Value => ({
  kind: 'dangling',
  handle,
  method,
  arg,
});
const notInit = err('Dangling queue not initialized');
const danglingCases: [string, Rec[], Value[][]][] = [
  [
    'uninitialized-access-fails-buffering-does-not',
    [
      {
        target: 'dangling',
        script: {},
        steps: [
          dangling('e', 'isEmpty'),
          dangling('r', 'read'),
          dangling('c', 'commit'),
          dangling('x', 'clear'),
          dangling('a', 'add', 'v'),
        ],
      },
    ],
    [
      [
        pStep([], [], { syncThrows: [{ handle: 'e', thrown: notInit }] }),
        pStep([], [], { syncThrows: [{ handle: 'r', thrown: notInit }] }),
        pStep([], [no('c', notInit)]),
        pStep([], [], { syncThrows: [{ handle: 'x', thrown: notInit }] }),
        pStep([], [ok('a', absent)]),
      ],
    ],
  ],
  [
    'second-init-returns-first-instance',
    [{ target: 'dangling', script: {}, steps: [dangling('i1', 'init'), dangling('i2', 'init')] }],
    [[pStep([], [ok('i1', { instance: 0 })]), pStep([], [ok('i2', { instance: 0 })])]],
  ],
  [
    'commit-writes-whole-buffer-then-empty',
    [
      {
        target: 'dangling',
        script: {},
        steps: [
          dangling('i', 'init'),
          dangling('a', 'add', 'a'),
          dangling('b', 'add', 'b'),
          dangling('c', 'commit'),
          dangling('d', 'commit'),
        ],
      },
    ],
    [
      [
        pStep([], [ok('i', { instance: 0 })]),
        pStep([], [ok('a', absent)]),
        pStep([], [ok('b', absent)]),
        pStep([call('write', ['danglingQueue', ['a', 'b']])], [ok('c', absent)]),
        pStep([call('write', ['danglingQueue', []])], [ok('d', absent)]),
      ],
    ],
  ],
  [
    'failed-commit-loses-buffer',
    [
      {
        target: 'dangling',
        script: { write: [replyReject('io')] },
        steps: [
          dangling('i', 'init'),
          dangling('a', 'add', 'a'),
          dangling('c', 'commit'),
          dangling('d', 'commit'),
        ],
      },
    ],
    [
      [
        pStep([], [ok('i', { instance: 0 })]),
        pStep([], [ok('a', absent)]),
        pStep([call('write', ['danglingQueue', ['a']])], [no('c', err('io'))]),
        pStep([call('write', ['danglingQueue', []])], [ok('d', absent)]),
      ],
    ],
  ],
  [
    'is-empty-reads-one-row',
    [
      {
        target: 'dangling',
        script: { read: [reply([]), reply([{ id: 'x' }])] },
        steps: [dangling('i', 'init'), dangling('e1', 'isEmpty'), dangling('e2', 'isEmpty')],
      },
    ],
    [
      [
        pStep([], [ok('i', { instance: 0 })]),
        pStep([call('read', ['danglingQueue', { limit: 1 }])], [ok('e1', true)]),
        pStep([call('read', ['danglingQueue', { limit: 1 }])], [ok('e2', false)]),
      ],
    ],
  ],
  [
    'restart-loses-uncommitted-buffer',
    [
      {
        target: 'dangling',
        script: {},
        steps: [dangling('i', 'init'), dangling('a', 'add', 'pending')],
      },
      { target: 'dangling', script: {}, steps: [dangling('i', 'init'), dangling('c', 'commit')] },
    ],
    [
      [pStep([], [ok('i', { instance: 0 })]), pStep([], [ok('a', absent)])],
      [
        pStep([], [ok('i', { instance: 0 })]),
        pStep([call('write', ['danglingQueue', []])], [ok('c', absent)]),
      ],
    ],
  ],
  [
    'add-before-init-is-buffered',
    [
      {
        target: 'dangling',
        script: {},
        steps: [dangling('a', 'add', 'early'), dangling('i', 'init'), dangling('c', 'commit')],
      },
    ],
    [
      [
        pStep([], [ok('a', absent)]),
        pStep([], [ok('i', { instance: 0 })]),
        pStep([call('write', ['danglingQueue', ['early']])], [ok('c', absent)]),
      ],
    ],
  ],
  [
    'read-and-clear-forward',
    [
      {
        target: 'dangling',
        script: { read: [reply(['r'])] },
        steps: [dangling('i', 'init'), dangling('r', 'read'), dangling('x', 'clear')],
      },
    ],
    [
      [
        pStep([], [ok('i', { instance: 0 })]),
        pStep([call('read', ['danglingQueue', absent])], [ok('r', ['r'])]),
        pStep([call('clear', ['danglingQueue'])], [ok('x', absent)]),
      ],
    ],
  ],
];

// ---- ShiftTimer (WAShiftTimer) ----
const timerCall = (method: string, ...args: Value[]): Value => ({ kind: 'call', method, args });
const tStep = (fired: Value[], scheduled: boolean, returned: Value = absent): Value => ({
  fired,
  returned,
  scheduled,
});
const thrownResult = (message: string): Value => ({ thrown: err(message) });
const timerCases: [string, Value[], Value[]][] = [
  [
    'on-or-after-fires-once',
    [timerCall('onOrAfter', 150, 'a'), wait(50), wait(450)],
    [tStep([], true), tStep([], true), tStep(['a'], false)],
  ],
  [
    'on-or-before-earlier-wins',
    [
      timerCall('onOrBefore', 600, 'late'),
      timerCall('onOrBefore', 150, 'early'),
      wait(450),
      wait(500),
    ],
    [tStep([], true), tStep([], true), tStep(['early'], false), tStep([], false)],
  ],
  [
    'on-or-before-later-ignored',
    [timerCall('onOrBefore', 150, 'a'), timerCall('onOrBefore', 600, 'b'), wait(450), wait(500)],
    [tStep([], true), tStep([], true), tStep(['a'], false), tStep([], false)],
  ],
  [
    'on-or-after-later-wins',
    [timerCall('onOrAfter', 150, 'a'), timerCall('onOrAfter', 600, 'b'), wait(300), wait(600)],
    [tStep([], true), tStep([], true), tStep([], true), tStep(['b'], false)],
  ],
  [
    'on-or-after-earlier-ignored',
    [timerCall('onOrAfter', 600, 'a'), timerCall('onOrAfter', 150, 'b'), wait(300), wait(600)],
    [tStep([], true), tStep([], true), tStep([], true), tStep(['a'], false)],
  ],
  [
    'before-bound-ignores-later-after',
    [timerCall('onOrBefore', 150, 'a'), timerCall('onOrAfter', 600, 'b'), wait(450), wait(500)],
    [tStep([], true), tStep([], true), tStep(['a'], false), tStep([], false)],
  ],
  [
    'after-bound-ignores-earlier-before',
    [timerCall('onOrAfter', 600, 'a'), timerCall('onOrBefore', 150, 'b'), wait(300), wait(600)],
    [tStep([], true), tStep([], true), tStep([], true), tStep(['a'], false)],
  ],
  [
    'debounce-extends-to-latest-call',
    [
      timerCall('debounce', 300, 'a'),
      wait(150),
      timerCall('debounce', 300, 'b'),
      wait(150),
      wait(400),
    ],
    [tStep([], true), tStep([], true), tStep([], true), tStep([], true), tStep(['b'], false)],
  ],
  [
    'debounce-and-cap-stops-at-cap-and-keeps-payload',
    [
      timerCall('debounceAndCap', 400, 1000, 'a'),
      wait(300),
      timerCall('debounceAndCap', 400, 1000, 'b'),
      wait(300),
      timerCall('debounceAndCap', 400, 1000, 'c'),
      wait(300),
      timerCall('debounceAndCap', 400, 1000, 'd'),
      wait(500),
    ],
    [
      tStep([], true),
      tStep([], true),
      tStep([], true),
      tStep([], true),
      tStep([], true),
      tStep([], true),
      tStep([], true),
      tStep(['c'], false),
    ],
  ],
  [
    'force-run-now-is-synchronous-and-cancels',
    [timerCall('onOrAfter', 500, 'a'), timerCall('forceRunNow', 'now'), wait(800)],
    [tStep([], true), tStep(['now'], false), tStep([], false)],
  ],
  [
    'force-run-if-scheduled',
    [
      timerCall('forceRunNowIfScheduled'),
      timerCall('onOrAfter', 500, 'a'),
      timerCall('forceRunNowIfScheduled'),
      wait(800),
    ],
    [tStep([], false), tStep([], true), tStep(['a'], false), tStep([], false)],
  ],
  [
    'cancel-prevents-fire',
    [timerCall('onOrAfter', 150, 'a'), timerCall('cancel'), wait(450)],
    [tStep([], true), tStep([], false), tStep([], false)],
  ],
  [
    'negative-and-nan-delays-throw',
    [
      timerCall('onOrAfter', -1, 'a'),
      timerCall('onOrBefore', -5, 'b'),
      timerCall('debounce', { $type: 'float64', value: 'nan' }, 'c'),
      timerCall('debounceAndCap', 10, -1, 'd'),
    ],
    [
      tStep([], false, thrownResult(shiftError)),
      tStep([], false, thrownResult(shiftError)),
      tStep([], false, thrownResult(shiftError)),
      tStep([], false, thrownResult(shiftError)),
    ],
  ],
  [
    'coalesced-reschedule-keeps-timer-updates-payload',
    [timerCall('onOrAfter', 300, 'a'), timerCall('onOrAfter', 305, 'b'), wait(700)],
    [tStep([], true), tStep([], true), tStep(['b'], false)],
  ],
  [
    'is-scheduled-transitions',
    [
      timerCall('isScheduled'),
      timerCall('onOrAfter', 150, 'a'),
      timerCall('isScheduled'),
      wait(450),
      timerCall('isScheduled'),
    ],
    [
      tStep([], false, false),
      tStep([], true),
      tStep([], true, true),
      tStep(['a'], false),
      tStep([], false, false),
    ],
  ],
  [
    'absent-payload-preserved',
    [timerCall('onOrAfter', 100), wait(400)],
    [tStep([], true), tStep([absent], false)],
  ],
];

// ---- runInBatches (WAWebRunInBatches) ----
const span = (first: number, last: number): Value => ({ first, last, length: last - first + 1 });
const batchesCases: [string, Rec, Value][] = [
  [
    'default-size-count-zero',
    { count: 0, options: null },
    { batches: [], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'default-size-count-one',
    { count: 1, options: null },
    { batches: [span(0, 0)], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'default-size-exact-thousand',
    { count: 1000, options: {} },
    { batches: [span(0, 999)], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'default-size-thousand-and-one',
    { count: 1001, options: {} },
    { batches: [span(0, 999), span(1000, 1000)], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'default-size-twenty-five-hundred',
    { count: 2500, options: null },
    {
      batches: [span(0, 999), span(1000, 1999), span(2000, 2499)],
      outcome: { status: 'fulfilled', value: absent },
    },
  ],
  [
    'custom-size-remainder',
    { count: 10, options: { batchSize: 3 } },
    {
      batches: [span(0, 2), span(3, 5), span(6, 8), span(9, 9)],
      outcome: { status: 'fulfilled', value: absent },
    },
  ],
  [
    'size-larger-than-count',
    { count: 3, options: { batchSize: 10 } },
    { batches: [span(0, 2)], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'abort-checked-before-next-batch',
    { count: 10, options: { batchSize: 4 }, abortAfterBatch: 0 },
    { batches: [span(0, 3)], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'abort-during-last-batch',
    { count: 8, options: { batchSize: 4 }, abortAfterBatch: 1 },
    { batches: [span(0, 3), span(4, 7)], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'pre-aborted-runs-nothing',
    { count: 5, options: { batchSize: 2 }, abortBefore: true },
    { batches: [], outcome: { status: 'fulfilled', value: absent } },
  ],
  [
    'callback-rejection-stops-and-propagates',
    { count: 12, options: { batchSize: 4 }, throwAtBatch: 1 },
    { batches: [span(0, 3), span(4, 7)], outcome: { status: 'rejected', thrown: err('batch-1') } },
  ],
  [
    'delay-between-batches-completes',
    { count: 6, options: { batchSize: 2, delayMs: 60 } },
    {
      batches: [span(0, 1), span(2, 3), span(4, 5)],
      outcome: { status: 'fulfilled', value: absent },
    },
  ],
];

export function workersStorageQueuesSuite(api: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const add = (name: string, run: (context: Context) => Promise<void>) =>
    tests.push(api.contractTest(`${workersStorageScope.id}/${name}@1`, run));
  const serialRun = (operation: string, sequences: Value[][]) => async (context: Context) => {
    const results = await observe(
      context,
      operation,
      sequences.map((s) => ({ steps: s })),
    );
    sequences.forEach((sequence, i) =>
      context.assert.equal((results[i] as Rec)?.steps ?? null, serialOracle(sequence as Rec[])),
    );
  };
  for (const [name, sequence] of serialHand) {
    add(`serial/${name}`, serialRun(workersStorageOperations.serial, [sequence]));
    add(
      `keyed-serial/single-key-${name}`,
      serialRun(workersStorageOperations.keyed, [
        sequence.map((s) => ((s as Rec).kind === 'enqueue' ? { ...(s as Rec), key: 'k' } : s)),
      ]),
    );
  }
  for (const [name, sequence] of keyedHand)
    add(`keyed-serial/${name}`, serialRun(workersStorageOperations.keyed, [sequence]));
  for (let shard = 0; shard < 4; shard++) {
    add(
      `serial/generated-shard-${shard}`,
      serialRun(
        workersStorageOperations.serial,
        generateSerial(workersStorageSeeds[0] + shard, 10, []),
      ),
    );
    add(
      `keyed-serial/generated-shard-${shard}`,
      serialRun(
        workersStorageOperations.keyed,
        generateSerial(workersStorageSeeds[1] + shard, 10, ['x', 'y', 'z']),
      ),
    );
  }
  for (const [name, scenario, expected] of timeoutCases)
    add(`release-timeout/${name}`, async (context) => {
      const [result] = await observe(context, workersStorageOperations.timeout, [
        { probeKeys: [], ...scenario } as Value,
      ]);
      context.assert.equal((result as Rec)?.steps ?? null, expected);
    });
  const inOrderRun = (sequences: Value[][]) => async (context: Context) => {
    const results = await observe(
      context,
      workersStorageOperations.inOrder,
      sequences.map((s) => ({ steps: s })),
    );
    sequences.forEach((sequence, i) =>
      context.assert.equal((results[i] as Rec)?.steps ?? null, inOrderOracle(sequence as Rec[])),
    );
  };
  for (const [name, sequence] of inOrderHand) add(`in-order/${name}`, inOrderRun([sequence]));
  for (let shard = 0; shard < 3; shard++)
    add(
      `in-order/generated-shard-${shard}`,
      inOrderRun(generateInOrder(workersStorageSeeds[2] + shard, 8)),
    );
  const heapRun = (scenarios: Rec[]) => async (context: Context) => {
    const results = await observe(context, workersStorageOperations.heap, scenarios as Value[]);
    scenarios.forEach((scenario, i) => {
      const actual = (results[i] as Rec)?.values ?? null;
      context.assert.equal(actual, heapExpected(scenario, actual));
    });
  };
  for (const [name, scenario] of heapHand) add(`priority-heap/${name}`, heapRun([scenario]));
  for (let shard = 0; shard < 6; shard++)
    add(
      `priority-heap/generated-shard-${shard}`,
      heapRun(generateHeap(workersStorageSeeds[3] + shard, 12, shard < 4 ? 4096 : 5)),
    );
  const groupRun = (scenarios: Rec[]) => async (context: Context) => {
    const results = await observe(context, workersStorageOperations.group, scenarios as Value[]);
    scenarios.forEach((scenario, i) =>
      context.assert.equal((results[i] as Rec)?.steps ?? null, groupOracle(scenario)),
    );
  };
  for (const [name, scenario] of groupHand) add(`group-concurrency/${name}`, groupRun([scenario]));
  for (let shard = 0; shard < 3; shard++)
    add(
      `group-concurrency/generated-shard-${shard}`,
      groupRun(generateGroup(workersStorageSeeds[4] + shard, 8)),
    );
  const lockRun =
    (timeoutMs: number, sequences: Value[][], expected?: Value[]) => async (context: Context) => {
      const results = await observe(
        context,
        workersStorageOperations.lock,
        sequences.map((s) => ({ timeoutMs, steps: s })),
      );
      sequences.forEach((sequence, i) =>
        context.assert.equal(
          normalizeLockSteps((results[i] as Rec)?.steps ?? null),
          expected ?? lockOracle(sequence as Rec[]),
        ),
      );
    };
  for (const [name, timeoutMs, sequence] of lockHand)
    add(`multi-key-lock/${name}`, lockRun(timeoutMs, [sequence]));
  for (const [name, timeoutMs, sequence, expected] of lockTimed)
    add(`multi-key-lock/${name}`, lockRun(timeoutMs, [sequence], expected));
  for (let shard = 0; shard < 2; shard++)
    add(
      `multi-key-lock/generated-shard-${shard}`,
      lockRun(-1, generateLock(workersStorageSeeds[5] + shard, 8)),
    );
  for (const [name, scenario, expected] of batchCases)
    add(`batcher/${name}`, async (context) => {
      const [result] = await observe(context, workersStorageOperations.batch, [scenario as Value]);
      context.assert.equal(normalizeBatchSteps((result as Rec)?.steps ?? null), expected);
    });
  for (const [name, scenario, expected] of [...cacheCases, ...queueCases])
    add(`persisted-${scenario.target}/${name}`, async (context) => {
      const [result] = await observe(context, workersStorageOperations.persisted, [
        scenario as Value,
      ]);
      context.assert.equal(normalizePersisted((result as Rec)?.steps ?? null), expected);
    });
  for (const [name, invocations, expected] of danglingCases)
    add(`persisted-dangling/${name}`, async (context) => {
      for (const [i, scenario] of invocations.entries()) {
        const [result] = await observe(context, workersStorageOperations.persisted, [
          scenario as Value,
        ]);
        context.assert.equal(normalizePersisted((result as Rec)?.steps ?? null), expected[i]!);
      }
    });
  for (const [name, sequence, expected] of timerCases)
    add(`shift-timer/${name}`, async (context) => {
      const [result] = await observe(context, workersStorageOperations.timer, [
        { steps: sequence },
      ]);
      context.assert.equal((result as Rec)?.steps ?? null, expected);
    });
  for (const [name, scenario, expected] of batchesCases)
    add(`run-in-batches/${name}`, async (context) => {
      const [result] = await observe(context, workersStorageOperations.batches, [
        scenario as Value,
      ]);
      context.assert.equal(result ?? null, expected);
    });
  return { id: workersStorageScope.id, version: workersStorageScope.version, tests };
}
