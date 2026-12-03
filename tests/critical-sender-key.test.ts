import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalSenderKeySuite,
  criticalSenderKeyScope,
  qualifySenderKeyOracle,
} from '../contracts/critical-sender-key.contract.ts';
const suite = criticalSenderKeySuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});

test('sender-key executable admission preserves all rules, finite domains and model boundaries', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-sender-key.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL('../contracts/critical-sender-key.contract.ts', import.meta.url),
  );
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.equal(metadata.id, suite.id);
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(new Set(metadata.testIds).size, 47);
  assert.deepEqual(metadata.operations, criticalSenderKeyScope.operations);
  assert.deepEqual(metadata.properties, criticalSenderKeyScope.properties);
  assert.deepEqual(metadata.gaps, criticalSenderKeyScope.gaps);
  assert.equal(metadata.inputDomains.actualUniqueGeneratedPayloads, 8);
  assert.equal(metadata.coverage.wholeProtocolKnownAnswer, false);
  qualifySenderKeyOracle();
});

test('all sender-key assertions propagate infrastructure faults rather than count them as rejection', async () => {
  for (const row of suite.tests) {
    const fault = Error('authored missing sandbox control');
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: {
          equal: (a, b) => assert.deepEqual(a, b),
          bytesEqual: () => assert.fail('unexpected assertion'),
        },
      }),
      (error) => error === fault,
    );
  }
});
