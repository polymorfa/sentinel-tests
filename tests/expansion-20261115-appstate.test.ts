import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac, hkdfSync, webcrypto } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  appstateExpansionSuites,
  bytes,
  generated,
  expand,
  derive,
  valueMac,
  snapshotMac,
  patchMac,
  lt,
  operations,
  type Value,
} from '../contracts/expansion-20261115/appstate/appstate.contract.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import type { Binding } from '../support/conformance/protocol.ts';
import { readBytes } from '../support/conformance/values.ts';
const suites = appstateExpansionSuites({ contractTest });
// Independent WebCrypto primitives and bigint lane arithmetic. Authored control only.
async function hkdf(key: Uint8Array, info: string, size: number) {
  const material = await webcrypto.subtle.importKey(
    'raw',
    Uint8Array.from(key).buffer,
    'HKDF',
    false,
    ['deriveBits'],
  );
  return Buffer.from(
    await webcrypto.subtle.deriveBits(
      {
        name: 'HKDF',
        hash: 'SHA-256',
        salt: new Uint8Array(32),
        info: new TextEncoder().encode(info),
      },
      material,
      size * 8,
    ),
  );
}
async function mac(key: Uint8Array, input: Uint8Array, hash = 'SHA-256') {
  const imported = await webcrypto.subtle.importKey(
    'raw',
    Uint8Array.from(key).buffer,
    { name: 'HMAC', hash },
    false,
    ['sign'],
  );
  return Buffer.from(await webcrypto.subtle.sign('HMAC', imported, Uint8Array.from(input).buffer));
}
async function model(operation: string, input: Value): Promise<Value> {
  const p = input as Record<string, Value>,
    b = (k: string) => Buffer.from(readBytes(p[k]));
  if (operation === operations.keys) {
    const key = await hkdf(b('key'), 'WhatsApp Mutation Keys', 160);
    return Object.fromEntries(
      ['indexKey', 'valueEncryptionKey', 'valueMacKey', 'snapshotMacKey', 'patchMacKey'].map(
        (name, i) => [name, bytes(key.subarray(32 * i, 32 * i + 32))],
      ),
    );
  }
  if (operation === operations.index) return bytes(await mac(b('key'), b('index')));
  if (operation === operations.keyId) {
    const id = b('keyId');
    if (id.length < 6) return { accepted: false, errorClass: 'range' };
    const device = id[0]! * 256 + id[1]!,
      epoch = id[2]! * 16777216 + id[3]! * 65536 + id[4]! * 256 + id[5]!;
    return { device, epoch, nextEpoch: epoch + 1 };
  }
  if (operation === operations.value) {
    const id = b('keyId'),
      length = Buffer.alloc(8);
    length[7] = (1 + id.length) % 256;
    return bytes(
      (
        await mac(
          b('key'),
          Buffer.concat([
            Buffer.from([p.operation === 'set' ? 1 : 2]),
            id,
            b('ciphertext'),
            length,
          ]),
          'SHA-512',
        )
      ).subarray(0, 32),
    );
  }
  if (operation === operations.lt) {
    const base = b('base'),
      steps: Value[] = [];
    let state = Buffer.from(base);
    const update = async (initial: Uint8Array, values: Value[], sign: bigint) => {
      const result = Buffer.from(initial);
      for (const value of values) {
        const expanded = await hkdf(readBytes(value), 'WhatsApp Patch Integrity', 128);
        for (let i = 0; i < 128; i += 2) {
          const x =
            (BigInt(result.readUInt16LE(i)) + sign * BigInt(expanded.readUInt16LE(i)) + 65536n) %
            65536n;
          result.writeUInt16LE(Number(x), i);
        }
      }
      return result;
    };
    for (const item of p.steps as Record<string, Value>[]) {
      const before = Buffer.from(state),
        sub = await update(state, item.remove as Value[], -1n);
      state = await update(sub, item.add as Value[], 1n);
      steps.push({ before: bytes(before), after: bytes(state), subtractResult: bytes(sub) });
    }
    return { steps, baseAfter: bytes(base) };
  }
  const keys = await hkdf(b('key'), 'WhatsApp Mutation Keys', 160),
    v = Buffer.alloc(8);
  v.writeUInt32BE(Number(p.version), 4);
  const collection = Buffer.from(String(p.collection));
  if (operation === operations.snapshot)
    return bytes(await mac(keys.subarray(96, 128), Buffer.concat([b('hash'), v, collection])));
  if (operation === operations.patch)
    return bytes(
      await mac(
        keys.subarray(128),
        Buffer.concat([
          b('snapshot'),
          ...(p.values as Value[]).map((v) => Buffer.from(readBytes(v))),
          v,
          collection,
        ]),
      ),
    );
  if (operation === operations.authenticate) {
    if (p.keyMode === 'missing') return { accepted: false };
    const key = b('key');
    if (p.keyMode === 'wrong') key[0] = key[0]! ^ 1;
    const material = await hkdf(key, 'WhatsApp Mutation Keys', 160);
    const expected =
      p.kind === 'snapshot'
        ? await mac(material.subarray(96, 128), Buffer.concat([Buffer.alloc(128), v, collection]))
        : await mac(material.subarray(128), Buffer.concat([b('snapshot'), v, collection]));
    return Buffer.compare(expected, b('mac')) === 0
      ? {
          accepted: true,
          version: p.kind === 'snapshot' ? p.version! : 0,
          hash: bytes(Buffer.alloc(128)),
          mutationCount: 0,
        }
      : { accepted: false };
  }
  throw Error('unknown-control-operation');
}
const fixture = (mutate?: (op: string, v: Value) => Value): Binding => ({
  target: {
    id: 'appstate-authored-control',
    kind: 'authored-fixture',
    pin: 'webcrypto-bigint-control-v1',
    bindingSha256: '1'.repeat(64),
    operations: Object.values(operations),
    limitations: ['Authored test control; no WhatsApp/library/runtime coverage.'],
  },
  async invoke(op, input) {
    const value = await model(op, input);
    return { value: mutate ? mutate(op, value) : value, evidence: { kind: 'authored-control' } };
  },
});
const source = await readFile(
  new URL('../contracts/expansion-20261115/appstate/appstate.contract.ts', import.meta.url),
);
test('suite product is stable, complete in its declared model, unique, and within runner budgets', () => {
  assert.deepEqual(
    suites.map((s) => s.tests.length),
    [75, 190, 64, 158, 158, 158, 158],
  );
  assert.equal(new Set(suites.flatMap((s) => s.tests.map((t) => t.id))).size, 961);
  assert.deepEqual(
    suites.map((s) => [s.id, s.tests.map((t) => t.id)]),
    appstateExpansionSuites({ contractTest }).map((s) => [s.id, s.tests.map((t) => t.id)]),
  );
});
test('RFC5869 test case 1 anchors HKDF-SHA256', () => {
  assert.equal(
    Buffer.from(
      hkdfSync(
        'sha256',
        Buffer.alloc(22, 0x0b),
        Buffer.from('000102030405060708090a0b0c', 'hex'),
        Buffer.from('f0f1f2f3f4f5f6f7f8f9', 'hex'),
        42,
      ),
    ).toString('hex'),
    '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
  );
});
test('RFC4231 case 1 anchors SHA256 and SHA512 HMAC', () => {
  const key = Buffer.alloc(20, 0x0b);
  assert.equal(
    createHmac('sha256', key).update('Hi There').digest('hex'),
    'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
  );
  assert.equal(
    createHmac('sha512', key).update('Hi There').digest('hex'),
    '87aa7cdea5ef619d4ff0b4241a1d6cb02379f4e2ce4ec2787ad0b30545e17cde' +
      'daa833b7d6b8a702038b274eaea3f4e4be9d914eeb61f1702e696c203a126854',
  );
});
for (const suite of suites)
  test(`${suite.id}: independent authored model is green`, async () => {
    const receipt = await runContractSuite(suite, source, async () => fixture());
    assert.equal(
      receipt.cells.filter((c) => c.status === 'pass').length,
      suite.tests.length,
      JSON.stringify(
        receipt.cells.filter((c) => c.status !== 'pass').map((c) => [c.testId, c.reason]),
      ),
    );
  });
