import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalGraphqlCatalogSuite,
  criticalGraphqlCatalogScope,
  criticalGraphqlCatalogProvenance,
  criticalGraphqlCatalogGroups,
} from '../contracts/critical-graphql-catalog.contract.ts';
const suite = criticalGraphqlCatalogSuite({ contractTest: (id, run) => ({ id, run }) });
test('catalog manifest preserves executable assertions, exact public oracles and separate operation scopes', async () => {
  const source = await readFile(
    new URL('../contracts/critical-graphql-catalog.contract.ts', import.meta.url),
  );
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-graphql-catalog.json', import.meta.url),
      'utf8',
    ),
  );
  const expected = {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'Persisted catalog document, variable and response compatibility',
    file: 'tests/critical-graphql-catalog.test.ts',
    contractFile: 'contracts/critical-graphql-catalog.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: criticalGraphqlCatalogScope.operations,
    testIds: suite.tests.map((t) => t.id),
    properties: criticalGraphqlCatalogScope.properties,
    inputDomains: criticalGraphqlCatalogScope.finiteDomains,
    oracleProvenance: criticalGraphqlCatalogProvenance,
    gaps: criticalGraphqlCatalogScope.gaps,
    groups: criticalGraphqlCatalogGroups.map((g) => ({
      ...g,
      testIds: suite.tests.filter((t) => t.id.startsWith(g.prefix)).map((t) => t.id),
    })),
    oracleBoundaries: {
      documentIdentity:
        'Fixed public native operation map metadata compared with separately admitted original documents; not a server registration oracle.',
      response:
        'Manually authored synthetic ID/name/list/cursor/shape literals. Null, missing and duplicate-ID expectations state local compatibility policy; GraphQL server type requiredness is unknown.',
      variables:
        'Original Relay variable filtering and native friendly construction are separate operations with visible support gaps. Neither qualifies a complete original request caller.',
      configuration:
        'Reference runtime/context admissions and library pins stay in private execution receipts; authored rules alone do not establish execution or browser rollout.',
    },
  };
  assert.deepEqual(metadata, expected);
  for (const changed of [
    { ...metadata, contractSha256: '0'.repeat(64) },
    { ...metadata, testIds: metadata.testIds.slice(1) },
    { ...metadata, groups: [] },
    { ...metadata, gaps: [] },
    { ...metadata, oracleProvenance: [] },
    {
      ...metadata,
      oracleBoundaries: { ...metadata.oracleBoundaries, documentIdentity: 'server-accepted' },
    },
  ])
    assert.throws(() => assert.deepEqual(changed, expected));
});
test('every catalog rule rejects authored wrong observations without manufacturing target acceptance', async () => {
  assert.equal(suite.tests.length, 34);
  const grouped = criticalGraphqlCatalogGroups.flatMap((g) => {
    const rows = suite.tests.filter((t) => t.id.startsWith(g.prefix));
    assert.equal(rows.length, g.expected);
    return rows.map((t) => t.id);
  });
  assert.equal(new Set(grouped).size, 34);
  for (const row of suite.tests)
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ authoredWrong: true }) },
        assert: { equal: (a, e) => assert.deepEqual(a, e) },
      }),
    );
});
test('catalog rules never reinterpret infrastructure failure as structural rejection', async () => {
  for (const row of suite.tests) {
    const failure = Object.assign(Error('sandbox unavailable'), { status: 'execution-error' });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw failure;
          },
        },
        assert: { equal: () => assert.fail() },
      }),
      (e) => e === failure,
    );
  }
});
