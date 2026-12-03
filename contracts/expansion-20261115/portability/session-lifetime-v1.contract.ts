// Shared executable session-lifetime assertions over existing Subject operations.
// Oracles: raw WAP framing rules (tag/key/value strings that are never tokens or packed forms),
// RFC 7748 literal known answers and an independent OpenSSL X25519 computation. No target output
// is used as an expected value. Within-session properties are meaningful only when the binding
// keeps one native realm or process for the whole session; receipts record the process model.
import { createPrivateKey, createPublicKey, diffieHellman, createHash } from 'node:crypto';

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

export const sessionLifetimeNodeScope = {
  id: 'wa.portability.session-lifetime.node-v1',
  version: 1,
  operations: ['wa.node.encode@1', 'wa.node.decode@1'],
  seed: 0x5e55100,
  orders: 6,
  properties: [
    'Six seeded orders of one fixed encode/decode multiset each match raw-framing known answers in one session.',
    'After each of seven malformed decodes is rejected as an operation error, the same session still encodes and decodes correctly.',
    'Repeated identical encode and decode invocations return identical known answers.',
    'Exactly 64 invocations, the reference per-connection budget, succeed with distinct payload lengths.',
    'Alternating content presence (null, empty, one zero byte, 256 bytes) and attribute presence never carries into the next node.',
  ],
  gaps: [
    'Raw string framing only; dictionary tokens, nibble/hex packing and JIDs are covered by their owning wire suites.',
    'A binding that launches one container per invocation passes within-session checks vacuously; the receipt process model decides meaning.',
    'Concurrency, cancellation mid-invocation and cross-session caches are outside this profile.',
  ],
} as const;

export const sessionLifetimeCurveScope = {
  id: 'wa.portability.session-lifetime.curve-v1',
  version: 1,
  operations: ['wa.crypto.x25519-public@1', 'wa.crypto.x25519-agreement@1'],
  seed: 0xc0ffee25,
  orders: 6,
  generatedPairs: 12,
  properties: [
    'Six seeded orders of RFC 7748 public/agreement/section-5.2 invocations match literal answers in one session.',
    'Repeated identical invocations return identical literal answers.',
    'Exactly 64 invocations succeed within one session.',
    'Wrong-length private keys (0, 31, 33 bytes) are rejected as operation errors and the session then recovers.',
    'Twelve seeded scalar pairs match OpenSSL public keys and shared secrets, and agreement commutes, in one session.',
  ],
  gaps: [
    'Wrong-length policy follows the RFC 7748 fixed 32-byte definition; adapters with fixed-size native types report BindingUnavailable instead.',
    'Generated scalars are pseudorandom samples, not an exhaustive scalar domain; no constant-time or security claim.',
    'Low-order and noncanonical coordinates are covered by wa.critical-curve, not repeated here.',
  ],
} as const;

const encoder = new TextEncoder();
const hex = (value: string) =>
  Uint8Array.from(value.match(/../g) ?? [], (pair) => parseInt(pair, 16));
