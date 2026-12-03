import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import metadata from '../metadata/expansion-20261115/workers-storage/queues.json';
import inputDigests from '../fixtures/expansion-20261115/workers-storage/input-digests.json';
import {
  workersStorageQueuesSuite,
  workersStorageOperations,
  workersStorageScope,
} from '../contracts/expansion-20261115/workers-storage/queues.contract.ts';
import {
  classify,
  project,
  revive,
  runWorkersStorageOperation,
  WorkersStoragePortUnavailable,
  type WorkersStoragePorts,
} from '../contracts/expansion-20261115/workers-storage/driver.ts';
import {
  createReferencePorts,
  referenceMutations,
  type ReferenceMutation,
} from '../contracts/expansion-20261115/workers-storage/reference-ports.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import { BindingUnavailable, type Binding } from '../support/conformance/protocol.ts';
import type { Value } from '../support/conformance/values.ts';

const sha = (value: string | Uint8Array) => createHash('sha256').update(value).digest('hex');
const suite = workersStorageQueuesSuite({ contractTest });
const contractUrl = new URL('../' + metadata.contractFile, import.meta.url);
// The reference reports source-unhandled flush rejections through an explicit sink;
// sandbox workers capture genuine process unhandledRejection events instead.
const unhandled: unknown[] = [];
const sink = (reason: unknown) => void unhandled.push(reason);
const env = { takeUnhandled: () => unhandled.splice(0) };

/** Authored-fixture control binding. Its passes are satisfiability evidence only. */
function referenceBinding(ports: () => WorkersStoragePorts, id = 'authored-reference'): Binding {
  return {
    target: {
      id,
      kind: 'authored-fixture',
      pin: 'workers-storage-reference-v1',
      bindingSha256: sha(id),
      operations: Object.values(workersStorageOperations),
      limitations: ['Authored clean-room control ports; not WhatsApp or library evidence.'],
    },
    async invoke(operation, input) {
      try {
        return {
          value: await runWorkersStorageOperation(ports(), operation, input, env),
          evidence: { id },
        };
      } catch (error) {
        if (error instanceof WorkersStoragePortUnavailable)
          throw new BindingUnavailable(
            'port-' + error.port.replace(/[^a-z0-9.-]/g, '-').toLowerCase(),
          );
        throw error;
      }
    },
  };
}
async function runSelected(ports: () => WorkersStoragePorts, prefixes: string[] | null) {
  const selected = {
    ...suite,
    tests: suite.tests.filter(
      (t) => prefixes === null || prefixes.some((p) => t.id.startsWith(`${suite.id}/${p}`)),
    ),
  };
  return runContractSuite(selected, await readFile(contractUrl), async () =>
    referenceBinding(ports),
  );
}
async function captureInputs() {
  const captured: { testId: string; operation: string; input: unknown }[] = [];
  for (const t of suite.tests) {
    const stop = new Error('captured');
    await t
      .run({
        subject: {
          invoke: async (operation, input) => {
            captured.push({ testId: t.id, operation, input });
            throw stop;
          },
        },
        assert: { equal: () => assert.fail('no assertion precedes the first invocation') },
      })
      .catch((error) => assert.equal(error, stop));
  }
  return captured;
}

test('metadata pins exact contract bytes, suite identity and ordered test IDs', async () => {
  assert.equal(metadata.schemaVersion, 1);
  assert.equal(metadata.id, workersStorageScope.id);
  assert.equal(metadata.version, workersStorageScope.version);
  assert.equal(metadata.file, 'tests/expansion-20261115-workers-storage.test.ts');
  assert.match(metadata.file, /^tests\/[a-z0-9-]+\.test\.ts$/);
  assert.equal(metadata.contractSha256, sha(await readFile(contractUrl)));
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(new Set(metadata.testIds).size, metadata.testIds.length);
  assert.ok(suite.tests.length <= 256);
  assert.deepEqual(metadata.operations, Object.values(workersStorageOperations));
  assert.ok(Buffer.byteLength(JSON.stringify(metadata)) < 128 * 1024);
});

test('adapters receive scenario inputs only; generated inputs are deterministic and pinned', async () => {
  const first = await captureInputs(),
    second = await captureInputs();
  assert.equal(first.length, suite.tests.length);
  assert.deepEqual(first, second);
  for (const item of first) {
    assert.ok(Object.values(workersStorageOperations).includes(item.operation as never));
    assert.deepEqual(Object.keys(item.input as object), ['scenarios']);
    const json = JSON.stringify(item.input);
    for (const resultKey of [
      '"settled"',
      '"started"',
      '"fired"',
      '"values"',
      '"batches"',
      '"running"',
      '"pending"',
      '"invocations"',
      '"syncThrows"',
    ])
      assert.equal(json.includes(resultKey + ':'), false, `${item.testId} leaks ${resultKey}`);
  }
  const digests = Object.fromEntries(
    first.map((item) => [item.testId, sha(JSON.stringify(item.input))]),
  );
  assert.deepEqual(digests, inputDigests.firstInvocation);
});

test(
  'authored reference control passes every cell through the shared runner',
  { timeout: 240000 },
  async () => {
    const result = await runSelected(() => createReferencePorts('none', sink), null);
    const failures = result.cells
      .filter((c) => c.status !== 'pass')
      .map((c) => `${c.status} ${c.testId}: ${c.reason}`);
    assert.deepEqual(failures, []);
    assert.equal(result.summary.pass, suite.tests.length);
    assert.ok(
      result.cells.every((c) => c.target?.kind === 'authored-fixture' && c.assertions.length >= 2),
    );
  },
);

