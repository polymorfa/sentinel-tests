import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  callingSuites,
  stateColumns,
  videoColumns,
  operations,
  type Value,
  type Context,
} from '../contracts/expansion-20261115/calling/contract.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import type { Binding } from '../support/conformance/protocol.ts';
const suites = callingSuites({ contractTest });
const sourcePath = new URL('../contracts/expansion-20261115/calling/contract.ts', import.meta.url);
// Authored independent controls: bit masks encode table membership; JSON uses the host standard parser.
// These controls exercise assertions and protocol plumbing, never original/library implementation coverage.
function fixtureValue(operation: string, input: Value): Value {
  const d = input as Record<string, Value>;
  const rec = (v: Value) => v as Record<string, Value>;
  const absent = (v: Value) =>
    v && typeof v === 'object' && !Array.isArray(v) && v.$type === 'absent';
  if (operation === operations.state)
    return (d.rows as Value[]).map((v) => {
      const r = rec(v),
        s = r.state,
        role = r.role;
      const has = (mask: number) =>
        typeof s === 'number' &&
        Number.isInteger(s) &&
        s >= 0 &&
        s < 16 &&
        Boolean(mask & (1 << s));
      const outgoing = has(6),
        incoming = has(264),
        screen = has(32768);
      return [
        outgoing,
        incoming,
        screen,
        incoming || (screen && role === false),
        outgoing || (screen && role === true),
        has(16),
        has(64),
        has(2112),
        has(8321),
        has(270),
      ];
    });
  if (operation === operations.video)
    return (d.states as Value[]).map((s) => {
      const has = (members: number[]) => members.some((v) => Object.is(s, v));
      return [
        s === null || absent(s) || has([0, 5, 6, 7, 8, 9, 20]),
        has([0, 6, 10]),
        has([2]),
        has([0, 2, 6, 10]),
        has([1, 2, 4]),
        has([1]),
      ];
    });
  if (operation === operations.initialVideo)
    return (d.rows as Value[]).map((v) => {
      const r = rec(v);
      return r.video ? (r.stopped ? 6 : 1) : 0;
    });
  if (operation === operations.url)
    return (d.rows as Value[]).map((v) => {
      const r = rec(v);
      return absent(r.token!) || r.token === null || r.token === ''
        ? null
        : ['https:', '', 'call.whatsapp.com', r.video ? 'video' : 'voice', r.token].join('/');
    });
  if (operation === operations.json)
    return (d.texts as string[]).map((text) => {
      try {
        return JSON.parse(text) as Value;
      } catch {
        return null;
      }
    });
  throw Error('control does not implement a native library or offer parser');
}
const fixture: Binding = {
  target: {
    id: 'authored:calling-control',
    kind: 'authored-fixture',
    pin: 'calling-control-v1',
    bindingSha256: '1'.repeat(64),
    operations: Object.values(operations).filter(
      (o) =>
        ![operations.offer, operations.build, operations.latency].includes(
          o as typeof operations.offer,
        ),
    ),
    limitations: ['Authored controls only. No WA or library execution.'],
  },
  invoke: async (op, input) => ({
    value: fixtureValue(op, input),
    evidence: { kind: 'authored-control' },
  }),
};
test('calling source and ordered IDs bind the nested immutable manifests', async () => {
  const source = await readFile(sourcePath),
    hash = createHash('sha256').update(source).digest('hex');
  for (const suite of suites) {
    const m = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/calling/${suite.id}.json`, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(m.schemaVersion, 1);
    assert.equal(m.id, suite.id);
    assert.equal(m.contractSha256, hash);
    assert.deepEqual(
      m.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.equal(new Set(m.testIds).size, m.testIds.length);
    assert.equal(m.qualification, 'source-characterization-only');
  }
});
test('independent authored controls pass state and JSON contracts through the existing Subject runner', async () => {
  const source = await readFile(sourcePath);
  for (const suite of suites.slice(0, 2)) {
    const receipt = await runContractSuite(suite, source, async () => fixture);
    assert.equal(
      receipt.summary.pass,
      suite.tests.length,
      JSON.stringify(receipt.cells.filter((c) => c.status !== 'pass')),
    );
    assert.equal(receipt.summary['execution-error'], 0);
  }
});
test('every calling assertion rejects wrong observations and preserves infrastructure failures', async () => {
  for (const suite of suites)
    for (const row of suite.tests) {
      const context: Context = {
        subject: { invoke: async () => ({ wrong: true }) },
        assert: { equal: (a, e) => assert.deepEqual(a, e), bytesEqual: () => assert.fail() },
      };
      await assert.rejects(row.run(context), { name: 'AssertionError' });
      const error = Error('calling provider not admitted');
      await assert.rejects(
        row.run({
          ...context,
          subject: {
            invoke: async () => {
              throw error;
            },
          },
        }),
        (e) => e === error,
      );
    }
});
test('targeted mutations cannot erase screening role strictness, zero, null, or malformed-input recovery', async () => {
  const mutations: [string, (v: Value) => Value][] = [
    [
      'calling.state/truth-table-15@1',
      (v) => (v as Value[][]).map((row) => row.map((x, i) => (i === 3 || i === 4 ? true : x))),
    ],
    [
      'calling.video/truth-table-10@1',
      (v) => (v as Value[][]).map((row) => row.map((x, i) => (i === 0 ? true : x))),
    ],
    ['calling.link/url-0-false@1', () => ['https://call.whatsapp.com/voice/undefined']],
    ['calling.bridge/json-value-1@1', () => [null]],
    ['calling.bridge/json-value-3@1', () => [null]],
    ['calling.bridge/reject-then-recover@1', () => [null, null, null, null, null]],
  ];
  for (const [id, mutate] of mutations) {
    const row = suites.flatMap((s) => s.tests).find((t) => t.id === id)!;
    assert.ok(row, id);
    await assert.rejects(
      row.run({
        subject: { invoke: async (op, input) => mutate(fixtureValue(op, input)) },
        assert: { equal: (a, e) => assert.deepEqual(a, e), bytesEqual: () => assert.fail() },
      }),
      { name: 'AssertionError' },
    );
  }
  assert.equal(stateColumns.length, 10);
  assert.equal(videoColumns.length, 6);
});
