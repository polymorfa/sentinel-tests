import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalGraphQLSuite,
  criticalGraphQLScope,
} from '../contracts/critical-graphql/mex-fatal-error.contract.ts';
const suite = criticalGraphQLSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('GraphQL manifest preserves exact assertions, finite domain and derived-reference limits', async () => {
  const source = await readFile(
    new URL('../contracts/critical-graphql/mex-fatal-error.contract.ts', import.meta.url),
  );
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-graphql-mex-fatal.json', import.meta.url),
      'utf8',
    ),
  );
  assert.deepEqual(metadata, {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'MEX fatal error precedence and fallback mutation',
    file: 'tests/critical-graphql.test.ts',
    contractFile: 'contracts/critical-graphql/mex-fatal-error.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: criticalGraphQLScope.operations,
    testIds: suite.tests.map((t) => t.id),
    properties: criticalGraphQLScope.properties,
    gaps: criticalGraphQLScope.gaps,
    inputDomain: {
      orderedPositions: 3,
      shapeClasses: ['uncoded', 'coded', 'summary'],
      assignments: 27,
      scope: 'Finite shape model only; arbitrary JSON and GraphQL domains remain open',
    },
    referenceExecutionClass: 'derived-source-exact-lexical-function',
    libraryBindingStatus: 'unavailable',
  });
  assert.equal(suite.tests.length, 39);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 39);
});
test('GraphQL assertions reject a synthetic selector returning an invalid position', async () => {
  let failed = 0;
  for (const row of suite.tests)
    try {
      await row.run({
        subject: { invoke: async () => ({ selectedIndex: -1, errors: [] }) },
        assert: {
          equal: (a, e) => assert.deepEqual(a, e),
          bytesEqual: () => assert.fail('No byte operation'),
        },
      });
    } catch {
      failed++;
    }
  assert.equal(failed, 39);
});
test('GraphQL malformed-input contracts never count execution failure as source rejection', async () => {
  const row = suite.tests.find((t) => t.id.includes('/reject-'))!;
  const infrastructure = Object.assign(new Error('Docker unavailable'), {
    status: 'execution-error',
  });
  await assert.rejects(
    row.run({
      subject: {
        invoke: async () => {
          throw infrastructure;
        },
      },
      assert: {
        equal: () => assert.fail('Infrastructure fault reached assertion'),
        bytesEqual: () => assert.fail(),
      },
    }),
    (error) => error === infrastructure,
  );
});
