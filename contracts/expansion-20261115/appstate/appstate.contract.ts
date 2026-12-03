import { createHmac, hkdfSync } from 'node:crypto';
// Trusted assertion source. This module is never imported by an observation adapter.
export type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Context = {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
};
export interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
}
export const bytes = (b: Uint8Array): Value => ({
  $type: 'bytes',
  base64: Buffer.from(b).toString('base64'),
});
export const generated = (length: number, seed: number): Uint8Array => {
  let x = seed >>> 0;
  return Uint8Array.from({ length }, () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return x & 255;
  });
};
export const concat = (...b: Uint8Array[]) => Buffer.concat(b);
export const expand = (key: Uint8Array, info: string, size: number) =>
  new Uint8Array(hkdfSync('sha256', key, new Uint8Array(32), info, size));
export const hmac = (key: Uint8Array, data: Uint8Array, hash = 'sha256') =>
  createHmac(hash, key).update(data).digest();
export const derive = (key: Uint8Array) => {
  const material = expand(key, 'WhatsApp Mutation Keys', 160);
  return Object.fromEntries(
    ['indexKey', 'valueEncryptionKey', 'valueMacKey', 'snapshotMacKey', 'patchMacKey'].map(
      (name, i) => [name, bytes(material.slice(i * 32, i * 32 + 32))],
    ),
  );
};
// Characterization of the selected WA number helper, not general uint64 encoding.
export const versionBytes = (version: number) => {
  const b = Buffer.alloc(8);
  b.writeUInt32BE(version >>> 0, 4);
  return b;
};
export const snapshotMac = (
  key: Uint8Array,
  hash: Uint8Array,
  version: number,
  collection: string,
) =>
  hmac(
    expand(key, 'WhatsApp Mutation Keys', 160).slice(96, 128),
    concat(hash, versionBytes(version), Buffer.from(collection)),
  );
export const patchMac = (
  key: Uint8Array,
  snapshot: Uint8Array,
  values: Uint8Array[],
  version: number,
  collection: string,
) =>
  hmac(
    expand(key, 'WhatsApp Mutation Keys', 160).slice(128),
    concat(snapshot, ...values, versionBytes(version), Buffer.from(collection)),
  );
