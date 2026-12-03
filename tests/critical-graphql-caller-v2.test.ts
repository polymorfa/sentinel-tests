import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalGraphqlCallerSuiteV2,
  criticalGraphqlCallerScopeV2,
  criticalGraphqlCallerMigrationV2,
} from '../contracts/critical-graphql-caller-v2.contract.ts';
const suite = criticalGraphqlCallerSuiteV2({ contractTest: (id, run) => ({ id, run }) });
test('caller V2 metadata pins the complete executable domain without importing execution claims', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-graphql-caller-v2.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL('../contracts/critical-graphql-caller-v2.contract.ts', import.meta.url),
  );
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, 2);
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(new Set(metadata.testIds).size, 50);
  assert.deepEqual(metadata.operations, criticalGraphqlCallerScopeV2.operations);
  assert.deepEqual(metadata.inputDomain, criticalGraphqlCallerScopeV2.finiteDomains);
  assert.equal(metadata.inputDomain.documentWrapperPresenceProduct, 24);
  assert.equal(metadata.inputDomain.UTF8ProperPrefixes, 5);
  assert.deepEqual(metadata.oracleHistory, criticalGraphqlCallerMigrationV2);
  assert.equal(metadata.coverage.executionEvidenceIncluded, false);
  assert.equal(metadata.coverage.formalProofs, 0);
  assert.equal(metadata.coverage.gateDomainClosed, false);
});
test('all fifty ordinary assertions propagate a missing native provider before assertions', async () => {
  for (const row of suite.tests) {
    const fault = Object.assign(Error('authored unavailable native provider'), {
      status: 'execution-error',
    });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: { equal: () => assert.fail('Infrastructure fault reached assertion') },
      }),
      (e) => e === fault,
    );
  }
});
test('the golden variable assertion detects authored cursor mutation without target expectations', async () => {
  const row = suite.tests.find(
    (t) => t.id === 'wa.graphql.caller/request-catalog-direct-cursor@2',
  )!;
  const requests: unknown[] = [];
  await assert.rejects(
    row.run({
      subject: {
        invoke: async (operation, input) => {
          requests.push({ operation, input });
          return {
            tag: 'iq',
            attrs: { id: '1.2-1', to: 's.whatsapp.net', type: 'get', xmlns: 'w:mex' },
            query: {
              tag: 'query',
              attrs: { query_id: '30445081048424116' },
              bytes: Array.from('{"variables":{"cursor":"p","count":1}}', (c) => c.charCodeAt(0)),
            },
          };
        },
      },
      assert: { equal: (a, e) => assert.deepEqual(a, e) },
    }),
    assert.AssertionError,
  );
  assert.deepEqual(requests, [
    {
      operation: 'wa.graphql.caller-request@1',
      input: {
        document: 'catalog',
        documentWrapper: 'direct',
        variables: { cursor: 'q', count: 1 },
      },
    },
  ]);
});
