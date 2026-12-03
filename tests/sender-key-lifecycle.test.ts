import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalSenderKeyLifecycleSuite,
  criticalSenderKeyLifecycleScope,
} from '../contracts/sender-key-lifecycle.contract.ts';
const suite = criticalSenderKeyLifecycleSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('lifecycle executable metadata pins unchanged assertions, operation bounds and qualification limits', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/sender-key-lifecycle.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL('../contracts/sender-key-lifecycle.contract.ts', import.meta.url),
  );
  const oracle = await readFile(
    new URL('../contracts/critical-sender-key.contract.ts', import.meta.url),
  );
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, suite.version);
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.equal(
    criticalSenderKeyLifecycleScope.oracleSourceSha256,
    createHash('sha256').update(oracle).digest('hex'),
  );
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((row) => row.id),
  );
  assert.equal(metadata.testIds.length, 13);
  assert.deepEqual(metadata.operations, criticalSenderKeyLifecycleScope.operations);
  assert.deepEqual(metadata.inputDomains, criticalSenderKeyLifecycleScope.finiteDomains);
  assert.equal(metadata.coverage.executionEvidenceIncluded, false);
  assert.equal(metadata.coverage.wholeProtocolKnownAnswer, false);
});
test('all lifecycle assertions propagate a missing provider rather than convert it to rejection', async () => {
  for (const row of suite.tests) {
    const fault = Error('authored unavailable-provider control');
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: {
          equal: () => assert.fail('unexpected assertion'),
          bytesEqual: () => assert.fail('unexpected assertion'),
        },
      }),
      (error) => error === fault,
    );
  }
});
