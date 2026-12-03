import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  appStateUnitV2Suite,
  appStateUnitV2Scope,
} from '../contracts/appstate-unit-publication-v2.contract.ts';
const suite = appStateUnitV2Suite({ contractTest: (id, run) => ({ id, run }) });
test('unit metadata binds identical executable assertions and bounded inputs', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/appstate-unit-publication-v2.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL('../contracts/appstate-unit-publication-v2.contract.ts', import.meta.url),
  );
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(suite.tests.length, 8);
  assert.equal(appStateUnitV2Scope.wholeBatchAtomicity, false);
  assert.equal(appStateUnitV2Scope.CBCMalformedPaddingQualified, false);
  assert.equal(appStateUnitV2Scope.inspectedMACRows, 2);
  assert.equal(appStateUnitV2Scope.allStoreRowsQualified, false);
  assert.equal(suite.version, 2);
  assert.equal(metadata.coverage.formalProofs, 0);
});
test('every unit case propagates missing-provider infrastructure before assertions', async () => {
  for (const row of suite.tests) {
    const fault = Error('authored provider failure');
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: { equal: () => assert.fail('unexpected assertion') },
      }),
      (e) => e === fault,
    );
  }
});
