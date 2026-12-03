import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalWirePackedSuite,
  criticalWirePackedScope,
  criticalWirePackedCases,
} from '../contracts/critical-wire-breadth-packed.contract.ts';
const api: Parameters<typeof criticalWirePackedSuite>[0] = {
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
};
test('metadata binds exact assertions, finite products and per-row characterization scope', async () => {
  const suite = criticalWirePackedSuite(api),
    rows = criticalWirePackedCases();
  const source = await readFile(
    new URL('../contracts/critical-wire-breadth-packed.contract.ts', import.meta.url),
  );
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-wire-breadth-packed.json', import.meta.url),
      'utf8',
    ),
  );
  const expected = {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'Finite packed-string selector and bounded framing contracts',
    file: 'tests/critical-wire-breadth-packed.test.ts',
    contractFile: 'contracts/critical-wire-breadth-packed.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: criticalWirePackedScope.operations,
    testIds: suite.tests.map((row) => row.id),
    inputDomains: criticalWirePackedScope.domain,
    oracle: criticalWirePackedScope.oracle,
    caseScopes: rows.map((row, i) => ({
      testId: suite.tests[i]!.id,
      scope: row.scope,
      family: row.family,
    })),
    gaps: criticalWirePackedScope.gaps,
  };
  assert.deepEqual(metadata, expected);
  assert.equal(rows.length, 133);
  assert.equal(new Set(suite.tests.map((row) => row.id)).size, 133);
  assert.equal(rows.filter((row) => row.family === 'selector-position').length, 64);
  assert.equal(rows.filter((row) => row.family === 'odd-padding').length, 32);
  assert.equal(rows.filter((row) => row.scope === 'literal-grammar').length, 74);
  for (const delta of [
    { contractSha256: '0'.repeat(64) },
    { testIds: metadata.testIds.slice(1) },
    {
      caseScopes: rows.map((row, i) => ({
        testId: suite.tests[i]!.id,
        scope: 'literal-grammar',
        family: row.family,
      })),
    },
    { inputDomains: { exhaustiveProtocol: true } },
    { gaps: [] },
    { command: 'arbitrary' },
  ])
    assert.throws(() => assert.deepEqual({ ...metadata, ...delta }, expected));
});
test('every assertion rejects an authored wrong observation', async () => {
  for (const row of criticalWirePackedSuite(api).tests)
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ authoredIncorrect: true }) },
        assert: {
          equal: (a, b) => assert.deepEqual(a, b),
          bytesEqual: (a, b) => assert.deepEqual(a, b),
        },
      }),
    );
});
test('provider/bootstrap/unavailable faults propagate without protocol assertions for all rows', async () => {
  for (const row of criticalWirePackedSuite(api).tests)
    for (const status of ['execution-error', 'binding-unavailable', 'unclassified']) {
      const fault = Object.assign(new Error('authored unit fault'), { status });
      await assert.rejects(
        row.run({
          subject: {
            invoke: async () => {
              throw fault;
            },
          },
          assert: {
            equal: () => assert.fail('infrastructure reached assertion'),
            bytesEqual: () => assert.fail('infrastructure reached assertion'),
          },
        }),
        (error) => error === fault,
      );
    }
});
