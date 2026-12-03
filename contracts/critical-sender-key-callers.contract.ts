import { createCipheriv, createHmac, hkdfSync } from 'node:crypto';
import {
  senderKeyHex,
  senderKeyPublished,
  senderKeyCipherOracle,
  senderKeySignatureOracle,
  qualifySenderKeyOracle,
} from './critical-sender-key.contract.ts';
type V = null | boolean | string | number | V[] | { [key: string]: V };
type Dynamic = Record<string, any>;
interface API {
  contractTest(
    id: string,
    run: (c: {
      subject: { invoke(operation: string, input: V): Promise<V> };
      assert: { equal(a: unknown, b: V): void };
    }) => Promise<void>,
  ): any;
  bytes(v: Uint8Array): V;
}
const hex = (v: Uint8Array) => Buffer.from(v).toString('hex');
const concat = (...v: Uint8Array[]) => Uint8Array.from(Buffer.concat(v));
const key = senderKeyHex('603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4'),
  iv = senderKeyHex('000102030405060708090a0b0c0d0e0f');
function encrypt(k: Uint8Array, v: Uint8Array, p: Uint8Array, pad = false) {
  const c = createCipheriv('aes-256-cbc', k, v);
  c.setAutoPadding(pad);
  return concat(c.update(p), c.final());
}
const alice = senderKeyHex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a');
const bob = senderKeyHex('05de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f');
const shared = senderKeyHex('4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742');
const material = new Uint8Array(
  hkdfSync('sha256', shared, new Uint8Array(), Buffer.from('Mixin Provisioning Message'), 64),
);
function provision(ciphertext: Uint8Array) {
  const body = concat(Uint8Array.of(1), iv, ciphertext);
  return {
    kind: 'provision-decrypt',
    privateBase64: Buffer.from(alice).toString('base64'),
    envelopeBase64: Buffer.from(
      JSON.stringify({
        public_key: Buffer.from(bob).toString('base64'),
        body: Buffer.from(
          concat(body, createHmac('sha256', material.subarray(32)).update(body).digest()),
        ).toString('base64'),
      }),
    ).toString('base64'),
  };
}
export const criticalSenderKeyCallerScope = {
  version: 1,
  operation: 'libsignal.sender-key-affected-callers@1',
  domains: {
    allLastPaddingBytes: 256,
    validPaddingLengths: 16,
    ivLengths: [0, 1, 15, 16, 17],
    ciphertextLengths: [0, 1, 15, 16, 17, 31, 32, 33],
    aliasMutations: [
      'none',
      'ciphertext',
      'source-buffer',
      'source-signature',
      'returned-preimage',
    ],
  },
  oracle:
    'Published primitive answers plus independently composed CBC/Provisioning fixtures using published RFC7748 shared secret; real target signing and public GroupCipher/SQLStore for alias controls.',
  gaps: [
    'Provisioning envelope/header/key parsing malformed domains outside this CBC patch are not qualified.',
    'Serialize/SignedSerialize emission remains canonical; no received unknown-field roundtrip guarantee.',
    'JSON/custom serializers and concurrent caller mutation remain unqualified.',
    'Original WA provisioning equivalence is not claimed; this is dependency-specific affected-caller verification.',
  ],
};
export function criticalSenderKeyCallerSuite({ contractTest, bytes }: API) {
  qualifySenderKeyOracle();
  const call = async (c: any, cases: V[]) =>
    ((await c.subject.invoke(criticalSenderKeyCallerScope.operation, { cases })) as Dynamic)
      .observations as Dynamic[];
  const rows: { input: V; accepted: boolean; plain?: string }[] = [];
  for (let last = 0; last < 256; last++) {
    const p = new Uint8Array(16).fill(16);
    p[15] = last;
    rows.push({
      input: {
        kind: 'cbc-decrypt',
        ivHex: hex(iv),
        keyHex: hex(key),
        bytesHex: hex(encrypt(key, iv, p)),
      },
      accepted: last === 1 || last === 16,
      ...(last === 1 ? { plain: hex(p.subarray(0, 15)) } : last === 16 ? { plain: '' } : {}),
    });
  }
  for (let pad = 1; pad <= 16; pad++) {
    const plain = Uint8Array.from({ length: 16 - pad }, (_, i) => i ^ 0xa5);
    rows.push({
      input: {
        kind: 'cbc-decrypt',
        ivHex: hex(iv),
        keyHex: hex(key),
        bytesHex: hex(encrypt(key, iv, plain, true)),
      },
      accepted: true,
      plain: hex(plain),
    });
  }
  for (const length of [0, 1, 15, 17, 31, 33])
    rows.push({
      input: {
        kind: 'cbc-decrypt',
        ivHex: hex(iv),
        keyHex: hex(key),
        bytesHex: hex(new Uint8Array(length)),
      },
      accepted: false,
    });
  for (const length of [0, 1, 15, 17])
    for (const kind of ['cbc-decrypt', 'cbc-encrypt'])
      rows.push({
        input: {
          kind,
          ivHex: hex(new Uint8Array(length)),
          keyHex: hex(key),
          bytesHex: hex(encrypt(key, iv, new Uint8Array(), true)),
        },
        accepted: false,
      });
  const emptyCipher = encrypt(key, iv, new Uint8Array(), true);
  rows.push({
    input: { kind: 'cbc-decrypt', keyHex: hex(key), bytesHex: hex(concat(iv, emptyCipher)) },
    accepted: true,
    plain: '',
  });
  rows.push({
    input: { kind: 'cbc-decrypt', keyHex: hex(key), bytesHex: hex(iv) },
    accepted: false,
  });
  const publishedPlain = senderKeyHex('6bc1bee22e409f96e93d7e117393172a');
  const paddedPublished = encrypt(key, iv, publishedPlain, true);
  rows.push({
    input: {
      kind: 'cbc-decrypt',
      ivHex: hex(iv),
      keyHex: hex(key),
      bytesHex: hex(paddedPublished),
    },
    accepted: true,
    plain: hex(publishedPlain),
  });
  rows.push({
    input: { kind: 'cbc-encrypt', ivHex: hex(iv), keyHex: hex(key), bytesHex: hex(publishedPlain) },
    accepted: true,
    plain: hex(paddedPublished),
  });
  return {
    id: 'libsignal.sender-key-affected-callers',
    version: 1,
    tests: [
      contractTest(
        'libsignal.cbc/all256-last-padding-bytes-valid16-lengths-and-framing@1',
        async (c) => {
          const observed = await call(
            c,
            rows.map((r) => r.input),
          );
          c.assert.equal(observed.length, rows.length);
          for (let i = 0; i < rows.length; i++) {
            c.assert.equal(observed[i]!.status, 'observed');
            c.assert.equal(observed[i]!.infrastructureError ?? null, null);
            c.assert.equal(observed[i]!.accepted, rows[i]!.accepted);
            if (rows[i]!.accepted) c.assert.equal(observed[i]!.bytesHex, rows[i]!.plain!);
          }
        },
      ),
      contractTest(
        'libsignal.provision/real-ecdh-hkdf-hmac-cbc-and-authenticated-malformed-ciphertext@1',
        async (c) => {
          const plain = new TextEncoder().encode('owned provisioning caller observation');
          const invalid = new Uint8Array(16).fill(0);
          const inputs = [
            provision(encrypt(material.subarray(0, 32), iv, plain, true)),
            provision(encrypt(material.subarray(0, 32), iv, invalid)),
            provision(new Uint8Array(17)),
          ];
          const observed = await call(c, inputs);
          c.assert.equal(observed.length, 3);
          for (const item of observed) {
            c.assert.equal(item.status, 'observed');
            c.assert.equal(item.infrastructureError ?? null, null);
          }
          c.assert.equal(observed[0]!.accepted, true);
          c.assert.equal(observed[0]!.bytesHex, hex(plain));
          c.assert.equal(observed[1]!.accepted, false);
          c.assert.equal(observed[2]!.accepted, false);
        },
      ),
      contractTest(
        'libsignal.sender-key/raw-preimage-cache-is-bound-to-current-ciphertext-and-copied@1',
        async (c) => {
          const chain = Uint8Array.from({ length: 32 }, (_, i) => i + 1),
            cipher = senderKeyCipherOracle(chain, new Uint8Array());
          const body = concat(
            Uint8Array.of(0x30, 8, 42, 16, 0, 26, cipher.ciphertext.length),
            cipher.ciphertext,
            Uint8Array.of(0x98, 6, 1),
          );
          const signatures = (await c.subject.invoke('wa.sender-key.sign@1', {
            key: {
              keyId: 42,
              iteration: 0,
              chainKey: bytes(chain),
              privateKey: bytes(senderKeyPublished.privateKey),
              publicKey: bytes(senderKeyPublished.publicKey),
            },
            messages: [bytes(body)],
          })) as Dynamic[];
          const signature = Uint8Array.from(Buffer.from(signatures[0]!.base64, 'base64'));
          c.assert.equal(
            senderKeySignatureOracle(senderKeyPublished.publicKey, body, signature),
            true,
          );
          const wire = concat(body, signature),
            distribution = concat(
              Uint8Array.of(0x33, 8, 42, 16, 0, 26, 32),
              chain,
              Uint8Array.of(34, 33),
              senderKeyPublished.publicKey,
            );
          const mutations = [
            'none',
            'ciphertext',
            'source-buffer',
            'source-signature',
            'returned-preimage',
          ];
          const observed = await call(
            c,
            mutations.map((mutation) => ({
              kind: 'received-signature',
              mutation,
              bytesHex: hex(wire),
              publicHex: hex(senderKeyPublished.publicKey),
              distributionHex: hex(distribution),
            })),
          );
          c.assert.equal(observed.length, mutations.length);
          for (let i = 0; i < mutations.length; i++) {
            const item = observed[i]!,
              accept = mutations[i] !== 'ciphertext' && mutations[i] !== 'source-signature';
            c.assert.equal(item.status, 'observed');
            c.assert.equal(item.infrastructureError ?? null, null);
            c.assert.equal(item.verified, accept);
            c.assert.equal(item.groupAccepted, accept);
            c.assert.equal(item.hashAfter, item.hashCold);
            c.assert.equal(item.stateAfter, item.stateCold);
            if (accept) {
              c.assert.equal(item.plaintextHex, '');
              c.assert.equal(item.stateAfter.counter, 1);
            } else {
              c.assert.equal(item.hashBefore, item.hashAfter);
              c.assert.equal(item.stateBefore, item.stateAfter);
            }
          }
        },
      ),
    ],
  };
}