const mutationFamilies: Record<Exclude<ReferenceMutation, 'none'>, string[]> = {
  'serial-concurrent': ['serial/'],
  'keyed-ignores-key': [
    'keyed-serial/independent',
    'keyed-serial/distinct',
    'keyed-serial/generated',
  ],
  'timeout-from-start': ['release-timeout/enqueue-time', 'release-timeout/early-settle'],
  'in-order-settles-on-completion': ['in-order/settles', 'in-order/post-cancel'],
  'cancel-ignores-reason': ['in-order/cancel-'],
  'heap-max-first': ['priority-heap/'],
  'group-ignores-limits': ['group-concurrency/group-limit', 'group-concurrency/zero-group'],
  'group-global-priority': ['group-concurrency/group-insertion'],
  'lock-no-exclusion': ['multi-key-lock/single-key', 'multi-key-lock/fifo'],
  'batcher-timer-resets': ['batcher/timer-starts'],
  'keyed-batcher-rejects-callers': ['batcher/keyed-rejection'],
  'cache-retains-failed-batch': ['persisted-cache/write-failure'],
  'dangling-keeps-buffer-on-failure': ['persisted-dangling/failed-commit'],
  'shift-timer-later-before-wins': ['shift-timer/on-or-before'],
  'run-in-batches-skips-abort': ['run-in-batches/abort', 'run-in-batches/pre-aborted'],
};
test(
  'every authored mutation is detected by an assertion failure in its family',
  { timeout: 240000 },
  async () => {
    assert.deepEqual(
      Object.keys(mutationFamilies).sort(),
      referenceMutations.filter((m) => m !== 'none').sort(),
    );
    for (const [mutation, prefixes] of Object.entries(mutationFamilies)) {
      const result = await runSelected(
        () => createReferencePorts(mutation as ReferenceMutation, sink),
        prefixes,
      );
      assert.ok(result.cells.length > 0, mutation);
      const failed = result.cells.filter((c) => c.status === 'assertion-failed');
      assert.ok(failed.length > 0, `${mutation} survived ${result.cells.length} cells`);
      assert.ok(
        result.cells.every((c) => c.status === 'pass' || c.status === 'assertion-failed'),
        mutation,
      );
    }
  },
);

test('missing ports are visible binding gaps, never passes', async () => {
  const { heap: _heap, ...withoutHeap } = createReferencePorts('none', sink);
  const result = await runSelected(() => withoutHeap, ['priority-heap/ascending']);
  assert.equal(result.cells.length, 1);
  assert.equal(result.cells[0]!.status, 'binding-unavailable');
});

test('driver keeps absent, null, zero, empty, NaN, -0 and Map observations distinct', () => {
  const values: unknown[] = [
    undefined,
    null,
    0,
    '',
    false,
    NaN,
    -0,
    Infinity,
    new Map([['k', undefined]]),
  ];
  assert.deepEqual(
    values.map((v) => project(v)),
    [
      { $type: 'absent' },
      null,
      0,
      '',
      false,
      { $type: 'float64', value: 'nan' },
      { $type: 'float64', value: '-0' },
      { $type: 'float64', value: 'infinity' },
      { kind: 'map', entries: [['k', { $type: 'absent' }]] },
    ],
  );
  const revived = revive({
    a: { $type: 'absent' },
    b: null,
    c: { $type: 'float64', value: 'nan' },
  }) as Record<string, unknown>;
  assert.deepEqual(Object.keys(revived), ['a', 'b', 'c']);
  assert.equal(revived.a, undefined);
  assert.equal(revived.b, null);
  assert.ok(Number.isNaN(revived.c));
  assert.deepEqual(
    [classify(undefined), classify(null), classify(0), classify(''), classify(new TypeError('m'))],
    [
      { type: 'undefined' },
      { type: 'null' },
      { type: 'number', value: 0 },
      { type: 'string', value: '' },
      { type: 'error', name: 'TypeError', message: 'm' },
    ],
  );
});

test('driver rejects malformed envelopes before touching an implementation', async () => {
  let touched = 0;
  const ports = new Proxy({} as WorkersStoragePorts, {
    get: () => {
      touched++;
      return undefined;
    },
  });
  for (const input of [
    null,
    {},
    { scenarios: [] },
    { scenarios: [{}], extra: 1 },
    { scenarios: Array.from({ length: 33 }, () => ({ steps: [] })) },
  ])
    await assert.rejects(
      runWorkersStorageOperation(ports, workersStorageOperations.serial, input),
      /workers-storage-input/,
    );
  assert.equal(touched, 0);
  await assert.rejects(
    runWorkersStorageOperation(
      createReferencePorts('none', sink),
      workersStorageOperations.persisted,
      {
        scenarios: [
          { target: 'dangling', script: {}, steps: [] },
          { target: 'dangling', script: {}, steps: [] },
        ],
      },
    ),
    /dangling-singleton/,
  );
  const noTargetPorts = createReferencePorts('none', sink);
  await assert.rejects(
    runWorkersStorageOperation(noTargetPorts, workersStorageOperations.serial, {
      scenarios: [{ steps: [{ kind: 'unknown' }] }],
    }),
    /workers-storage-input:serial-step/,
  );
  const observed = (await runWorkersStorageOperation(noTargetPorts, workersStorageOperations.heap, {
    scenarios: [{ initial: null, ops: [{ kind: 'size' }] }],
  })) as { results: Value[] };
  assert.deepEqual(observed.results, [{ values: [0] }]);
});
