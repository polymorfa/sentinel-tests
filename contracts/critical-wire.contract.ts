// Authored executable assertions. Mirrored byte-for-byte in sentinel-tests/contracts.
// Oracles are fixed WAP framing and protobuf wire rules, never target observations.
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
    run: (ctx: Context) => Promise<void>,
  ): {
    id: string;
    run(ctx: Context): Promise<void>;
  };
  bytes(value: Uint8Array): Value;
}

// Only raw byte framing is generated here. Dictionary/nibble encodings use literal vectors.
function rawBytes(value: Uint8Array): Uint8Array {
  const n = value.length;
  const prefix = n < 256 ? [252, n] : [253, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
  return Uint8Array.from([...prefix, ...value]);
}
export const criticalWireScope = {
  version: 1,
  operations: ['wa.node.encode@1', 'wa.node.decode@1', 'wa.history-sync-config.encode@1'],
  seed: 0x51e17e1,
  properties: [
    'Literal raw, numeric-nibble, hexadecimal-nibble and UTF-8 tag known answers in both directions',
    'Exact raw-byte content at length boundaries, retaining all byte values and zero-length presence',
    'Deterministic generated raw-byte known answers with retained seed',
    'Reject every proper prefix of a fixed valid content-bearing stanza',
    'Reject invalid list/token/length and unsupported compressed-debug frames',
    'All 27 absent/false/true assignments of three named protobuf Boolean fields',
  ],
  gaps: [
    'Other dictionary tokens and JID/child-node bindings are not qualified by this profile',
    'Deep nesting, compression, >4096-byte payloads and unbounded strings remain unverified',
    'Protobuf decoding, unknown fields, other schemas and server acceptance remain unverified',
    'Caller/gate/bootstrap domains beyond admitted exact closure remain unknown',
    'Finite known answers and deterministic fuzzing are not a universal formal proof',
  ],
} as const;

export function criticalWireSuite({ contractTest, bytes }: API) {
  const nodes: { name: string; tag: string; wire: number[] }[] = [
    { name: 'raw-tag', tag: 'q', wire: [0, 248, 1, 252, 1, 113] },
    { name: 'numeric-odd', tag: '12345', wire: [0, 248, 1, 255, 131, 18, 52, 95] },
    { name: 'numeric-punctuation', tag: '12-3.4', wire: [0, 248, 1, 255, 3, 18, 163, 180] },
    { name: 'hex-even', tag: 'DEADBEEF', wire: [0, 248, 1, 251, 4, 222, 173, 190, 239] },
    { name: 'unicode-two-byte', tag: 'λ', wire: [0, 248, 1, 252, 2, 206, 187] },
    { name: 'unicode-four-byte', tag: '🛰', wire: [0, 248, 1, 252, 4, 240, 159, 155, 176] },
  ];
  const tests = nodes.flatMap(({ name, tag, wire }) => [
    contractTest(`wa.critical-wire.encode/${name}@1`, async ({ subject, assert }) => {
      assert.bytesEqual(
        await subject.invoke('wa.node.encode@1', { node: { tag, attrs: [], content: null } }),
        Uint8Array.from(wire),
      );
    }),
    contractTest(`wa.critical-wire.decode/${name}@1`, async ({ subject, assert }) => {
      assert.equal(
        await subject.invoke('wa.node.decode@1', { bytes: bytes(Uint8Array.from(wire)) }),
        { tag, attrs: [], content: null },
      );
    }),
  ]);
  const lengths = [0, 1, 2, 127, 128, 255, 256, 257, 4096];
  for (const n of lengths) {
    const payload = Uint8Array.from({ length: n }, (_, i) => i & 255);
    const wire = Uint8Array.from([0, 248, 2, 252, 1, 113, ...rawBytes(payload)]);
    const node: Value = { tag: 'q', attrs: [], content: bytes(payload) };
    tests.push(
      contractTest(`wa.critical-wire.content/length-${n}@1`, async ({ subject, assert }) => {
        assert.bytesEqual(await subject.invoke('wa.node.encode@1', { node }), wire);
        assert.equal(await subject.invoke('wa.node.decode@1', { bytes: bytes(wire) }), node);
      }),
    );
  }
  // Fixed xorshift32 sequence: the receipt contains each generated input and expected bytes.
  let state = criticalWireScope.seed;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
  for (let sample = 0; sample < 16; sample++) {
    const payload = Uint8Array.from({ length: 1 + (next() % 513) }, () => next() & 255);
    const wire = Uint8Array.from([0, 248, 2, 252, 1, 113, ...rawBytes(payload)]);
    tests.push(
      contractTest(
        `wa.critical-wire.seed-51e17e1/sample-${sample}@1`,
        async ({ subject, assert }) => {
          assert.bytesEqual(
            await subject.invoke('wa.node.encode@1', {
              node: { tag: 'q', attrs: [], content: bytes(payload) },
            }),
            wire,
          );
          assert.equal(await subject.invoke('wa.node.decode@1', { bytes: bytes(wire) }), {
            tag: 'q',
            attrs: [],
            content: bytes(payload),
          });
        },
      ),
    );
  }
  const complete = [0, 248, 2, 252, 1, 113, 252, 3, 0, 128, 255];
  const malformed: { name: string; wire: number[] }[] = [
    ...complete.map((_, end) => ({ name: `truncated-${end}`, wire: complete.slice(0, end) })),
    { name: 'empty-list', wire: [0, 248, 0] },
    { name: 'invalid-list-type', wire: [0, 250, 1] },
    { name: 'invalid-string-token', wire: [0, 248, 1, 240] },
    { name: 'null-tag', wire: [0, 248, 1, 0] },
    { name: 'oversized-content', wire: [0, 248, 2, 252, 1, 113, 254, 255, 255, 255, 255] },
    { name: 'compressed-debug-frame', wire: [2, 248, 1, 252, 1, 113] },
  ];
  for (const { name, wire } of malformed)
    tests.push(
      contractTest(`wa.critical-wire.reject/${name}@1`, async ({ subject, assert }) => {
        let rejected = false;
        try {
          await subject.invoke('wa.node.decode@1', { bytes: bytes(Uint8Array.from(wire)) });
        } catch (error) {
          // A missing binding, harness fault, timeout or container failure is never rejection evidence.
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
      }),
    );
  const names = [
    'supportNewsletter',
    'supportUniversalReachChat',
    'supportOmittedConversationMetadata',
  ];
  const keys = [
    [200, 1],
    [208, 1],
    [224, 1],
  ];
  const domain = [undefined, false, true];
  for (let assignment = 0; assignment < 27; assignment++) {
    let index = assignment;
    const fields: Record<string, boolean> = {};
    const expected: number[] = [];
    for (let i = 0; i < names.length; i++) {
      const value = domain[index % 3];
      index = Math.floor(index / 3);
      if (value !== undefined) {
        fields[names[i]!] = value;
        expected.push(...keys[i]!, value ? 1 : 0);
      }
    }
    tests.push(
      contractTest(
        `wa.critical-wire.protobuf/ternary-${assignment}@1`,
        async ({ subject, assert }) => {
          assert.bytesEqual(
            await subject.invoke('wa.history-sync-config.encode@1', { fields }),
            Uint8Array.from(expected),
          );
        },
      ),
    );
  }
  return { id: 'wa.critical-wire', version: 1, tests };
}
