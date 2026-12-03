import { createCipheriv, createHmac, createPublicKey, hkdfSync, verify } from 'node:crypto';

export const senderKeyHex = (value: string) => Uint8Array.from(Buffer.from(value, 'hex'));
const hex = (value: Uint8Array) => Buffer.from(value).toString('hex');
const concat = (...parts: Uint8Array[]) => Uint8Array.from(Buffer.concat(parts));
export const senderKeyPublished = {
  privateKey: senderKeyHex('c097248412e58bf05df487968205132794178e367637f5818f81e0e6ce73e865'),
  publicKey: senderKeyHex('05ab7e717d4a163b7d9a1d8071dfe9dcf8cdcd1cea3339b6356be84d887e322c64'),
  message: senderKeyHex('05edce9d9c415ca78cb7252e72c2c4a554d3eb29485a0e1d503118d1a82d99fb4a'),
  signature: senderKeyHex(
    '5de88ca9a89b4a115da79109c67c9c7464a3e4180274f1cb8c63c2984e286dfbede82deb9dcd9fae0bfbb821569b3d9001bd8130cd11d486cef047bd60b86e88',
  ),
  source:
    'https://github.com/signalapp/libsignal-protocol-c/blob/3a83a4f4ed2302ff6e68ab569c88793b50c22d28/tests/test_curve25519.c#L252',
  algorithm:
    'https://github.com/signalapp/libsignal-protocol-c/blob/3a83a4f4ed2302ff6e68ab569c88793b50c22d28/src/curve25519/ed25519/additions/curve_sigs.c',
} as const;
const prime = (1n << 255n) - 19n;
const mod = (value: bigint) => ((value % prime) + prime) % prime;
function power(base: bigint, exponent: bigint) {
  let value = 1n;
  for (let n = exponent, b = mod(base); n > 0n; n >>= 1n, b = mod(b * b))
    if (n & 1n) value = mod(value * b);
  return value;
}
/** Published legacy Signal sign-bit variant, independently converted then verified by the native Ed25519 provider. */
export function senderKeySignatureOracle(
  publicKey: Uint8Array,
  message: Uint8Array,
  signature: Uint8Array,
) {
  if (
    publicKey.length !== 33 ||
    publicKey[0] !== 5 ||
    signature.length !== 64 ||
    signature[63]! & 0x60
  )
    return false;
  const coordinate = publicKey.slice(1);
  coordinate[31] = coordinate[31]! & 0x7f;
  let u = 0n;
  for (let i = 31; i >= 0; i--) u = (u << 8n) | BigInt(coordinate[i]!);
  let y = mod((u - 1n) * power(u + 1n, prime - 2n));
  const encoded = new Uint8Array(32);
  for (let i = 0; i < 32; i++, y >>= 8n) encoded[i] = Number(y & 255n);
  encoded[31] = (encoded[31]! & 0x7f) | (signature[63]! & 0x80);
  const raw = signature.slice();
  raw[63] = raw[63]! & 0x7f;
  const key = createPublicKey({
    key: Buffer.from(concat(senderKeyHex('302a300506032b6570032100'), encoded)),
    format: 'der',
    type: 'spki',
  });
  return verify(null, message, key, raw);
}
export function senderKeyChainOracle(chainKey: Uint8Array) {
  const messageSeed = createHmac('sha256', chainKey).update(Uint8Array.of(1)).digest();
  return {
    next: Uint8Array.from(createHmac('sha256', chainKey).update(Uint8Array.of(2)).digest()),
    material: new Uint8Array(
      hkdfSync('sha256', messageSeed, new Uint8Array(0), Buffer.from('WhisperGroup'), 48),
    ),
  };
}
export function senderKeyCipherOracle(chainKey: Uint8Array, plaintext: Uint8Array, padding = true) {
  const derived = senderKeyChainOracle(chainKey);
  const cipher = createCipheriv(
    'aes-256-cbc',
    derived.material.subarray(16),
    derived.material.subarray(0, 16),
  );
  cipher.setAutoPadding(padding);
  return { ...derived, ciphertext: concat(cipher.update(plaintext), cipher.final()) };
}
/** These controls qualify this authored reference model, not a whole sender-key protocol implementation. */
export function qualifySenderKeyOracle() {
  const requireEqual = (actual: Uint8Array, expected: string, name: string) => {
    if (hex(actual) !== expected) throw Error('sender-key-oracle-KAT:' + name);
  };
  requireEqual(
    createHmac('sha256', new Uint8Array(20).fill(0x0b)).update('Hi There').digest(),
    'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
    'RFC4231-4.2',
  );
  requireEqual(
    new Uint8Array(
      hkdfSync(
        'sha256',
        new Uint8Array(22).fill(0x0b),
        senderKeyHex('000102030405060708090a0b0c'),
        senderKeyHex('f0f1f2f3f4f5f6f7f8f9'),
        42,
      ),
    ),
    '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865',
    'RFC5869-A.1',
  );
  const cipher = createCipheriv(
    'aes-256-cbc',
    senderKeyHex('603deb1015ca71be2b73aef0857d77811f352c073b6108d72d9810a30914dff4'),
    senderKeyHex('000102030405060708090a0b0c0d0e0f'),
  );
  cipher.setAutoPadding(false);
  requireEqual(
    concat(cipher.update(senderKeyHex('6bc1bee22e409f96e93d7e117393172a')), cipher.final()),
    'f58c4c04d6e5f1ba779eabfb5f7bfbd6',
    'NIST800-38A-F.2.5-block1',
  );
  const edKey = createPublicKey({
    key: Buffer.from(
      '302a300506032b6570032100d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a',
      'hex',
    ),
    format: 'der',
    type: 'spki',
  });
  if (
    !verify(
      null,
      new Uint8Array(0),
      edKey,
      senderKeyHex(
        'e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b',
      ),
    )
  )
    throw Error('sender-key-oracle-KAT:RFC8032-7.1');
  if (
    !senderKeySignatureOracle(
      senderKeyPublished.publicKey,
      senderKeyPublished.message,
      senderKeyPublished.signature,
    )
  )
    throw Error('sender-key-oracle-KAT:published-Signal-legacy-signature');
  for (let i = 0; i < 512; i++) {
    const signature = senderKeyPublished.signature.slice();
    signature[i >>> 3] = signature[i >>> 3]! ^ (1 << (i & 7));
    if (
      senderKeySignatureOracle(senderKeyPublished.publicKey, senderKeyPublished.message, signature)
    )
      throw Error('sender-key-oracle-mutation-control:' + i);
  }
  return {
    primitiveKnownAnswers: 5,
    signatureSingleBitControls: 512,
    wholeSenderKeyKnownAnswer: false,
  };
}

