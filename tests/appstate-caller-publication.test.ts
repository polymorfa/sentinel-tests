import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  appStateCallerSuite,
  appStateCallerCases,
} from '../contracts/appstate-caller-publication.contract.ts';
const suite = appStateCallerSuite({ contractTest: (id, run) => ({ id, run }) });
test('caller publication metadata pins ordinary shared assertions and finite authored scope', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/appstate-caller-publication.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL('../contracts/appstate-caller-publication.contract.ts', import.meta.url),
  );
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, suite.version);
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(metadata.testIds.length, 7);
  assert.equal(
    appStateCallerCases.reduce((n, c) => n + c.steps.length, 0),
    19,
  );
  assert.equal(metadata.coverage.executionEvidenceIncluded, false);
  assert.equal(metadata.coverage.formalProofs, 0);
});
test('every caller case propagates infrastructure faults before assertions', async () => {
  for (const row of suite.tests) {
    const fault = Error('authored missing provider');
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
