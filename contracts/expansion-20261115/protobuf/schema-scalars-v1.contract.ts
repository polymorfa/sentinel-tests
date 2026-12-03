// Authored protobuf wire oracle. No implementation or schema factory is imported.
// https://protobuf.dev/programming-guides/encoding/ and /proto2/
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): {
    id: string;
    run(context: Context): Promise<void>;
  };
  bytes(value: Uint8Array): Value;
}
export const protobufExpansionScope = {
  id: 'wa.protobuf.schema-scalars-expansion-v1',
  version: 1,
  operations: [
    'wa.protobuf.schema-encode@1',
    'wa.protobuf.schema-decode@1',
    'wa.protobuf.schema-validate@1',
  ],
  seed: '0x51ca1a45',
  gaps: [
    'No original or library execution is implied by authoring or fixture controls.',
    'Caller validation, persistence, browser/worker bootstrap and server acceptance remain separate.',
    'Signed zigzag and packed numeric schemas are not selected here; existing Image packed suite has separate ownership.',
    'Unknown-field retention, arbitrary recursive depth, nonfinite floats and absent/undefined native values require additional observations.',
    'Assignment products are authored models; raw provider domains remain unknown.',
    'Cross-version additions/removals require distinct admitted source pins and runs; static schema identity comparison alone is not execution.',
  ],
} as const;
export const fromHex = (s: string) => {
  if (!/^(?:[a-f0-9]{2})*$/.test(s)) throw Error('oracle-hex');
  return Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
};
export function unsignedVarint(n: bigint): string {
  if (n < 0n || n >= 1n << 64n) throw Error('oracle-uint64-range');
  const digits: number[] = [];
  do {
    const digit = Number(n % 128n);
    n /= 128n;
    digits.push(digit | (n ? 128 : 0));
  } while (n);
  return digits.map((x) => x.toString(16).padStart(2, '0')).join('');
}
export function littleEndian(n: bigint, width: 4 | 8): string {
  if (n < -(1n << BigInt(width * 8 - 1)) || n >= 1n << BigInt(width * 8))
    throw Error('oracle-fixed-range');
  const modulus = 1n << BigInt(width * 8);
  n = (n + modulus) % modulus;
  return Array.from({ length: width }, (_, i) =>
    Number((n >> BigInt(i * 8)) & 255n)
      .toString(16)
      .padStart(2, '0'),
  ).join('');
}
export const signedVarint = (n: bigint) => {
  if (n < -(1n << 63n) || n >= 1n << 63n) throw Error('oracle-int64-range');
  return unsignedVarint(n < 0n ? (1n << 64n) + n : n);
};
const key = (field: number, wire: number) => unsignedVarint(BigInt(field * 8 + wire));
const utf8hex = (s: string) =>
  Array.from(new TextEncoder().encode(s), (n) => n.toString(16).padStart(2, '0')).join('');