type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
type Dynamic = Record<string, any>;
const baseChain = Uint8Array.from({ length: 32 }, (_, i) => i + 1);
function advance(key: Uint8Array, count: number) {
  let out = key;
  for (let i = 0; i < count; i++)
    out = new Uint8Array(createHmac('sha256', out).update(Uint8Array.of(2)).digest());
  return out;
}
function varint(value: number) {
  const result = [];
  for (let n = BigInt(value); ; n >>= 7n) {
    const byte = Number(n & 127n);
    result.push(byte | (n > 127n ? 128 : 0));
    if (n <= 127n) return Uint8Array.from(result);
  }
}
const scalar = (field: number, value: number) => concat(varint(field * 8), varint(value));
const blob = (field: number, value: Uint8Array) =>
  concat(varint(field * 8 + 2), varint(value.length), value);
const messageBody = (iteration: number, ciphertext: Uint8Array, header = 0x33, keyId = 42) =>
  concat(Uint8Array.of(header), scalar(1, keyId), scalar(2, iteration), blob(3, ciphertext));
const portable = (value: any) => Uint8Array.from(Buffer.from(value.base64, 'base64'));
export const criticalSenderKeyScope = {
  version: 1,
  operations: [
    'wa.sender-key.verify-signature@1',
    'wa.sender-key.sign@1',
    'wa.sender-key.encrypt@1',
    'wa.sender-key.receive@1',
  ],
  oracle:
    'Published primitive/legacy-signature known answers qualify independently authored HMAC/HKDF/AES and signature conversion models. Group chain/ciphertext answers are reference-model evidence, not a published whole sender-key KAT.',
  finiteDomains: {
    publishedSignatureBackgrounds: 1,
    exhaustiveSignatureSingleBitMutations: 512,
    headerHighNibbleValues: 16,
    headerLowNibbleValues: 16,
    threeMessageReceiveOrders: 6,
    plaintextGeneratorSeed: '0x517e12b',
    generatedPayloads: 32,
    futureBoundary: [2000, 2001],
    maxMessagesPerInvocation: 32,
    maxInputFrameBytes: 256000,
  },
  properties: [
    'Published legacy signature and all512 one-bit controls.',
    'Modelled exact unsigned wire/ciphertext and independently verified real signatures with real signing RNG.',
    'In-order/out-of-order/skipped consumption/replay/future/failure-recovery logical state.',
    'Authenticated invalid padding and block alignment reject without panic/state advance.',
    'Canonical original header/schema compatibility requirements retain visible library policy differences.',
  ],
  gaps: [
    'Original core functional state and native SQLStore observations are distinct boundaries; original durable caller publication is unqualified.',
    'Sender-key distribution protobuf is unsigned; pairwise authenticated transport/identity binding is outside this suite.',
    'Original derives50 message-key bytes and consumes48; Go derives48. Full raw representations are not equated.',
    'Gate/configuration/raw input domains, every counter/key/session/rotation/schedule, entropy/constant-time and universal cryptographic guarantees remain unqualified.',
    'Noncanonical signature/subgroup/cofactor acceptance can differ by primitive provider; this suite does not close those domains.',
  ],
} as const;
export function criticalSenderKeySuite({ contractTest, bytes }: API) {
  qualifySenderKeyOracle();
  const key = (iteration = 0, chain: Uint8Array = baseChain) => ({
    keyId: 42,
    iteration,
    chainKey: bytes(chain),
    privateKey: bytes(senderKeyPublished.privateKey),
    publicKey: bytes(senderKeyPublished.publicKey),
  });
  const state = (counter: number, unusedCounters: number[] = []) => ({
    keyId: 42,
    counter,
    chainKey: bytes(advance(baseChain, counter)),
    publicKey: bytes(senderKeyPublished.publicKey),
    unusedCounters,
  });
  const fixtureTexts = [
    new Uint8Array(0),
    new TextEncoder().encode('owned sender-key plaintext one'),
    Uint8Array.from({ length: 47 }, (_, i) => i ^ 0xa5),
  ];
  const publish = async (
    context: Context,
    texts: Uint8Array[] = fixtureTexts,
    iteration = 0,
    chain: Uint8Array = baseChain,
  ) => {
    const result = (await context.subject.invoke('wa.sender-key.encrypt@1', {
      key: key(iteration, chain),
      messages: texts.map(bytes),
    })) as Dynamic;
    context.assert.bytesEqual(
      result.distribution,
      concat(
        Uint8Array.of(0x33),
        scalar(1, 42),
        scalar(2, iteration),
        blob(3, chain),
        blob(4, senderKeyPublished.publicKey),
      ),
    );
    context.assert.equal(result.messages.length, texts.length);
    let current = chain;
    for (let i = 0; i < texts.length; i++) {
      const model = senderKeyCipherOracle(current, texts[i]!);
      current = model.next;
      const wire = portable(result.messages[i]);
      context.assert.bytesEqual(
        bytes(wire.subarray(0, -64)),
        messageBody(iteration + i, model.ciphertext),
      );
      context.assert.equal(
        senderKeySignatureOracle(
          senderKeyPublished.publicKey,
          wire.subarray(0, -64),
          wire.subarray(-64),
        ),
        true,
      );
    }
    context.assert.equal(result.state, {
      keyId: 42,
      counter: iteration + texts.length,
      chainKey: bytes(current),
      publicKey: bytes(senderKeyPublished.publicKey),
      unusedCounters: [],
    });
    return result;
  };
  const signed = async (context: Context, body: Uint8Array) => {
    const signatures = (await context.subject.invoke('wa.sender-key.sign@1', {
      key: key(),
      messages: [bytes(body)],
    })) as Value[];
    const signature = portable(signatures[0]);
    context.assert.equal(
      senderKeySignatureOracle(senderKeyPublished.publicKey, body, signature),
      true,
    );
    return bytes(concat(body, signature));
  };
  const receive = (context: Context, distribution: Value | null, messages: Value[]) =>
    context.subject.invoke('wa.sender-key.receive@1', {
      distribution,
      messages,
    }) as Promise<Dynamic>;
  const checkOrder = (context: Context, result: Dynamic, order: number[], texts: Uint8Array[]) => {
    let counter = 0;
    const unused = new Set<number>();
    context.assert.equal(result.initial, state(0));
    context.assert.equal(result.steps.length, order.length);
    for (let i = 0; i < order.length; i++) {
      const index = order[i]!,
        replay = index < counter && !unused.has(index),
        step = result.steps[i];
      if (replay) context.assert.equal(step.status, 'rejected');
      else {
        if (index >= counter) {
          for (let n = counter; n < index; n++) unused.add(n);
          counter = index + 1;
        } else unused.delete(index);
        context.assert.equal(step.status, 'accepted');
        context.assert.bytesEqual(step.plaintext, texts[index]!);
      }
      context.assert.equal(
        step.after,
        state(
          counter,
          [...unused].sort((a, b) => a - b),
        ),
      );
    }
    context.assert.equal(
      result.state,
      state(
        counter,
        [...unused].sort((a, b) => a - b),
      ),
    );
  };
  const tests = [
    contractTest(
      'wa.sender-key/legacy-signature-published-and-all512-bit-controls@1',
      async ({ subject, assert }) => {
        const signatures = [senderKeyPublished.signature];
        for (let bit = 0; bit < 512; bit++) {
          const changed = senderKeyPublished.signature.slice();
          changed[bit >>> 3] = changed[bit >>> 3]! ^ (1 << (bit & 7));
          signatures.push(changed);
        }
        assert.equal(
          await subject.invoke('wa.sender-key.verify-signature@1', {
            checks: signatures.map((signature) => ({
              publicKey: bytes(senderKeyPublished.publicKey),
              message: bytes(senderKeyPublished.message),
              signature: bytes(signature),
            })),
          }),
          signatures.map((_, i) => i === 0),
        );
      },
    ),
    contractTest(
      'wa.sender-key/modelled-wire-chain-cipher-and-native-signatures@1',
      async (context) => {
        await publish(context);
      },
    ),
    contractTest('wa.sender-key/deterministic32-payload-model-seed-517e12b@1', async (context) => {
      let seed = 0x517e12b;
      const next = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0);
      const texts = Array.from({ length: 32 }, () =>
        Uint8Array.from({ length: next() % 128 }, () => next() & 255),
      );
      await publish(context, texts);
    }),
    contractTest('wa.sender-key/all6-orders-of-three-authenticated-messages@1', async (context) => {
      const publication = await publish(context);
      for (const order of [
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0],
      ])
        checkOrder(
          context,
          await receive(
            context,
            publication.distribution,
            order.map((i) => publication.messages[i]),
          ),
          order,
          fixtureTexts,
        );
    }),
    contractTest(
      'wa.sender-key/skipped-key-consumed-once-and-replay-recovers@1',
      async (context) => {
        const publication = await publish(context);
        const order = [2, 0, 0, 1];
        checkOrder(
          context,
          await receive(
            context,
            publication.distribution,
            order.map((i) => publication.messages[i]),
          ),
          order,
          fixtureTexts,
        );
      },
    ),
    contractTest(
      'wa.sender-key/signature-tamper-no-advance-and-valid-recovery@1',
      async (context) => {
        const publication = await publish(context);
        const bad = portable(publication.messages[0]);
        bad[bad.length - 64] = bad[bad.length - 64]! ^ 1;
        const result = await receive(context, publication.distribution, [
          bytes(bad),
          publication.messages[0],
        ]);
        context.assert.equal(result.steps[0].status, 'rejected');
        context.assert.equal(result.steps[0].after, state(0));
        context.assert.equal(result.steps[1].status, 'accepted');
        context.assert.bytesEqual(result.steps[1].plaintext, fixtureTexts[0]!);
        context.assert.equal(result.steps[1].after, state(1));
      },
    ),
    contractTest('wa.sender-key/no-session-rejects-authenticated-message@1', async (context) => {
      const publication = await publish(context);
      const result = await receive(context, null, [publication.messages[0]]);
      context.assert.equal(result.steps[0].status, 'rejected');
      context.assert.equal(result.steps[0].after, result.initial);
    }),
    contractTest('wa.sender-key/unknown-key-id-no-advance-and-recovery@1', async (context) => {
      const publication = await publish(context);
      const ciphertext = senderKeyCipherOracle(baseChain, fixtureTexts[0]!).ciphertext;
      const bad = await signed(context, messageBody(0, ciphertext, 0x33, 43));
      const result = await receive(context, publication.distribution, [
        bad,
        publication.messages[0],
      ]);
      context.assert.equal(result.steps[0].status, 'rejected');
      context.assert.equal(result.steps[0].after, state(0));
      context.assert.equal(result.steps[1].status, 'accepted');
      context.assert.equal(result.steps[1].after, state(1));
    }),
    contractTest('wa.sender-key/future2001-rejects-without-state-advance@1', async (context) => {
      const publication = await publish(context),
        future = await publish(context, [fixtureTexts[1]!], 2001, advance(baseChain, 2001));
      const result = await receive(context, publication.distribution, [
        future.messages[0],
        publication.messages[0],
      ]);
      context.assert.equal(result.steps[0].status, 'rejected');
      context.assert.equal(result.steps[0].after, state(0));
      context.assert.equal(result.steps[1].status, 'accepted');
      context.assert.equal(result.steps[1].after, state(1));
    }),
    contractTest('wa.sender-key/future2000-boundary-and-late-key-once@1', async (context) => {
      const publication = await publish(context),
        future = await publish(context, [fixtureTexts[1]!], 2000, advance(baseChain, 2000));
      const result = await receive(context, publication.distribution, [
        future.messages[0],
        publication.messages[0],
        publication.messages[0],
      ]);
      context.assert.equal(result.steps[0].status, 'accepted');
      context.assert.bytesEqual(result.steps[0].plaintext, fixtureTexts[1]!);
      context.assert.equal(
        result.steps[0].after,
        state(
          2001,
          Array.from({ length: 2000 }, (_, i) => i),
        ),
      );
      context.assert.equal(result.steps[1].status, 'accepted');
      context.assert.equal(
        result.steps[1].after,
        state(
          2001,
          Array.from({ length: 1999 }, (_, i) => i + 1),
        ),
      );
      context.assert.equal(result.steps[2].status, 'rejected');
      context.assert.equal(result.steps[2].after, result.steps[1].after);
    }),
    contractTest(
      'wa.sender-key/requires-signed-unknown-protobuf-field-preservation@1',
      async (context) => {
        const publication = await publish(context),
          raw = portable(publication.messages[0]);
        const wire = await signed(context, concat(raw.subarray(0, -64), scalar(99, 1)));
        const result = await receive(context, publication.distribution, [wire]);
        context.assert.equal(result.steps[0].status, 'accepted');
        context.assert.bytesEqual(result.steps[0].plaintext, fixtureTexts[0]!);
        context.assert.equal(result.steps[0].after, state(1));
      },
    ),
  ];
  for (const [name, rawPlaintext] of [
    ['zero-padding-byte', concat(new Uint8Array(15).fill(0x41), Uint8Array.of(0))],
    ['inconsistent-padding-bytes', concat(new Uint8Array(15).fill(0x41), Uint8Array.of(2))],
    ['padding-length-over-block', new Uint8Array(32).fill(17)],
  ] as const)
    tests.push(
      contractTest(
        `wa.sender-key/authenticated-${name}-reject-no-advance-recovery@1`,
        async (context) => {
          const publication = await publish(context),
            malformedCiphertext = senderKeyCipherOracle(baseChain, rawPlaintext, false).ciphertext;
          const wire = await signed(context, messageBody(0, malformedCiphertext));
          const result = await receive(context, publication.distribution, [
            wire,
            publication.messages[0],
          ]);
          context.assert.equal(result.steps[0].status, 'rejected');
          context.assert.equal(result.steps[0].after, state(0));
          context.assert.equal(result.steps[1].status, 'accepted');
          context.assert.bytesEqual(result.steps[1].plaintext, fixtureTexts[0]!);
          context.assert.equal(result.steps[1].after, state(1));
        },
      ),
    );
  tests.push(
    contractTest(
      'wa.sender-key/authenticated-unaligned-cipher-reject-without-panic@1',
      async (context) => {
        const publication = await publish(context),
          malformed = concat(
            senderKeyCipherOracle(baseChain, fixtureTexts[0]!).ciphertext,
            Uint8Array.of(0),
          );
        const wire = await signed(context, messageBody(0, malformed));
        const result = await receive(context, publication.distribution, [
          wire,
          publication.messages[0],
        ]);
        context.assert.equal(result.steps[0].status, 'rejected');
        context.assert.equal(result.steps[0].after, state(0));
        context.assert.equal(result.steps[1].status, 'accepted');
        context.assert.equal(result.steps[1].after, state(1));
      },
    ),
  );
  for (let nibble = 0; nibble < 16; nibble++) {
    tests.push(
      contractTest(
        `wa.sender-key/requires-current-version-high-nibble-${nibble}@1`,
        async (context) => {
          const publication = await publish(context),
            raw = portable(publication.messages[0]);
          raw[0] = (nibble << 4) | 3;
          const wire = await signed(context, raw.subarray(0, -64)),
            result = await receive(context, publication.distribution, [wire]);
          context.assert.equal(result.steps[0].status, nibble === 3 ? 'accepted' : 'rejected');
          context.assert.equal(result.steps[0].after, state(nibble === 3 ? 1 : 0));
        },
      ),
    );
    tests.push(
      contractTest(
        `wa.sender-key/requires-authenticated-low-nibble-${nibble}-preservation@1`,
        async (context) => {
          const publication = await publish(context),
            raw = portable(publication.messages[0]);
          raw[0] = 0x30 | nibble;
          const wire = await signed(context, raw.subarray(0, -64)),
            result = await receive(context, publication.distribution, [wire]);
          context.assert.equal(result.steps[0].status, 'accepted');
          context.assert.bytesEqual(result.steps[0].plaintext, fixtureTexts[0]!);
          context.assert.equal(result.steps[0].after, state(1));
        },
      ),
    );
  }
  return { id: 'wa.sender-key.group-session', version: 1, tests };
}
