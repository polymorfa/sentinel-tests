import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  gateSuites,
  parserSuite,
  coverageLimits,
  type Value,
} from '../contracts/expansion-20261115/gates/gates.contract.ts';
const suites = gateSuites({ contractTest: (id, run) => ({ id, run }) });
for (const [index, suite] of suites.entries()) {
  test(`${suite.id}: immutable source/ordered IDs and no unsupported execution claims`, async () => {
    const metadata = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/gates/${index}.json`, import.meta.url),
        'utf8',
      ),
    );
    const source = await readFile(
      new URL('../contracts/expansion-20261115/gates/gates.contract.ts', import.meta.url),
    );
    assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
    assert.deepEqual(
      metadata.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.equal(new Set(metadata.testIds).size, suite.tests.length);
    assert.ok(suite.tests.length <= 256);
    assert.equal(metadata.coverage.originalExecutions, 0);
    assert.equal(metadata.coverage.libraryExecutions, 0);
    assert.equal(coverageLimits.fullQualification, 0);
  });
  test(`${suite.id}: infrastructure failures reach no assertion`, async () => {
    for (const row of suite.tests) {
      const fault = Error('authored missing original provider');
      await assert.rejects(
        row.run({
          subject: {
            invoke: async () => {
              throw fault;
            },
          },
          assert: { equal: () => assert.fail('fault reached assertion') },
        }),
        (e) => e === fault,
      );
    }
  });
  test(`${suite.id}: every obligation rejects an independent wrong observation`, async () => {
    for (const row of suite.tests) {
      await assert.rejects(
        row.run({
          subject: { invoke: async () => ({ authoredMutation: true }) },
          assert: { equal: (a, e) => assert.deepEqual(a, e) },
        }),
        assert.AssertionError,
      );
    }
  });
}
test('decimal parser product has independent arithmetic answers and no expected fields in requests', async () => {
  let count = 0;
  for (const row of parserSuite({ contractTest: (id, run) => ({ id, run }) }).tests.filter((t) =>
    t.id.includes('/decimal-'),
  )) {
    await row.run({
      subject: {
        invoke: async (_op, input) => {
          const v = input as Record<string, Value>;
          assert.deepEqual(Object.keys(v).sort(), ['fallback', 'type', 'value']);
          const m = /^\s*(-?\d+)\.5suffix$/.exec(String(v.value))!;
          const integer = Number(m[1]),
            expected = v.type === 'int' ? integer : integer < 0 ? integer - 0.5 : integer + 0.5;
          count++;
          return expected;
        },
      },
      assert: { equal: (a, e) => assert.deepEqual(a, e) },
    });
  }
  assert.equal(count, 54);
});
