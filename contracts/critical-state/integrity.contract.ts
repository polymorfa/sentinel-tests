// Versioned executable assertions; identical for every target. No target code or oracles cross the Subject boundary.
// HKDF: RFC 5869 Appendix A.1/A.3. GCM: NIST AES_GCM examples 1/2.
// LTHash expansion anchors independently calculated with RFC 5869 HKDF-SHA256,
// empty salt, info UTF-8 "WhatsApp Patch Integrity", L=128. Not a protocol security proof.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Context = {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
};
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
const hex = (value: string) => Uint8Array.from(value.match(/../g) ?? [], (v) => parseInt(v, 16));
const repeat = (byte: number, count: number) => new Uint8Array(count).fill(byte);
const expansions = [
  '4fa00dd372c1cba9ef14247423d1ba9f86ff3e15a42f01ea2a3e652df71ae0c27d65c542680d56ac52715dda5a796055b514c545c61fc730228ec3d31dab5f3d0a55f0bf1007f9e1a9a6b5bb87da1667bfaa1ae28c637e6789c9ed9ac3951680482b1040e815801416f90b5cd9c4538a4aead575ab5d776d5724b488f9977b1d',
  'fa29a23a1edb970a8db0b86d1ae94d4461209cbea2dae9dc39ef1ba696d7213042d167b5db383efd034591861867ae2746357ecee3bccd070b1110e0abb6f18c91d687194dd9f7ea2d474f815bed0adb07fd6256915d9bda410982dab7bc7e07f525caf02ef2bc7b9f8d7b70469ab8ada2fc32c2c718728f04d0d340a6a368a2',
  '0c4d5720c1af73f1b4cc2f6c354d8b7d4fe118511c697d628734edcb4906450a6374dda742fd63e067ee56bcc6cfda5eac029dd81e322d1db9aa535b47d09a2e87128fc6837128492be4da042c5da68c6627834cf5cfc6b3bc027169781cb7c2051c0a58ff674b9c7e3e68b795e9cd02e0cfd6c31c9954f239df383d3a99c07f',
].map(hex);
// Exact 64-lane Z/(2^16) model, not bytewise or big-endian addition.
function model(base: Uint8Array, add: number[], remove: number[]) {
  const output = base.slice();
  for (const [ids, sign] of [
    [remove, -1],
    [add, 1],
  ] as const)
    for (const index of ids)
      for (let lane = 0; lane < 128; lane += 2) {
        const old = output[lane]! + output[lane + 1]! * 256;
        const term = expansions[index]![lane]! + expansions[index]![lane + 1]! * 256;
        const next = (old + sign * term) & 65535;
        output[lane] = next & 255;
        output[lane + 1] = next >>> 8;
      }
  return output;
}
export function criticalStateIntegritySuite({ contractTest, bytes }: API) {
  const ikm = repeat(11, 22),
    salt = hex('000102030405060708090a0b0c'),
    info = hex('f0f1f2f3f4f5f6f7f8f9');
  const inputs = [repeat(0, 32), Uint8Array.from({ length: 32 }, (_, i) => i), repeat(255, 32)];
  const key = hex('feffe9928665731c6d6a8f9467308308'),
    iv = hex('cafebabefacedbaddecaf888');
  const plain = hex(
    'd9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b391aafd255',
  );
  const sealed = hex(
    '42831ec2217774244b7221b784d0d49ce3aa212f2c02a4e035c17e2329aca12e21d514b25466931c7d8f6a5aac84aa051ba30b396a0aac973d58e091473f59854d5c2af327cd64a62cf35abd2ba6fab4',
  );
  const h = (key: Uint8Array, nonce: Uint8Array, data: Uint8Array, aad = new Uint8Array()) => ({
    key: bytes(key),
    iv: bytes(nonce),
    data: bytes(data),
    aad: bytes(aad),
  });
  return {
    id: 'wa.critical-state-integrity',
    version: 1,
    tests: [
      contractTest('wa.crypto.hkdf-sha256/rfc5869-a1@1', async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.hkdf-sha256@1', {
            ikm: bytes(ikm),
            salt: bytes(salt),
            info: bytes(info),
            length: 42,
          }),
          hex(
            '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
          ),
        );
      }),
      contractTest('wa.crypto.hkdf-sha256/rfc5869-a3@1', async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.hkdf-sha256@1', {
            ikm: bytes(ikm),
            salt: bytes(new Uint8Array()),
            info: bytes(new Uint8Array()),
            length: 42,
          }),
          hex(
            '8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d9d201395faa4b61a96c8',
          ),
        );
      }),
      contractTest('wa.crypto.hkdf-sha256/zero-length@1', async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.hkdf-sha256@1', {
            ikm: bytes(ikm),
            salt: bytes(salt),
            info: bytes(info),
            length: 0,
          }),
          new Uint8Array(),
        );
      }),
      contractTest('wa.crypto.aes-gcm/nist-empty-encrypt@1', async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.aes-gcm-encrypt@1', h(key, iv, new Uint8Array())),
          hex('3247184b3c4f69a44dbcd22887bbb418'),
        );
      }),
      contractTest('wa.crypto.aes-gcm/nist-four-block-encrypt@1', async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.aes-gcm-encrypt@1', h(key, iv, plain)),
          sealed,
        );
      }),
      contractTest('wa.crypto.aes-gcm/nist-four-block-decrypt@1', async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.aes-gcm-decrypt@1', h(key, iv, sealed)),
          plain,
        );
      }),
      ...['ciphertext', 'tag', 'key', 'iv', 'aad', 'truncated-tag'].map((kind) =>
        contractTest(`wa.crypto.aes-gcm/reject-${kind}@1`, async ({ subject, assert }) => {
          const k = key.slice(),
            n = iv.slice(),
            c = sealed.slice();
          let aad = new Uint8Array();
          if (kind === 'ciphertext') c[0] = c[0]! ^ 1;
          if (kind === 'tag') c[c.length - 1] = c[c.length - 1]! ^ 1;
          if (kind === 'key') k[0] = k[0]! ^ 1;
          if (kind === 'iv') n[0] = n[0]! ^ 1;
          if (kind === 'aad') aad = Uint8Array.of(1);
          let rejected = false;
          try {
            await subject.invoke(
              'wa.crypto.aes-gcm-decrypt@1',
              h(k, n, kind === 'truncated-tag' ? c.slice(0, -1) : c, aad),
            );
          } catch (error) {
            if (
              !error ||
              typeof error !== 'object' ||
              !('status' in error) ||
              error.status !== 'operation-error'
            )
              throw error;
            rejected = true;
          }
          assert.equal(rejected, true);
          // An authentication failure must not poison a subsequent valid call.
          assert.bytesEqual(
            await subject.invoke('wa.crypto.aes-gcm-decrypt@1', h(key, iv, sealed)),
            plain,
          );
        }),
      ),
      ...[0, 1, 2].map((anchor) =>
        contractTest(
          `wa.app-state.lthash/independent-anchor-${anchor}@1`,
          async ({ subject, assert }) => {
            assert.bytesEqual(
              await subject.invoke('wa.app-state.lthash@1', {
                base: bytes(repeat(0, 128)),
                add: [bytes(inputs[anchor]!)],
                remove: [],
              }),
              expansions[anchor]!,
            );
          },
        ),
      ),
      ...[0, 1, 2, 3].map((length) =>
        contractTest(
          `wa.app-state.lthash/exhaustive-three-values-length-${length}@1`,
          async ({ subject, assert }) => {
            for (let encoded = 0; encoded < 3 ** length; encoded++) {
              let rest = encoded;
              const add: number[] = [];
              for (let digit = 0; digit < length; digit++) {
                add.push(rest % 3);
                rest = Math.floor(rest / 3);
              }
              const remove = add.slice().reverse();
              const base = repeat(255, 128);
              assert.bytesEqual(
                await subject.invoke('wa.app-state.lthash@1', {
                  base: bytes(base),
                  add: add.map((i) => bytes(inputs[i]!)),
                  remove: [],
                }),
                model(base, add, []),
              );
              assert.bytesEqual(
                await subject.invoke('wa.app-state.lthash@1', {
                  base: bytes(base),
                  add: add.map((i) => bytes(inputs[i]!)),
                  remove: remove.map((i) => bytes(inputs[i]!)),
                }),
                base,
              );
            }
          },
        ),
      ),
      contractTest('wa.app-state.lthash/subtract-wrap-and-order@1', async ({ subject, assert }) => {
        for (const base of [repeat(0, 128), repeat(255, 128)]) {
          const add = [2, 0, 1, 2],
            remove = [1, 0];
          assert.bytesEqual(
            await subject.invoke('wa.app-state.lthash@1', {
              base: bytes(base),
              add: add.map((i) => bytes(inputs[i]!)),
              remove: remove.map((i) => bytes(inputs[i]!)),
            }),
            model(base, add, remove),
          );
        }
      }),
    ],
  };
}
