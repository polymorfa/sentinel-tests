import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, hkdfSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { criticalStateAuthenticationSuite } from '../contracts/critical-state/authentication.contract.ts';
import metadata from '../metadata/contracts/critical-state-authentication.json';
const bytes = (v: Uint8Array) => ({ $type: 'bytes', base64: Buffer.from(v).toString('base64') });
const read = (v: any) => Buffer.from(v.base64, 'base64');
const suite = criticalStateAuthenticationSuite({ contractTest: (id, run) => ({ id, run }), bytes });
const check = {
  equal: (a: unknown, e: unknown) => assert.deepEqual(a, e),
  bytesEqual: (a: any, e: Uint8Array) => assert.deepEqual(read(a), Buffer.from(e)),
};
const invoke = async (op: string, input: any) => {
  if (op === 'wa.app-state.mutation-mac@1') {
    const ad = Buffer.concat([Buffer.from([input.operation === 'set' ? 1 : 2]), read(input.keyId)]),
      suffix = Buffer.alloc(8);
    suffix.writeBigUInt64BE(BigInt(ad.length));
    return bytes(
      createHmac('sha512', read(input.key))
        .update(ad)
        .update(read(input.ciphertext))
        .update(suffix)
        .digest()
        .subarray(0, 32),
    );
  }
  const expanded = Buffer.from(
    hkdfSync(
      'sha256',
      read(input.key),
      Buffer.alloc(0),
      Buffer.from('WhatsApp Mutation Keys'),
      160,
    ),
  );
  return Object.fromEntries(
    ['indexKey', 'valueEncryptionKey', 'valueMacKey', 'snapshotMacKey', 'patchMacKey'].map(
      (name, i) => [name, bytes(expanded.subarray(i * 32, (i + 1) * 32))],
    ),
  );
};
test('authentication anchors agree with RFC4231-checked independent HMAC and purpose-key derivation', async () => {
  assert.equal(
    createHmac('sha512', Buffer.alloc(20, 11)).update('Hi There').digest('hex'),
    '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cde' +
      'daa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854',
  );
  for (const item of suite.tests) await item.run({ subject: { invoke }, assert: check });
  const first = suite.tests[0]!;
  await assert.rejects(
    first.run({
      assert: check,
      subject: {
        invoke: async (op, input) => {
          const observed = await invoke(op, input);
          const corrupted = read(observed);
          corrupted[0] = corrupted[0]! ^ 1;
          return bytes(corrupted);
        },
      },
    }),
  );
});
test('saved authentication metadata pins the same source and test selection', async () => {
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