export const valueMac = (
  key: Uint8Array,
  op: 'set' | 'remove',
  keyId: Uint8Array,
  ciphertext: Uint8Array,
) => {
  const ad = concat(Uint8Array.of(op === 'set' ? 1 : 2), keyId),
    length = Buffer.alloc(8);
  length[7] = ad.length & 255;
  return hmac(key, concat(ad, ciphertext, length), 'sha512').subarray(0, 32);
};
// A mathematical vector oracle: independent per-lane integer arithmetic modulo 65536.
export const lt = (base: Uint8Array, additions: Uint8Array[], removals: Uint8Array[]) => {
  const out = Buffer.from(base);
  for (const [values, sign] of [
    [removals, -1],
    [additions, 1],
  ] as const)
    for (const value of values) {
      const expanded = expand(value, 'WhatsApp Patch Integrity', 128);
      for (let lane = 0; lane < 64; lane++) {
        const at = lane * 2,
          result = out[at]! + out[at + 1]! * 256 + sign * (expanded[at]! + expanded[at + 1]! * 256);
        const normalized = ((result % 65536) + 65536) % 65536;
        out[at] = normalized % 256;
        out[at + 1] = Math.floor(normalized / 256);
      }
    }
  return out;
};
const inputKey = generated(32, 0x61707073);
const collections = [
  'critical_block',
  'critical_unblock_low',
  'regular',
  'regular_low',
  'regular_high',
];
const versions = [0, 1, 255, 256, 65535, 65536, 2147483647, 4294967295];
export const operations = {
  keys: 'wa.app-state.derive-keys@1',
  index: 'wa.app-state.expansion-index-mac@1',
  keyId: 'wa.app-state.expansion-key-id@1',
  value: 'wa.app-state.expansion-value-mac@1',
  snapshot: 'wa.app-state.expansion-snapshot-mac@1',
  patch: 'wa.app-state.expansion-patch-mac@1',
  lt: 'wa.app-state.expansion-lthash-trace@1',
  authenticate: 'wa.app-state.expansion-authenticate-empty@1',
} as const;
export function appstateExpansionSuites({ contractTest }: API) {
  const tests: Record<
    'keys' | 'mac' | 'lthash' | 'snapshot' | 'patch',
    ReturnType<API['contractTest']>[]
  > = { keys: [], mac: [], lthash: [], snapshot: [], patch: [] };
  const add = (group: keyof typeof tests, id: string, run: (ctx: Context) => Promise<void>) =>
    tests[group].push(contractTest(`wa.app-state.expansion/${group}/${id}@1`, run));
  for (let seed = 1; seed <= 32; seed++)
    add('keys', `derive-${seed}`, async ({ subject, assert }) => {
      const key = generated(32, seed);
      assert.equal(await subject.invoke(operations.keys, { key: bytes(key) }), derive(key));
    });
  for (const size of [0, 1, 31, 32, 33, 63, 64, 65, 127, 128, 255, 256])
    add('keys', `index-${size}`, async ({ subject, assert }) => {
      const data = generated(size, size + 77);
      assert.bytesEqual(
        await subject.invoke(operations.index, { key: bytes(inputKey), index: bytes(data) }),
        hmac(inputKey, data),
      );
    });
  for (const device of [0, 1, 255, 256, 65535])
    for (const epoch of [0, 1, 65535, 65536, 4294967295])
      add('keys', `key-id-${device}-${epoch}`, async ({ subject, assert }) => {
        const id = Buffer.alloc(6);
        id.writeUInt16BE(device);
        id.writeUInt32BE(epoch, 2);
        assert.equal(await subject.invoke(operations.keyId, { keyId: bytes(id) }), {
          device,
          epoch,
          nextEpoch: epoch + 1,
        });
      });
  for (let size = 0; size < 6; size++)
    add('keys', `short-key-id-${size}`, async ({ subject, assert }) => {
      assert.equal(await subject.invoke(operations.keyId, { keyId: bytes(generated(size, 9)) }), {
        accepted: false,
        errorClass: 'range',
      });
    });
  for (const op of ['set', 'remove'] as const)
    for (const size of [0, 1, 31, 32, 254, 255, 256])
      for (const payload of [0, 1, 31, 32, 64])
        add('mac', `value-${op}-${size}-${payload}`, async ({ subject, assert }) => {
          const keyId = generated(size, 101),
            ciphertext = generated(payload, 102);
          assert.bytesEqual(
            await subject.invoke(operations.value, {
              key: bytes(inputKey),
              operation: op,
              keyId: bytes(keyId),
              ciphertext: bytes(ciphertext),
            }),
            valueMac(inputKey, op, keyId, ciphertext),
          );
        });
  for (const collection of collections)
    for (const version of versions)
      add('mac', `snapshot-${collection}-${version}`, async ({ subject, assert }) => {
        const hash = generated(128, 5);
        assert.bytesEqual(
          await subject.invoke(operations.snapshot, {
            key: bytes(inputKey),
            hash: bytes(hash),
            version,
            collection,
          }),
          snapshotMac(inputKey, hash, version, collection),
        );
      });
  for (const collection of collections)
    for (const version of [0, 1, 256, 4294967295])
      for (const count of [0, 1, 2, 3])
        add('mac', `patch-${collection}-${version}-${count}`, async ({ subject, assert }) => {
          const snapshot = generated(32, 6),
            values = Array.from({ length: count }, (_, i) => generated(32, i + 10));
          assert.bytesEqual(
            await subject.invoke(operations.patch, {
              key: bytes(inputKey),
              snapshot: bytes(snapshot),
              values: values.map(bytes),
              version,
              collection,
            }),
            patchMac(inputKey, snapshot, values, version, collection),
          );
        });
  // All words of length three over {add A, remove A, add B, remove B}; no sampled schedules.
  for (let word = 0; word < 64; word++)
    add('lthash', `trace-${word}`, async ({ subject, assert }) => {
      const base = generated(128, 80),
        a = generated(32, 81),
        b = generated(32, 82);
      let state = Buffer.from(base),
        n = word;
      const steps: Value[] = [],
        expected: Value[] = [];
      for (let i = 0; i < 3; i++, n = Math.floor(n / 4)) {
        const digit = n % 4,
          value = digit < 2 ? a : b,
          remove = digit % 2 === 1;
        const additions = remove ? [] : [value],
          removals = remove ? [value] : [];
        const before = Buffer.from(state);
        state = lt(state, additions, removals);
        steps.push({ add: additions.map(bytes), remove: removals.map(bytes) });
        expected.push({
          before: bytes(before),
          after: bytes(state),
          subtractResult: bytes(lt(before, [], removals)),
        });
      }
      assert.equal(await subject.invoke(operations.lt, { base: bytes(base), steps }), {
        steps: expected,
        baseAfter: bytes(base),
      });
    });
  for (const kind of ['snapshot', 'patch'] as const) {
    // Every bit of the authenticator, independently altered. Two 128-case shards per kind.
    for (let bit = 0; bit < 256; bit++)
      add(kind, `tamper-${bit}`, async ({ subject, assert }) => {
        const version = 1,
          collection = 'regular',
          snapshot = snapshotMac(inputKey, new Uint8Array(128), version, collection);
        const mac = Buffer.from(
          kind === 'snapshot' ? snapshot : patchMac(inputKey, snapshot, [], version, collection),
        );
        mac[bit >>> 3] = mac[bit >>> 3]! ^ (1 << (bit % 8));
        const actual = await subject.invoke(operations.authenticate, {
          kind,
          key: bytes(inputKey),
          keyId: bytes(Uint8Array.of(0, 1, 0, 0, 0, 1)),
          version,
          collection,
          snapshot: bytes(snapshot),
          mac: bytes(mac),
          keyMode: 'present',
        });
        assert.equal(actual, { accepted: false });
      });
    for (const collection of collections)
      for (const version of [0, 1, 256, 4294967295])
        for (const keyMode of ['present', 'missing', 'wrong'])
          add(kind, `auth-${collection}-${version}-${keyMode}`, async ({ subject, assert }) => {
            const snapshot = snapshotMac(inputKey, new Uint8Array(128), version, collection);
            const mac =
              kind === 'snapshot'
                ? snapshot
                : patchMac(inputKey, snapshot, [], version, collection);
            assert.equal(
              await subject.invoke(operations.authenticate, {
                kind,
                key: bytes(inputKey),
                keyId: bytes(Uint8Array.of(0, 1, 0, 0, 0, 1)),
                version,
                collection,
                snapshot: bytes(snapshot),
                mac: bytes(mac),
                keyMode,
              }),
              keyMode === 'present'
                ? {
                    accepted: true,
                    version: kind === 'snapshot' ? version : 0,
                    hash: bytes(new Uint8Array(128)),
                    mutationCount: 0,
                  }
                : { accepted: false },
            );
          });
  }
  return [
    { id: 'wa.app-state.expansion-keys-v1', version: 1, tests: tests.keys },
    { id: 'wa.app-state.expansion-mac-v1', version: 1, tests: tests.mac },
    { id: 'wa.app-state.expansion-lthash-v1', version: 1, tests: tests.lthash },
    ...(['snapshot', 'patch'] as const).flatMap((group) =>
      [0, 1].map((shard) => ({
        id: `wa.app-state.expansion-${group}-${shard}-v1`,
        version: 1,
        tests: tests[group].filter((_, i) => i % 2 === shard),
      })),
    ),
  ];
}
