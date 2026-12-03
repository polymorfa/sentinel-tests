import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import metadata from '../metadata/contracts/critical-store-atomicity.json';
import { criticalStoreSuite } from '../contracts/critical-store-atomicity.contract.ts';
const bytes = (value: Uint8Array) => ({
  $type: 'bytes',
  base64: Buffer.from(value).toString('base64'),
});
const suite = criticalStoreSuite({ contractTest: (id, run) => ({ id, run }), bytes });
test('store atomicity metadata pins the executable assertions and preserves unavailable/control gaps', async () => {
  assert.equal(metadata.id, suite.id);
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(
    metadata.contractSha256,
    createHash('sha256')
      .update(await readFile(new URL('../' + metadata.contractFile, import.meta.url)))
      .digest('hex'),
  );
});
test('the adapter receives setup and operation inputs without expected results', async () => {
  const capture = new Error('capture only');
  let seen: unknown;
  await assert.rejects(
    suite.tests[0]!.run({
      subject: {
        invoke: async (op, input) => {
          assert.equal(op, 'library.app-state.store-atomicity@1');
          seen = input;
          throw capture;
        },
      },
      assert: {
        equal() {
          throw Error('capture precedes assertions');
        },
      },
    }),
    (error) => error === capture,
  );
  assert.deepEqual(Object.keys(seen as object).sort(), [
    'collection',
    'fault',
    'faultIndexMac',
    'initial',
    'mode',
    'update',
  ]);
});
