import test from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, createDecipheriv, hkdfSync, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import metadata from '../metadata/contracts/critical-state-integrity.json';
import { criticalStateIntegritySuite } from '../contracts/critical-state/integrity.contract.ts';
const bytes = (value: Uint8Array) => ({
  $type: 'bytes',
  base64: Buffer.from(value).toString('base64'),
});
const read = (value: any) => Buffer.from(value.base64, 'base64');
const assertions = {
  equal: (a: unknown, e: unknown) => assert.deepEqual(a, e),
  bytesEqual: (a: any, e: Uint8Array) => assert.deepEqual(read(a), Buffer.from(e)),
};
const suite = criticalStateIntegritySuite({ contractTest: (id, run) => ({ id, run }), bytes });
// Independent Node crypto reference validates the authored oracle artifact, never claims library/WhatsApp execution.
async function oracle(operation: string, input: any) {
  if (operation === 'wa.crypto.hkdf-sha256@1' && input.length === 0) return bytes(new Uint8Array());
  if (operation === 'wa.crypto.hkdf-sha256@1')
    return bytes(
      new Uint8Array(
        hkdfSync('sha256', read(input.ikm), read(input.salt), read(input.info), input.length),
      ),
    );
  if (operation === 'wa.app-state.lthash@1') {
    const out = Buffer.from(read(input.base));
    for (const [values, sign] of [
      [input.remove, -1],
      [input.add, 1],
    ] as const)
      for (const value of values) {
        const term = Buffer.from(
          hkdfSync(
            'sha256',
            read(value),
            Buffer.alloc(0),
            Buffer.from('WhatsApp Patch Integrity'),
            128,
          ),
        );
        for (let i = 0; i < 128; i += 2)
          out.writeUInt16LE((out.readUInt16LE(i) + sign * term.readUInt16LE(i)) & 65535, i);
      }
    return bytes(out);
  }
  const key = read(input.key),
    iv = read(input.iv),
    data = read(input.data),
    aad = read(input.aad);
  if (operation === 'wa.crypto.aes-gcm-encrypt@1') {
    const cipher = createCipheriv('aes-128-gcm', key, iv);
    cipher.setAAD(aad);
    return bytes(Buffer.concat([cipher.update(data), cipher.final(), cipher.getAuthTag()]));
  }
  if (operation === 'wa.crypto.aes-gcm-decrypt@1') {
    const decipher = createDecipheriv('aes-128-gcm', key, iv);
    decipher.setAAD(aad);
    decipher.setAuthTag(data.subarray(-16));
    try {
      return bytes(Buffer.concat([decipher.update(data.subarray(0, -16)), decipher.final()]));
    } catch {
      throw Object.assign(new Error('Authentication rejected'), { status: 'operation-error' });
    }
  }
  throw new Error('Unbound operation');
}
test('critical state artifact agrees with independent RFC/NIST calculation and enumerates the declared finite LTHash domain', async () => {
  const seen = new Set<string>();
  let finiteInvocations = 0;
  for (const item of suite.tests) {
    assert.ok(!seen.has(item.id));
    seen.add(item.id);
    await item.run({
      assert: assertions,
      subject: {
        invoke: async (operation, input) => {
          if (item.id.includes('exhaustive-three-values')) finiteInvocations++;
          return oracle(operation, input);
        },
      },
    });
  }
  assert.equal(seen.size, 20);
  assert.equal(finiteInvocations, 2 * (1 + 3 + 9 + 27));
});
test('retained negative controls detect an incorrect expansion oracle and never accept infrastructure failure as tamper rejection', async () => {
  const anchor = suite.tests.find((t) => t.id.includes('independent-anchor-1'))!;
  await assert.rejects(
    anchor.run({
      assert: assertions,
      subject: {
        invoke: async (op, input) => {
          const value = await oracle(op, input);
          const corrupted = read(value);
          corrupted[0] = corrupted[0]! ^ 1;
          return bytes(corrupted);
        },
      },
    }),
  );
  const reject = suite.tests.find((t) => t.id.includes('reject-tag'))!;
  await assert.rejects(
    reject.run({
      assert: assertions,
      subject: {
        invoke: async () => {
          throw Object.assign(new Error('sandbox unavailable'), { status: 'execution-error' });
        },
      },
    }),
    /sandbox unavailable/,
  );
  await assert.rejects(
    reject.run({ assert: assertions, subject: { invoke: async () => bytes(new Uint8Array()) } }),
  );
});

test('saved critical-state contract metadata pins the executable artifact and exact operation/test selection', async () => {
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, suite.version);
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((item) => item.id),
  );
  assert.equal(
    metadata.contractSha256,
    createHash('sha256')
      .update(await readFile(new URL('../' + metadata.contractFile, import.meta.url)))
      .digest('hex'),
  );
});
