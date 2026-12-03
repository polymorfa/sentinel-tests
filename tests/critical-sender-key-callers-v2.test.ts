import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalSenderKeyCallerV2Suite,
  criticalSenderKeyCallerV2Scope,
} from '../contracts/critical-sender-key-callers-v2.contract.ts';
import { criticalSenderKeyCallerSuite } from '../contracts/critical-sender-key-callers.contract.ts';
const api = {
  contractTest: (id: string, run: any) => ({ id, run }),
  bytes: (value: Uint8Array) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
};
const suite = criticalSenderKeyCallerV2Suite(api);
test('V2 explicitly preserves the old source and first two rules while versioning the copied-signature correction', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-sender-key-callers-v2.json', import.meta.url),
      'utf8',
    ),
  );
  const digest = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, 2);
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.deepEqual(
    metadata.testIds.slice(0, 2),
    criticalSenderKeyCallerSuite(api)
      .tests.slice(0, 2)
      .map((t) => t.id),
  );
  assert.equal(
    metadata.contractSha256,
    digest(
      await readFile(
        new URL('../contracts/critical-sender-key-callers-v2.contract.ts', import.meta.url),
      ),
    ),
  );
  assert.equal(
    metadata.migration.priorSha256,
    digest(
      await readFile(
        new URL('../contracts/critical-sender-key-callers.contract.ts', import.meta.url),
      ),
    ),
  );
  assert.deepEqual(metadata.sourceBasis, criticalSenderKeyCallerV2Scope.sourceBasis);
  assert.equal(metadata.inputDomains.preParseSignatureBitChanges, 1);
  assert.deepEqual(metadata.gaps, criticalSenderKeyCallerV2Scope.gaps);
});
test('every V2 caller rule preserves a real infrastructure fault rather than observing a rejection', async () => {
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