/** Expected-rejection helper: only an observed operation error counts. */
async function rejected(run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    if (
      !error ||
      typeof error !== 'object' ||
      !('status' in error) ||
      error.status !== 'operation-error'
    )
      throw error;
    return true;
  }
  return false;
}
function xorshift(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}
function shuffled<T>(items: T[], next: () => number) {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function sessionLifetimeNodeSuite({ contractTest, bytes }: API) {
  const raw = (value: Uint8Array) => {
    const n = value.length;
    const prefix =
      n < 256 ? [252, n] : n < 1048576 ? [253, (n >>> 16) & 255, (n >>> 8) & 255, n & 255] : null;
    if (!prefix) throw RangeError('authored payload too large');
    return [...prefix, ...value];
  };
  /** Raw framing oracle: tag q, optional key zq and λ-prefixed raw values; never tokens or packed. */
  function wire(value: string | null, content: Uint8Array | null) {
    if (value !== null && !value.startsWith('λ')) throw Error('authored raw-value rule');
    const size = 1 + (value === null ? 0 : 2) + (content === null ? 0 : 1);
    return Uint8Array.from([
      0,
      248,
      size,
      252,
      1,
      113,
      ...(value === null ? [] : [252, 2, 122, 113, ...raw(encoder.encode(value))]),
      ...(content === null ? [] : raw(content)),
    ]);
  }
  const node = (value: string | null, content: Uint8Array | null): Value => ({
    tag: 'q',
    attrs: value === null ? [] : [['zq', value]],
    content: content === null ? null : bytes(content),
  });
  const payload = (n: number, salt: number) =>
    Uint8Array.from({ length: n }, (_, i) => (i * 29 + salt) & 255);
  type Step = { kind: 'encode' | 'decode'; value: string | null; content: Uint8Array | null };
  async function check(context: Context, step: Step) {
    const { subject, assert } = context;
    if (step.kind === 'encode')
      assert.bytesEqual(
        await subject.invoke('wa.node.encode@1', { node: node(step.value, step.content) }),
        wire(step.value, step.content),
      );
    else
      assert.equal(
        await subject.invoke('wa.node.decode@1', { bytes: bytes(wire(step.value, step.content)) }),
        node(step.value, step.content),
      );
  }
  const multiset: Step[] = [
    { kind: 'encode', value: null, content: null },
    { kind: 'encode', value: 'λa', content: null },
    { kind: 'encode', value: null, content: payload(10, 1) },
    { kind: 'encode', value: 'λb', content: new Uint8Array(0) },
    { kind: 'decode', value: null, content: Uint8Array.from([255]) },
    { kind: 'decode', value: 'λc', content: payload(300, 2) },
    { kind: 'decode', value: 'λ', content: null },
    { kind: 'decode', value: null, content: new Uint8Array(0) },
  ];
  const tests = [];
  const next = xorshift(sessionLifetimeNodeScope.seed);
  for (let order = 0; order < sessionLifetimeNodeScope.orders; order++) {
    const steps = shuffled(multiset, next);
    tests.push(
      contractTest(
        `wa.portability.session-lifetime.node/interleaved-order-${order}@1`,
        async (context) => {
          for (const step of steps) await check(context, step);
        },
      ),
    );
  }
  const complete = [0, 248, 2, 252, 1, 113, 252, 3, 0, 128, 255];
  const malformed: { name: string; wire: number[] }[] = [
    { name: 'truncated-1', wire: complete.slice(0, 1) },
    { name: 'truncated-3', wire: complete.slice(0, 3) },
    { name: 'truncated-6', wire: complete.slice(0, 6) },
    { name: 'truncated-10', wire: complete.slice(0, 10) },
    { name: 'invalid-list-type', wire: [0, 250, 1] },
    { name: 'null-tag', wire: [0, 248, 1, 0] },
    { name: 'oversized-content', wire: [0, 248, 2, 252, 1, 113, 254, 255, 255, 255, 255] },
  ];
  for (const { name, wire: bad } of malformed)
    tests.push(
      contractTest(
        `wa.portability.session-lifetime.node/recover-after-${name}@1`,
        async (context) => {
          const reject = () =>
            context.subject.invoke('wa.node.decode@1', { bytes: bytes(Uint8Array.from(bad)) });
          await check(context, { kind: 'decode', value: 'λr', content: payload(5, 9) });
          context.assert.equal(await rejected(reject), true);
          await check(context, { kind: 'encode', value: 'λs', content: payload(7, 3) });
          await check(context, { kind: 'decode', value: 'λs', content: payload(7, 3) });
          context.assert.equal(await rejected(reject), true);
          await check(context, { kind: 'decode', value: null, content: Uint8Array.from(complete) });
        },
      ),
    );
  tests.push(
    contractTest('wa.portability.session-lifetime.node/repeat-stability@1', async (context) => {
      for (let round = 0; round < 3; round++) {
        await check(context, multiset[2]!);
        await check(context, multiset[5]!);
      }
    }),
  );
  tests.push(
    contractTest('wa.portability.session-lifetime.node/full-64-invocations@1', async (context) => {
      for (let n = 0; n < 32; n++) {
        await check(context, { kind: 'encode', value: null, content: payload(n, n) });
        await check(context, { kind: 'decode', value: 'λn', content: payload(n, n + 1) });
      }
    }),
  );
  const contents = [null, new Uint8Array(0), Uint8Array.from([0]), payload(256, 4)];
  tests.push(
    contractTest(
      'wa.portability.session-lifetime.node/content-presence-alternation@1',
      async (context) => {
        for (let i = 0; i < 12; i++)
          await check(context, { kind: 'encode', value: null, content: contents[i % 4]! });
        for (let i = 11; i >= 0; i--)
          await check(context, { kind: 'decode', value: null, content: contents[i % 4]! });
      },
    ),
  );
  tests.push(
    contractTest(
      'wa.portability.session-lifetime.node/attribute-presence-alternation@1',
      async (context) => {
        for (let i = 0; i < 8; i++) {
          const value = i % 2 ? null : `λ${i}`;
          await check(context, { kind: 'encode', value, content: i % 3 ? null : payload(2, i) });
          await check(context, { kind: 'decode', value, content: i % 3 ? payload(3, i) : null });
        }
      },
    ),
  );
  return { id: sessionLifetimeNodeScope.id, version: sessionLifetimeNodeScope.version, tests };
}

const pkcs8Prefix = hex('302e020100300506032b656e04220420');
/** Independent OpenSSL X25519 oracle; RFC 7748 decoding/clamping happens inside the primitive. */
function opensslPublic(scalar: Uint8Array) {
  const key = createPrivateKey({
    key: Buffer.concat([pkcs8Prefix, scalar]),
    format: 'der',
    type: 'pkcs8',
  });
  return new Uint8Array(createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32));
}
function opensslShared(scalar: Uint8Array, peer: Uint8Array) {
  const privateKey = createPrivateKey({
    key: Buffer.concat([pkcs8Prefix, scalar]),
    format: 'der',
    type: 'pkcs8',
  });
  const publicKey = createPublicKey({
    key: Buffer.concat([hex('302a300506032b656e032100'), peer]),
    format: 'der',
    type: 'spki',
  });
  return new Uint8Array(diffieHellman({ privateKey, publicKey }));
}