test('mutation controls kill swapped keys, zero MAC, permissive authentication, missing state and altered lane results', async () => {
  for (const group of [0, 1, 2, 3, 5]) {
    const suite = suites[group]!,
      selected = { ...suite, tests: [suite.tests[0]!] };
    const receipt = await runContractSuite(selected, source, async () =>
      fixture((_op, value) => {
        if (group === 0) {
          const v = value as Record<string, Value>;
          return { ...v, indexKey: v.patchMacKey! };
        }
        if (group === 1) return bytes(Buffer.alloc(32));
        if (group === 2) return { steps: [], baseAfter: null };
        return { accepted: true, version: 1, hash: bytes(Buffer.alloc(128)), mutationCount: 0 };
      }),
    );
    assert.equal(receipt.cells[0]!.status, 'assertion-failed');
  }
});
test('unbound and infrastructure remain gaps/errors', async () => {
  const suite = { ...suites[0]!, tests: [suites[0]!.tests[0]!] };
  const unbound = fixture();
  unbound.target.operations = [];
  assert.equal(
    (await runContractSuite(suite, source, async () => unbound)).cells[0]!.status,
    'binding-unavailable',
  );
  assert.equal(
    (
      await runContractSuite(suite, source, async () => {
        throw Error('provider-missing');
      })
    ).cells[0]!.status,
    'execution-error',
  );
});
test('oracle metamorphic negatives preserve key separation, value order and modulo carries', () => {
  const key = generated(32, 7),
    a = generated(32, 8),
    b = generated(32, 9),
    zero = Buffer.alloc(128);
  assert.notDeepEqual(derive(key).indexKey, derive(key).patchMacKey);
  assert.notDeepEqual(
    patchMac(key, a, [a, b], 1, 'regular'),
    patchMac(key, a, [b, a], 1, 'regular'),
  );
  assert.notDeepEqual(snapshotMac(key, zero, 1, 'regular'), snapshotMac(key, zero, 256, 'regular'));
  assert.notDeepEqual(valueMac(key, 'set', a, b), valueMac(key, 'remove', a, b));
  assert.deepEqual(lt(lt(zero, [a], []), [], [a]), zero);
  assert.deepEqual(lt(zero, [a, b], []), lt(zero, [b, a], []));
  assert.equal(expand(key, 'WhatsApp Mutation Keys', 160).length, 160);
});
test('all nested metadata matches fixed source bytes and complete ordered IDs', async () => {
  const { digest } = await import('../support/conformance/runner.ts');
  for (const suite of suites) {
    const metadata = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/appstate/${suite.id}.json`, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(metadata.schemaVersion, 1);
    assert.equal(metadata.id, suite.id);
    assert.equal(metadata.contractSha256, digest(source));
    assert.equal(metadata.file, 'tests/expansion-20261115-appstate.test.ts');
    assert.deepEqual(
      metadata.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.equal(metadata.executedOriginal, 0);
    assert.equal(metadata.executedLibrary, 0);
    assert.equal(metadata.gateCoverage.finiteOriginalAssignments, null);
    assert.ok(Buffer.byteLength(JSON.stringify(metadata)) < 128 * 1024);
  }
});