const len = (field: number, h: string) => key(field, 2) + unsignedVarint(BigInt(h.length / 2)) + h;
const string = (field: number, s: string) => len(field, utf8hex(s));
const ieee = (n: number, width: 4 | 8) => {
  const a = new Uint8Array(width),
    view = new DataView(a.buffer);
  if (width === 4) view.setFloat32(0, n, true);
  else view.setFloat64(0, n, true);
  return Array.from(a, (x) => x.toString(16).padStart(2, '0')).join('');
};
export interface Vector {
  schema: string;
  message: Value;
  wire: string;
}
export interface Group {
  id: string;
  vectors: Vector[];
}
/** Enumeration size follows explicit domains, never an arbitrary coverage cap. */
export function protobufExpansionGroups(bytes: API['bytes']): Group[] {
  const groups: Group[] = [],
    b = (h: string) => bytes(fromHex(h));
  const add = (id: string, vectors: Vector[]) => groups.push({ id, vectors });
  const scalar = (
    id: string,
    schema: string,
    field: string,
    tag: string,
    values: bigint[],
    encode: (n: bigint) => string,
    numeric = false,
  ) =>
    add(
      id,
      values.map((n) => ({
        schema,
        message: { [field]: numeric ? Number(n) : n.toString() },
        wire: tag + encode(n),
      })),
    );
  const int32 = [-2147483648n, -65536n, -129n, -128n, -1n, 0n, 1n, 127n, 128n, 65535n, 2147483647n];
  const int64 = new Set<bigint>([-(1n << 63n), (1n << 63n) - 1n, 0n, 1n, -1n]);
  for (let bit = 0n; bit < 63n; bit++)
    for (const delta of [-1n, 0n, 1n]) {
      const x = (1n << bit) + delta;
      if (x < 1n << 63n) {
        int64.add(x);
        int64.add(-x);
      }
    }
  let seed = 0x51ca1a45n;
  // 64 deterministic signed samples, one per bit position, supplement power boundaries.
  for (let bit = 0; bit < 64; bit++) {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n);
    int64.add(BigInt.asIntN(64, seed));
  }
  scalar(
    'ephemeral-sfixed32-boundaries',
    'ephemeral',
    'duration',
    '0d',
    int32,
    (n) => littleEndian(n, 4),
    true,
  );
  scalar('ephemeral-sfixed64-boundaries-seed', 'ephemeral', 'timestamp', '11', [...int64], (n) =>
    littleEndian(n, 8),
  );
  scalar(
    'money-int64-twos-complement-boundaries-seed',
    'money',
    'value',
    '08',
    [...int64],
    signedVarint,
  );
  scalar('label-negative-int32-ten-byte-wire', 'label', 'color', '10', int32, signedVarint, true);
  scalar(
    'money-offset-uint32-boundaries',
    'money',
    'offset',
    '10',
    [0n, 1n, 127n, 128n, 16383n, 16384n, 2147483647n, 2147483648n, 4294967295n],
    unsignedVarint,
    true,
  );
  scalar(
    'reaction-signed-timestamp',
    'reaction',
    'senderTimestampMs',
    '20',
    [-(1n << 63n), -1n, 0n, 1n, (1n << 63n) - 1n],
    signedVarint,
  );
  scalar(
    'finite-signed-byte-model',
    'ephemeral',
    'duration',
    '0d',
    Array.from({ length: 256 }, (_, i) => BigInt(i - 128)),
    (n) => littleEndian(n, 4),
    true,
  );
  add(
    'ephemeral-presence-product',
    [undefined, 0, -1].flatMap((duration) =>
      [undefined, '0', '-1'].map((timestamp) => ({
        schema: 'ephemeral',
        message: {
          ...(duration === undefined ? {} : { duration }),
          ...(timestamp === undefined ? {} : { timestamp }),
        },
        wire:
          (duration === undefined ? '' : '0d' + littleEndian(BigInt(duration), 4)) +
          (timestamp === undefined ? '' : '11' + littleEndian(BigInt(timestamp), 8)),
      })),
    ),
  );
  add(
    'mute-two-boolean-presence-product',
    [undefined, false, true].flatMap((muted) =>
      [undefined, false, true].map((autoMuted) => ({
        schema: 'mute',
        message: {
          ...(muted === undefined ? {} : { muted }),
          ...(autoMuted === undefined ? {} : { autoMuted }),
        },
        wire:
          (muted === undefined ? '' : '08' + (muted ? '01' : '00')) +
          (autoMuted === undefined ? '' : '18' + (autoMuted ? '01' : '00')),
      })),
    ),
  );
  for (const [schema, field] of [
    ['pin', 'pinned'],
    ['star', 'starred'],
  ] as const)
    add(schema + '-absence-false-true', [
      { schema, message: {}, wire: '' },
      ...[false, true].map((v) => ({ schema, message: { [field]: v }, wire: v ? '0801' : '0800' })),
    ]);
  const strings = ['', 'a', '\u0000', 'é', '漢字', '🛰️', 'a\r\nb'];
  add(
    'money-currency-utf8',
    strings.map((s) => ({ schema: 'money', message: { currencyCode: s }, wire: string(3, s) })),
  );
  add(
    'contact-high-field-tags-utf8',
    strings.flatMap((s) =>
      [false, true].map((isSelfContact) => ({
        schema: 'contact',
        message: { displayName: s, vcard: s, isSelfContact },
        wire: string(1, s) + string(16, s) + '9001' + (isSelfContact ? '01' : '00'),
      })),
    ),
  );
  add(
    'location-ieee-double-little-endian',
    [-180, -90, -1.5, 0, 1.5, 90, 180, Number.MIN_VALUE, 1e-200].map((n) => ({
      schema: 'location',
      message: { degreesLatitude: n },
      wire: '09' + ieee(n, 8),
    })),
  );
  add(
    'location-ieee-float-exact-values',
    [-128, -1.5, 0, 1.5, 128, 2 ** -149, 2 ** -126].map((n) => ({
      schema: 'location',
      message: { speedInMps: n },
      wire: '45' + ieee(n, 4),
    })),
  );
  add(
    'emoji-float-and-string',
    strings.map((emoji) => ({
      schema: 'emoji-weight',
      message: { emoji, weight: 1.5 },
      wire: string(1, emoji) + '150000c03f',
    })),
  );
  const byteSamples = ['', '00', 'ff', '00ff80', '000102030405060708090a0b0c0d0e0f'];
  add(
    'poll-repeated-bytes-order-empty-duplicates',
    [[], ...byteSamples.map((x) => [x]), ['', 'ff', ''], ['01', '02', '01'], ['02', '01']].map(
      (a) => ({
        schema: 'poll-vote',
        message: { selectedOptions: a.map(b) },
        wire: a.map((x) => len(1, x)).join(''),
      }),
    ),
  );
  add(
    'quick-reply-repeated-strings',
    [[], [''], ['a', 'é', 'a'], ['🛰️', '\u0000']].map((a) => ({
      schema: 'quick-reply',
      message: { keywords: a, associatedLabelIds: a },
      wire: a.map((s) => string(3, s)).join('') + a.map((s) => string(6, s)).join(''),
    })),
  );
  add(
    'nested-emoji-weights',
    [[], [''], ['a', 'é'], ['é', 'a', 'é']].map((a) => ({
      schema: 'emoji-weights',
      message: { weights: a.map((emoji) => ({ emoji, weight: 1.5 })) },
      wire: a.map((s) => len(1, string(1, s) + '150000c03f')).join(''),
    })),
  );
  add(
    'label-all-declared-enums',
    Array.from({ length: 21 }, (_, type) => ({
      schema: 'label',
      message: { type },
      wire: '38' + unsignedVarint(BigInt(type)),
    })),
  );
  add('required-epoch-explicit-zero', [
    { schema: 'epoch', message: { inner: '0' }, wire: '0800' },
    { schema: 'epoch', message: { inner: '18446744073709551615' }, wire: '08ffffffffffffffffff01' },
  ]);
  add(
    'required-participant-empty-is-present',
    strings.map((s) => ({ schema: 'participant', message: { lidJid: s }, wire: string(1, s) })),
  );
  add('signature-required-presence', [
    {
      schema: 'signature',
      message: { version: 0, namespace: '', timestamp: '0', epoch: { inner: '0' }, digest: b('') },
      wire: '080012001800220208002a00',
    },
  ]);
  add(
    'meta-proof-repeated-audit-bytes',
    byteSamples.map((x) => ({
      schema: 'meta-proof',
      message: { leafIndex: '0', treeSize: '1', auditPath: [b(x), b('')], aad: b(x) },
      wire: '10001801' + len(4, x) + len(4, '') + len(7, x),
    })),
  );
  add('cloudflare-optional-bytes-presence', [
    { schema: 'cloudflare-proof', message: {}, wire: '' },
    ...byteSamples.map((x) => ({
      schema: 'cloudflare-proof',
      message: { signature: b(x), serializedMessage: b(x) },
      wire: len(1, x) + len(3, x),
    })),
  ]);
  return groups;
}
export function protobufExpansionSuite(api: API) {
  const { contractTest, bytes } = api,
    tests: ReturnType<API['contractTest']>[] = [];
  for (const group of protobufExpansionGroups(bytes))
    for (const direction of ['encode', 'decode'] as const) {
      // Shards are dictated by the Subject observation size budget, not a sample cap.
      for (let start = 0; start < group.vectors.length; start += 32) {
        const rows = group.vectors.slice(start, start + 32),
          shard = start / 32;
        tests.push(
          contractTest(`${direction}/${group.id}/${shard}`, async ({ subject, assert }) => {
            const input = rows.map((v): Value =>
              direction === 'encode'
                ? { schema: v.schema, message: v.message }
                : { schema: v.schema, wire: bytes(fromHex(v.wire)) },
            );
            const expected = rows.map((v): Value =>
              direction === 'encode' ? { wire: bytes(fromHex(v.wire)) } : { message: v.message },
            );
            assert.equal(
              await subject.invoke(`wa.protobuf.schema-${direction}@1`, { cases: input }),
              expected,
            );
          }),
        );
      }
    }
  const decode = (
    id: string,
    schema: string,
    rows: { wire: string; message?: Value; rejected?: true }[],
  ) =>
    tests.push(
      contractTest('decode/' + id, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.protobuf.schema-decode@1', {
            cases: rows.map((r) => ({ schema, wire: bytes(fromHex(r.wire)) })),
          }),
          rows.map((r): Value => (r.rejected ? { rejected: true } : { message: r.message! })),
        );
      }),
    );
  decode(
    'money-field-order',
    'money',
    [
      '080110021a0158',
      '1a015810020801',
      '100208011a0158',
      '10021a01580801',
      '1a015808011002',
      '08011a01581002',
    ].map((wire) => ({ wire, message: { value: '1', offset: 2, currencyCode: 'X' } })),
  );
  decode('label-closed-enum-unknown', 'label', [
    { wire: '38ff7f', message: {} },
    { wire: '380038ff7f', message: { type: 0 } },
  ]);
  decode('money-last-singular', 'money', [
    { wire: '080108ffffffffffffffffff01', message: { value: '-1' } },
  ]);
  decode(
    'contact-unknown-future-field',
    'contact',
    ['f00101', 'f1010001020304050607', 'f2010300ff80', 'f50100010203'].map((h) => ({
      wire: '0a0161' + h,
      message: { displayName: 'a' },
    })),
  );
  // These are fixed raw wire characterizations, not desired caller policies.
  decode('pin-noncanonical-bool', 'pin', [
    { wire: '0802', message: { pinned: true } },
    { wire: '08000801', message: { pinned: true } },
  ]);
  decode(
    'ephemeral-malformed-fixed-width',
    'ephemeral',
    Array.from({ length: 8 }, (_, n) => ({ wire: '11' + '00'.repeat(n), rejected: true as const })),
  );
  decode(
    'money-malformed-varint',
    'money',
    ['08', '0880', '088080808080808080808000', '08ffffffffffffffffff02'].map((wire) => ({
      wire,
      rejected: true as const,
    })),
  );
  decode(
    'poll-malformed-length',
    'poll-vote',
    ['0a', '0a02ff', '0affffffff0f', '0a808080808010'].map((wire) => ({
      wire,
      rejected: true as const,
    })),
  );
  decode(
    'invalid-wire-types',
    'contact',
    ['0e', '0f', '0a02ff'].map((wire) => ({ wire, rejected: true as const })),
  );
  decode('known-wrong-wire', 'ephemeral', [{ wire: '0800', rejected: true }]);
  decode('required-epoch-missing', 'epoch', [{ wire: '', rejected: true }]);
  decode('required-participant-missing', 'participant', [{ wire: '120161', rejected: true }]);
  const signatureParts = ['0800', '1200', '1800', '22020800', '2a00'];
  decode(
    'signature-each-required-field-omission',
    'signature',
    signatureParts.map((_, i) => ({
      wire: signatureParts.filter((_, j) => i !== j).join(''),
      rejected: true as const,
    })),
  );
  tests.push(
    contractTest(
      'validate/required-fields-independent-of-decoding',
      async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.protobuf.schema-validate@1', {
            cases: [
              { schema: 'epoch', message: {} },
              { schema: 'epoch', message: { inner: '0' } },
              { schema: 'participant', message: { lidJid: '' } },
              { schema: 'participant', message: { lidJid: null } },
            ],
          }),
          [{ valid: false }, { valid: true }, { valid: true }, { valid: false }],
        );
      },
    ),
  );
  tests.push(
    contractTest('lifetime/reject-recover-replay', async ({ subject, assert }) => {
      const request = {
        cases: [
          { schema: 'ephemeral', wire: bytes(fromHex('11ff')) },
          { schema: 'ephemeral', wire: bytes(fromHex('0dffffffff')) },
          { schema: 'money', wire: bytes(fromHex('0800')) },
        ],
      } satisfies Value;
      const expected: Value = [
        { rejected: true },
        { message: { duration: -1 } },
        { message: { value: '0' } },
      ];
      assert.equal(await subject.invoke('wa.protobuf.schema-decode@1', request), expected);
      assert.equal(await subject.invoke('wa.protobuf.schema-decode@1', request), expected);
    }),
  );
  tests.push(
    contractTest('roundtrip/known-wire-before-decoder', async ({ subject, assert }) => {
      const input = {
        cases: [{ schema: 'money', message: { value: '-1', offset: 0, currencyCode: '' } }],
      } satisfies Value;
      const encoded = await subject.invoke('wa.protobuf.schema-encode@1', input);
      assert.equal(encoded, [{ wire: bytes(fromHex('08ffffffffffffffffff0110001a00')) }]);
      const wire = (encoded as { wire: Value }[])[0]!.wire;
      assert.equal(
        await subject.invoke('wa.protobuf.schema-decode@1', { cases: [{ schema: 'money', wire }] }),
        [{ message: { value: '-1', offset: 0, currencyCode: '' } }],
      );
    }),
  );
  const signatureValues: Value[] = [0, '', '0', { inner: '0' }, bytes(fromHex(''))];
  const signatureFields = ['version', 'namespace', 'timestamp', 'epoch', 'digest'];
  for (const direction of ['encode', 'decode', 'validate'] as const)
    tests.push(
      contractTest(
        'required/signature-all32-presence-assignments/' + direction,
        async ({ subject, assert }) => {
          const cases: Value[] = [],
            expected: Value[] = [];
          for (let mask = 0; mask < 32; mask++) {
            const message: Record<string, Value> = {};
            let wire = '';
            for (let bit = 0; bit < 5; bit++)
              if (mask & (1 << bit)) {
                message[signatureFields[bit]!] = signatureValues[bit]!;
                wire += signatureParts[bit];
              }
            cases.push(
              direction === 'decode'
                ? { schema: 'signature', wire: bytes(fromHex(wire)) }
                : { schema: 'signature', message },
            );
            expected.push(
              direction === 'validate'
                ? { valid: mask === 31 }
                : mask !== 31
                  ? { rejected: true }
                  : direction === 'encode'
                    ? { wire: bytes(fromHex(wire)) }
                    : { message },
            );
          }
          assert.equal(
            await subject.invoke('wa.protobuf.schema-' + direction + '@1', { cases }),
            expected,
          );
        },
      ),
    );
  tests.push(
    contractTest('encode/optional-null-retains-input-distinction', async ({ subject, assert }) => {
      assert.equal(
        await subject.invoke('wa.protobuf.schema-encode@1', {
          cases: [
            { schema: 'money', message: {} },
            { schema: 'money', message: { value: null } },
            { schema: 'money', message: { value: '0' } },
          ],
        }),
        [
          { wire: bytes(fromHex('')) },
          { wire: bytes(fromHex('')) },
          { wire: bytes(fromHex('0800')) },
        ],
      );
    }),
  );
  return { id: protobufExpansionScope.id, version: 1, tests };
}
