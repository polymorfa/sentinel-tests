import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createHmac, createDecipheriv, hkdfSync } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import metadata from '../metadata/contracts/critical-snapshot-verification.json';
import { criticalSnapshotSuite } from '../contracts/critical-snapshot/verification.contract.ts';
const bytes = (v: Uint8Array) => ({ $type: 'bytes', base64: Buffer.from(v).toString('base64') });
const read = (v: any) => Buffer.from(v.base64, 'base64');
const suite = criticalSnapshotSuite({ contractTest: (id, run) => ({ id, run }), bytes });
function fields(buffer: Uint8Array) {
  let offset = 0;
  const out = new Map<number, Uint8Array[]>();
  const integer = () => {
    let value = 0,
      shift = 0;
    for (let n = 0; n < 10; n++) {
      assert.ok(offset < buffer.length);
      const byte = buffer[offset++]!;
      value += (byte & 127) * 2 ** shift;
      if (!(byte & 128)) return value;
      shift += 7;
    }
    throw Error('varint bound');
  };
  while (offset < buffer.length) {
    const tag = integer(),
      wire = tag & 7,
      field = tag >>> 3;
    if (wire === 0) {
      integer();
      continue;
    }
    assert.equal(wire, 2);
    const length = integer();
    assert.ok(length <= buffer.length - offset);
    const value = buffer.slice(offset, offset + length);
    offset += length;
    out.set(field, [...(out.get(field) ?? []), value]);
  }
  return out;
}
const first = (value: Map<number, Uint8Array[]>, field: number) => {
  const v = value.get(field)?.[0];
  assert.ok(v);
  return Buffer.from(v);
};
test('snapshot metadata retains exact immutable assertions and requirements', async () => {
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
test('positive fixture is independently authenticated and encrypted synthetic protocol data', async () => {
  let input: any;
  const sentinel = new Error('input capture only');
  await assert.rejects(
    suite.tests[0]!.run({
      subject: {
        invoke: async (_op, value) => {
          input = value;
          throw sentinel;
        },
      },
      assert: {
        equal() {
          throw Error('capture must precede assertion');
        },
        bytesEqual() {
          throw Error('capture must precede assertion');
        },
      },
    }),
    (e) => e === sentinel,
  );
  const key = read(input.keys[0].data),
    snapshot = fields(read(input.steps[0].data)),
    record = fields(first(snapshot, 2)),
    indexMac = first(fields(first(record, 1)), 1),
    value = first(fields(first(record, 2)), 1),
    keyId = first(fields(first(record, 3)), 1),
    expanded = Buffer.from(
      hkdfSync('sha256', key, Buffer.alloc(0), Buffer.from('WhatsApp Mutation Keys'), 160),
    );
  const content = value.subarray(0, -32),
    contentMac = value.subarray(-32),
    length = Buffer.alloc(8);
  length.writeBigUInt64BE(BigInt(keyId.length + 1));
  assert.deepEqual(
    contentMac,
    createHmac('sha512', expanded.subarray(64, 96))
      .update(Buffer.concat([Buffer.from([1]), keyId, content, length]))
      .digest()
      .subarray(0, 32),
  );
  const decrypt = createDecipheriv(
      'aes-256-cbc',
      expanded.subarray(32, 64),
      content.subarray(0, 16),
    ),
    plain = Buffer.concat([decrypt.update(content.subarray(16)), decrypt.final()]),
    action = fields(plain),
    index = first(action, 1);
  assert.equal(index.toString(), '["setting_pushName"]');
  assert.deepEqual(indexMac, createHmac('sha256', expanded.subarray(0, 32)).update(index).digest());
  assert.equal(
    first(fields(first(fields(first(action, 2)), 7)), 1).toString(),
    'Synthetic fixture one',
  );
  const hash = Buffer.from(
      hkdfSync('sha256', contentMac, Buffer.alloc(0), Buffer.from('WhatsApp Patch Integrity'), 128),
    ),
    version = Buffer.alloc(8);
  version.writeBigUInt64BE(1n);
  assert.deepEqual(
    first(snapshot, 3),
    createHmac('sha256', expanded.subarray(96, 128))
      .update(hash)
      .update(version)
      .update('critical_block')
      .digest(),
  );
});
test('the shared assertions detect a false state publication observation', async () => {
  await assert.rejects(
    suite.tests[0]!.run({
      subject: {
        invoke: async () => ({
          steps: [
            {
              status: 'accepted',
              after: { version: '1' },
              afterReopen: { version: '1' },
              mutationCount: 1,
            },
            {
              status: 'accepted',
              after: { version: '2' },
              afterReopen: { version: '2' },
              mutationCount: 1,
            },
          ],
        }),
      },
      assert: {
        equal: (a, e) => assert.deepEqual(a, e),
        bytesEqual: (a, e) => assert.deepEqual(read(a), Buffer.from(e)),
      },
    }),
  );
});
