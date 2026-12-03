import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalSenderKeyCallerSuite,
  criticalSenderKeyCallerScope,
} from '../contracts/critical-sender-key-callers.contract.ts';
const suite = criticalSenderKeyCallerSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('affected-caller admission pins its independent assertions and limited native scope', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-sender-key-callers.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(metadata.id, suite.id);
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(metadata.testIds.length, 3);
  assert.equal(
    metadata.contractSha256,
    createHash('sha256')
      .update(
        await readFile(
          new URL('../contracts/critical-sender-key-callers.contract.ts', import.meta.url),
        ),
      )
      .digest('hex'),
  );
  assert.deepEqual(metadata.inputDomains, criticalSenderKeyCallerScope.domains);
  assert.deepEqual(metadata.gaps, criticalSenderKeyCallerScope.gaps);
});
test('affected-caller assertions never relabel missing runtime as padding rejection', async () => {
  for (const row of suite.tests) {
    const fault = Error('authored unavailable runtime');
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: { equal: (a: unknown, b: unknown) => assert.deepEqual(a, b) },
      }),
      (error) => error === fault,
    );
  }
});
