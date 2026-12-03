import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  appStateUnitSuite,
  appStateUnitScope,
} from '../contracts/appstate-unit-publication.contract.ts';
const suite = appStateUnitSuite({ contractTest: (id, run) => ({ id, run }) });
test('unit metadata binds identical executable assertions and bounded inputs', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/appstate-unit-publication.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL('../contracts/appstate-unit-publication.contract.ts', import.meta.url),
  );
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(suite.tests.length, 8);
  assert.equal(appStateUnitScope.wholeBatchAtomicity, false);
  assert.equal(appStateUnitScope.CBCMalformedPaddingQualified, false);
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
