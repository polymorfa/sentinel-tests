import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalGraphqlCatalogV2Suite,
  criticalGraphqlCatalogV2Scope,
  criticalGraphqlCatalogV2Provenance,
  criticalGraphqlCatalogV2Groups,
} from '../contracts/critical-graphql-catalog-v2.contract.ts';
const suite = criticalGraphqlCatalogV2Suite({ contractTest: (id, run) => ({ id, run }) });
test('V2 manifest binds immutable assertions, migration, explicit scopes and runtime limitations', async () => {
  const bytes = await readFile(
    new URL('../contracts/critical-graphql-catalog-v2.contract.ts', import.meta.url),
  );
  const m = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-graphql-catalog-v2.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(m.id, suite.id);
  assert.equal(m.version, 2);
  assert.equal(m.file, 'tests/critical-graphql-catalog-v2.test.ts');
  assert.equal(m.contractFile, 'contracts/critical-graphql-catalog-v2.contract.ts');
  assert.equal(m.contractSha256, createHash('sha256').update(bytes).digest('hex'));
  assert.deepEqual(
    m.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.deepEqual(m.operations, criticalGraphqlCatalogV2Scope.operations);
  assert.deepEqual(m.properties, criticalGraphqlCatalogV2Scope.properties);
  assert.deepEqual(m.inputDomains, criticalGraphqlCatalogV2Scope.finiteDomains);
  assert.deepEqual(m.presenceSchema, criticalGraphqlCatalogV2Scope.presenceSchema);
  assert.deepEqual(m.migration, criticalGraphqlCatalogV2Scope.migration);
  assert.deepEqual(m.oracleProvenance, criticalGraphqlCatalogV2Provenance);
  assert.deepEqual(m.gaps, criticalGraphqlCatalogV2Scope.gaps);
  assert.deepEqual(
    m.groups,
    criticalGraphqlCatalogV2Groups.map((g) => ({
      ...g,
      testIds: suite.tests.filter((t) => t.id.startsWith(g.prefix)).map((t) => t.id),
    })),
  );
  assert.deepEqual(m.executionBoundaries.resources, {
    network: 'none',
    readonly: true,
    uid: 65534,
    pids: 64,
    memoryMiB: 256,
    cpus: 0.5,
    maxRequestBytes: 256000,
  });
  assert.match(m.executionBoundaries.closureAndGates, /No original browser gate domain/);
  assert.match(m.executionBoundaries.reference, /remain unqualified/);
  assert.match(m.executionBoundaries.availability, /do not establish/);
  assert.match(m.executionBoundaries.proof, /no universal proof/);
});
test('all V2 rules reject authored wrong observations and preserve infrastructure faults', async () => {
  assert.equal(suite.tests.length, 38);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 38);
  for (const group of criticalGraphqlCatalogV2Groups)
    assert.equal(suite.tests.filter((t) => t.id.startsWith(group.prefix)).length, group.expected);
  for (const row of suite.tests) {
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ authoredWrong: true }) },
        assert: { equal: (a, e) => assert.deepEqual(a, e) },
      }),
    );
    const fault = Object.assign(Error('unavailable sandbox'), { status: 'execution-error' });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: { equal: () => assert.fail() },
      }),
      (e) => e === fault,
    );
  }
});
test('V2 schema and page operation keep V1 normalization limit explicit', () => {
  assert.equal(criticalGraphqlCatalogV2Scope.migration.priorSuite, 'wa.graphql.catalog');
  assert.equal(criticalGraphqlCatalogV2Scope.migration.priorVersion, 1);
  assert.match(criticalGraphqlCatalogV2Scope.migration.priorSha256, /^[a-f0-9]{64}$/);
  assert.match(criticalGraphqlCatalogV2Scope.migration.reason, /collapsed/);
  assert.ok(criticalGraphqlCatalogV2Scope.operations.includes('wa.graphql.catalog-page@2'));
  assert.equal(
    (criticalGraphqlCatalogV2Scope.operations as readonly string[]).includes(
      'wa.graphql.catalog-page@1',
    ),
    false,
  );
});
