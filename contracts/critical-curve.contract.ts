// Shared executable RFC7748 assertions. Identical source runs for all targets.
// Raw agreement policy returns the all-zero primitive output for selected low-order inputs.
// This is not the stricter Noise caller policy and does not establish cryptographic security.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { bytesEqual(actual: unknown, expected: Uint8Array): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
const hex = (value: string) =>
  Uint8Array.from(value.match(/../g) ?? [], (pair) => parseInt(pair, 16));
const vectors = [
  {
    name: 'alice',
    private: hex('77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a'),
    public: hex('8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a'),
  },
  {
    name: 'bob',
    private: hex('5dab087e624a8a4b79e17f8b83800ee66f3bb1292618b6fd1c2f8b27ff88e0eb'),
    public: hex('de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f'),
  },
];
const shared = hex('4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742');
export const criticalCurveScope = {
  version: 1,
  operations: ['wa.crypto.x25519-public@1', 'wa.crypto.x25519-agreement@1'],
  oracle:
    'RFC 7748 sections 5, 5.2 and 6.1; literal published inputs and outputs, no target-derived answers',
  finiteInputModel:
    'Two RFC backgrounds; all 32 assignments of scalar bits 0/1/2/254/255; peer bit 255 takes both values. This is a finite normalization model, not every scalar or coordinate.',
  finiteDomains: {
    scalarBackgrounds: 2,
    erasedScalarBits: [0, 1, 2, 254, 255],
    scalarAssignmentsPerBackground: 32,
    peerHighBitAssignments: 2,
    publicNormalizationInputs: 64,
    agreementNormalizationInputs: 128,
    noncanonicalCoordinates: 2,
    selectedLowOrderCoordinates: 6,
    maxInvocationsPerTest: 32,
    exactInputBytes: 32,
  },
  properties: [
    'RFC Alice and Bob public keys and shared secret match independent literal known answers.',
    'All 32 erased scalar-bit assignments preserve each of two published public keys.',
    'All 32 scalar-bit assignments jointly with both peer high-bit values preserve each published shared-secret direction.',
    'Both section 5.2 scalar/coordinate vectors and the one-iteration vector match published literal outputs.',
    'The two stated noncanonical p+9 encodings reduce to the canonical basepoint.',
    'The six selected low-order coordinates return the raw all-zero primitive result; caller rejection is outside this operation.',
  ],
  gaps: [
    'Exactly 32-byte inputs only; malformed library representation and length APIs are not qualified.',
    'Raw low-order zero output is not Noise or Signal caller acceptance.',
    'No entropy, randomness, constant-time, session/ratchet, peeridentity, fullbootstrap, server or universal security claim.',
    'Source and context gates and original raw result domains remain independently unclosed.',
  ],
} as const;
export const criticalCurveProvenance = {
  publishedKnownAnswers: [
    'https://www.rfc-editor.org/rfc/rfc7748.html#section-5.2',
    'https://www.rfc-editor.org/rfc/rfc7748.html#section-6.1',
  ],
  normalization: 'RFC 7748 section 5 input decoding; explicitly bounded erased-bit product model.',
  lowOrder:
    'Raw primitive source characterization, not a normative peer acceptance policy or security proof.',
} as const;
export function criticalCurveSuite({ contractTest, bytes }: API) {
  const tests = [];
  for (const [index, v] of vectors.entries()) {
    tests.push(
      contractTest(`wa.crypto.x25519/public-${v.name}-rfc7748@1`, async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.x25519-public@1', { privateKey: bytes(v.private) }),
          v.public,
        );
      }),
    );
    tests.push(
      contractTest(
        `wa.crypto.x25519/agreement-${v.name}-rfc7748@1`,
        async ({ subject, assert }) => {
          assert.bytesEqual(
            await subject.invoke('wa.crypto.x25519-agreement@1', {
              privateKey: bytes(v.private),
              publicKey: bytes(vectors[1 - index]!.public),
            }),
            shared,
          );
        },
      ),
    );
    tests.push(
      contractTest(
        `wa.crypto.x25519/scalar-clamp-all32-${v.name}@1`,
        async ({ subject, assert }) => {
          for (let assignment = 0; assignment < 32; assignment++) {
            const key = v.private.slice();
            key[0] = (key[0]! & 248) | (assignment & 7);
            key[31] = (key[31]! & 63) | ((assignment >>> 3) << 6);
            assert.bytesEqual(
              await subject.invoke('wa.crypto.x25519-public@1', { privateKey: bytes(key) }),
              v.public,
            );
          }
        },
      ),
    );
    for (let high = 0; high < 2; high++)
      tests.push(
        contractTest(
          `wa.crypto.x25519/joint-all32-${v.name}-peerhigh-${high}@1`,
          async ({ subject, assert }) => {
            for (let assignment = 0; assignment < 32; assignment++) {
              const key = v.private.slice(),
                peer = vectors[1 - index]!.public.slice();
              key[0] = (key[0]! & 248) | (assignment & 7);
              key[31] = (key[31]! & 63) | ((assignment >>> 3) << 6);
              peer[31] = (peer[31]! & 127) | (high << 7);
              assert.bytesEqual(
                await subject.invoke('wa.crypto.x25519-agreement@1', {
                  privateKey: bytes(key),
                  publicKey: bytes(peer),
                }),
                shared,
              );
            }
          },
        ),
      );
  }
  for (const [name, key, peer, expected] of [
    [
      'section5-vector1',
      'a546e36bf0527c9d3b16154b82465edd62144c0ac1fc5a18506a2244ba449ac4',
      'e6db6867583030db3594c1a424b15f7c726624ec26b3353b10a903a6d0ab1c4c',
      'c3da55379de9c6908e94ea4df28d084f32eccf03491c71f754b4075577a28552',
    ],
    [
      'section5-vector2',
      '4b66e9d4d1b4673c5ad22691957d6af5c11b6421e0ea01d42ca4169e7918ba0d',
      'e5210f12786811d3f4b7959d0538ae2c31dbe7106fc03c3efc4cd549c715a493',
      '95cbde9476e8907d7aade45cb4b873f88b595a68799fa152e6f8f7647aac7957',
    ],
    [
      'section5-one-iteration',
      '09' + '00'.repeat(31),
      '09' + '00'.repeat(31),
      '422c8e7a6227d7bca1350b3e2bb7279f7897b87bb6854b783c60e80311ae3079',
    ],
  ])
    tests.push(
      contractTest(`wa.crypto.x25519/${name}@1`, async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.x25519-agreement@1', {
            privateKey: bytes(hex(key!)),
            publicKey: bytes(hex(peer!)),
          }),
          hex(expected!),
        );
      }),
    );
  for (const [name, coordinate] of [
    ['p-plus-nine', 'f6' + 'ff'.repeat(30) + '7f'],
    ['p-plus-nine-highbit', 'f6' + 'ff'.repeat(31)],
  ])
    tests.push(
      contractTest(`wa.crypto.x25519/noncanonical-${name}@1`, async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.x25519-agreement@1', {
            privateKey: bytes(vectors[0]!.private),
            publicKey: bytes(hex(coordinate!)),
          }),
          vectors[0]!.public,
        );
      }),
    );
  for (const [name, coordinate] of [
    ['zero', '00'.repeat(32)],
    ['one', '01' + '00'.repeat(31)],
    ['p', 'ed' + 'ff'.repeat(30) + '7f'],
    ['p-plus-one', 'ee' + 'ff'.repeat(30) + '7f'],
    ['zero-highbit', '00'.repeat(31) + '80'],
    ['one-highbit', '01' + '00'.repeat(30) + '80'],
  ])
    tests.push(
      contractTest(`wa.crypto.x25519/raw-low-order-${name}@1`, async ({ subject, assert }) => {
        assert.bytesEqual(
          await subject.invoke('wa.crypto.x25519-agreement@1', {
            privateKey: bytes(vectors[0]!.private),
            publicKey: bytes(hex(coordinate!)),
          }),
          new Uint8Array(32),
        );
      }),
    );
  return { id: 'wa.critical-curve', version: 1, tests };
}