export function sessionLifetimeCurveSuite({ contractTest, bytes }: API) {
  const alice = {
    secret: hex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a'),
    public: hex('8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a'),
  };
  const bob = {
    secret: hex('5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb'),
    public: hex('de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f'),
  };
  const shared = hex('4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742');
  type Step =
    | { kind: 'public'; secret: Uint8Array; expected: Uint8Array }
    | { kind: 'agree'; secret: Uint8Array; peer: Uint8Array; expected: Uint8Array };
  async function check({ subject, assert }: Context, step: Step) {
    if (step.kind === 'public')
      assert.bytesEqual(
        await subject.invoke('wa.crypto.x25519-public@1', { privateKey: bytes(step.secret) }),
        step.expected,
      );
    else
      assert.bytesEqual(
        await subject.invoke('wa.crypto.x25519-agreement@1', {
          privateKey: bytes(step.secret),
          publicKey: bytes(step.peer),
        }),
        step.expected,
      );
  }
  const literal: Step[] = [
    { kind: 'public', secret: alice.secret, expected: alice.public },
    { kind: 'public', secret: bob.secret, expected: bob.public },
    { kind: 'agree', secret: alice.secret, peer: bob.public, expected: shared },
    { kind: 'agree', secret: bob.secret, peer: alice.public, expected: shared },
    {
      kind: 'agree',
      secret: hex('a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4'),
      peer: hex('e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c'),
      expected: hex('c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552'),
    },
    {
      kind: 'agree',
      secret: hex('4b66e9d4d1b4673c5ad22691957d6af5c11b6421e0ea01d42ca4169e7918ba0d'),
      peer: hex('e5210f12786811d3f4b7959d0538ae2c31dbe7106fc03c3efc4cd549c715a493'),
      expected: hex('95cbde9476e8907d7aade45cb4b873f88b595a68799fa152e6f8f7647aac7957'),
    },
  ];
  const tests = [];
  const next = xorshift(sessionLifetimeCurveScope.seed);
  for (let order = 0; order < sessionLifetimeCurveScope.orders; order++) {
    const steps = shuffled(literal, next);
    tests.push(
      contractTest(
        `wa.portability.session-lifetime.curve/interleaved-order-${order}@1`,
        async (context) => {
          for (const step of steps) await check(context, step);
        },
      ),
    );
  }
  tests.push(
    contractTest('wa.portability.session-lifetime.curve/repeat-stability@1', async (context) => {
      for (let round = 0; round < 4; round++) {
        await check(context, literal[0]!);
        await check(context, literal[2]!);
      }
    }),
  );
  tests.push(
    contractTest('wa.portability.session-lifetime.curve/full-64-invocations@1', async (context) => {
      for (let i = 0; i < 64; i++) await check(context, literal[i % literal.length]!);
    }),
  );
  for (const length of [0, 31, 33])
    tests.push(
      contractTest(
        `wa.portability.session-lifetime.curve/recover-after-private-key-length-${length}@1`,
        async (context) => {
          const secret = new Uint8Array(length).fill(9);
          await check(context, literal[0]!);
          context.assert.equal(
            await rejected(() =>
              context.subject.invoke('wa.crypto.x25519-public@1', { privateKey: bytes(secret) }),
            ),
            true,
          );
          await check(context, literal[1]!);
          context.assert.equal(
            await rejected(() =>
              context.subject.invoke('wa.crypto.x25519-agreement@1', {
                privateKey: bytes(secret),
                publicKey: bytes(alice.public),
              }),
            ),
            true,
          );
          await check(context, literal[3]!);
        },
      ),
    );
  // Seeded scalars: SHA-256(seed || index || side). Receipts retain every generated input.
  const scalar = (pair: number, side: number) =>
    new Uint8Array(
      createHash('sha256')
        .update(
          Uint8Array.from([
            sessionLifetimeCurveScope.seed >>> 24,
            (sessionLifetimeCurveScope.seed >>> 16) & 255,
            (sessionLifetimeCurveScope.seed >>> 8) & 255,
            sessionLifetimeCurveScope.seed & 255,
            pair,
            side,
          ]),
        )
        .digest(),
    );
  for (let pair = 0; pair < sessionLifetimeCurveScope.generatedPairs; pair++) {
    const a = scalar(pair, 0),
      b = scalar(pair, 1);
    const aPublic = opensslPublic(a),
      bPublic = opensslPublic(b),
      secret = opensslShared(a, bPublic);
    tests.push(
      contractTest(
        `wa.portability.session-lifetime.curve/generated-pair-c0ffee25-${pair}@1`,
        async (context) => {
          await check(context, { kind: 'public', secret: a, expected: aPublic });
          await check(context, { kind: 'public', secret: b, expected: bPublic });
          await check(context, { kind: 'agree', secret: a, peer: bPublic, expected: secret });
          await check(context, { kind: 'agree', secret: b, peer: aPublic, expected: secret });
        },
      ),
    );
  }
  return { id: sessionLifetimeCurveScope.id, version: sessionLifetimeCurveScope.version, tests };
}
