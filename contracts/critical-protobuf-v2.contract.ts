// Independent literal protobuf wire answers and an authored integer model.
// Primary basis: https://protobuf.dev/programming-guides/encoding/ and /proto2/.
// Field ordering in an encoder is explicitly a deterministic adapter-profile characterization;
// the wire format itself is noncanonical. Decoder properties do not depend on encoder order.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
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
const hex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
// Base128 little-endian integer model; no target encoder supplies expected bytes.
const varint = (n: bigint): string => {
  let text = '';
  do {
    const digit = Number(n & 127n);
    n >>= 7n;
    text += (digit | (n ? 128 : 0)).toString(16).padStart(2, '0');
  } while (n);
  return text;
};
export const criticalProtobufV2Scope = {
  id: 'wa.protobuf.server-sync-v2',
  version: 2,
  parent: {
    id: 'wa.protobuf.server-sync',
    version: 1,
    sourceSha256: 'fa97abff07a427db3820896b1b816b3220a07ae1f218e7c0081eab8ca3130526',
  },
  migration:
    'All V1 assertions and inputs retained; add invalid unknown-field wire types6/7 to the malformed input family',
  operations: ['wa.protobuf.server-sync.encode@1', 'wa.protobuf.server-sync.decode@1'],
  oracle: {
    literalWire:
      'Manually constructed field tags, unsigned base128 values, UTF8 byte lengths and nested message lengths',
    finiteModel:
      'All256 values in the declared uint8 subset of a uint64 field; deterministic seed0x51c0d17 for uint64 samples',
    encoderOrder:
      'Ascending numeric fields is a selected implementation/profile characterization, not a canonical protobuf wire requirement',
    policy:
      'Known-field wrong-wire rejection, uint32 overflow and unknown enum handling are explicitly schema-policy characterizations',
  },
  properties: [
    'Literal ServerSync version, index, value, key ID, record, mutation, mutations, snapshot, patch, external blob and exit-code bytes',
    'Proto2 optional presence distinguishes absent values, explicit zero, explicit empty bytes and empty nested messages',
    'Unsigned64 values retain exact decimal meaning across all256 stated low-byte values, power-of-two boundaries and retained deterministic samples',
    'Decoder field order, last singular scalar, merging repeated singular submessages and repeated message order',
    'Known fields remain correct alongside unknown VARINT, I64, LEN and I32 fields',
    'Truncated known lengths/varints, invalid wire types and uint64 varint overflow cannot become a successful decoded message',
    'Every nonempty proper prefix of one fixed complete length-delimited uint64-max nested message is rejected',
  ],
  limits: { maxCases: 256, maxWireBytes: 4096, seed: '0x51c0d17', finiteUint8Values: 256 },
  gaps: [
    'This actual ServerSync schema has no signed scalar or packed repeated numeric field; those codec branches remain unverified',
    'Known-field projection does not qualify unknown-field preservation/re-encoding or all protobuf schemas and extensions',
    'Selected nonrecursive schemas have bounded schema nesting; recursive Message depth, arbitrary groups and general resource exhaustion remain unqualified',
    'Raw justknob domains, caller configuration, browser bootstrap, app-state authentication/publication and server acceptance remain separate obligations',
    'Finite enumeration and deterministic sampling are not formal, security or universal protocol proofs',
  ],
} as const;

export function criticalProtobufV2Suite({ contractTest, bytes }: API) {
  const b = (s: string) => bytes(hex(s));
  const vectors: { name: string; schema: string; message: Value; wire: string }[] = [
    { name: 'version-absent', schema: 'version', message: {}, wire: '' },
    { name: 'version-explicit-zero', schema: 'version', message: { version: '0' }, wire: '0800' },
    {
      name: 'version-published150',
      schema: 'version',
      message: { version: '150' },
      wire: '089601',
    },
    { name: 'index-empty', schema: 'index', message: { blob: b('') }, wire: '0a00' },
    { name: 'value-bytes', schema: 'value', message: { blob: b('00ff80') }, wire: '0a0300ff80' },
    { name: 'key-id', schema: 'key-id', message: { id: b('0102') }, wire: '0a020102' },
    {
      name: 'record',
      schema: 'record',
      message: { index: { blob: b('01') }, value: { blob: b('0203') }, keyId: { id: b('ff') } },
      wire: '0a030a010112040a0202031a030a01ff',
    },
    {
      name: 'mutation-set-present',
      schema: 'mutation',
      message: { operation: 0, record: {} },
      wire: '08001200',
    },
    { name: 'mutation-remove', schema: 'mutation', message: { operation: 1 }, wire: '0801' },
    {
      name: 'mutations-order',
      schema: 'mutations',
      message: { mutations: [{ operation: 1 }, { operation: 0 }] },
      wire: '0a0208010a020800',
    },
    {
      name: 'snapshot',
      schema: 'snapshot',
      message: {
        version: { version: '150' },
        records: [{ index: { blob: b('01') } }],
        mac: b('00ff'),
        keyId: { id: b('02') },
      },
      wire: '0a0308960112050a030a01011a0200ff22030a0102',
    },
    {
      name: 'snapshot-empty-presence',
      schema: 'snapshot',
      message: { version: {}, records: [], mac: b(''), keyId: {} },
      wire: '0a001a002200',
    },
    {
      name: 'external-blob',
      schema: 'external-blob',
      message: {
        mediaKey: b('01'),
        directPath: '/x',
        handle: 'h',
        fileSizeBytes: '128',
        fileSha256: b('02'),
        fileEncSha256: b('03'),
      },
      wire: '0a010112022f781a01682080012a0102320103',
    },
    {
      name: 'exit-code-utf8',
      schema: 'exit-code',
      message: { code: '1', text: 'λ😀' },
      wire: '08011206cebbf09f9880',
    },
    {
      name: 'patch',
      schema: 'patch',
      message: {
        version: { version: '1' },
        mutations: [{ operation: 1 }],
        externalMutations: {},
        snapshotMac: b('aa'),
        patchMac: b('bb'),
        keyId: { id: b('cc') },
        exitCode: { code: '0' },
        deviceIndex: 128,
        clientDebugData: b('dd'),
      },
      wire: '0a020801120208011a002201aa2a01bb32030a01cc3a0208004080014a01dd',
    },
  ];
  const decoded = (schema: string, message: Value): Value => {
    const m = message as Record<string, Value>;
    return schema === 'snapshot'
      ? { records: [], ...m }
      : schema === 'patch' || schema === 'mutations'
        ? { mutations: [], ...m }
        : message;
  };
  const observe = async (ctx: Context, kind: 'encode' | 'decode', cases: Value[]) => {
    const value = await ctx.subject.invoke(`wa.protobuf.server-sync.${kind}@1`, { cases });
    return (value as { results: Value[] }).results;
  };
  const decodeTest = (
    id: string,
    cases: { schema: string; wire: string; message?: Value; rejected?: boolean }[],
  ) =>
    contractTest('wa.protobuf.server-sync-v2.decode/' + id + '@2', async (ctx) => {
      const actual = await observe(
        ctx,
        'decode',
        cases.map((c) => ({ schema: c.schema, wire: b(c.wire) })),
      );
      ctx.assert.equal(
        actual,
        cases.map((c): Value =>
          c.rejected
            ? { status: 'rejected' }
            : { status: 'decoded', message: decoded(c.schema, c.message!) },
        ),
      );
    });
  const encodeTest = (id: string, cases: { schema: string; message: Value; wire: string }[]) =>
    contractTest('wa.protobuf.server-sync-v2.encode/' + id + '@2', async (ctx) => {
      const actual = await observe(
        ctx,
        'encode',
        cases.map((c) => ({ schema: c.schema, message: c.message })),
      );
      ctx.assert.equal(
        actual,
        cases.map((c) => ({ status: 'encoded', wire: b(c.wire) })),
      );
    });
  const tests = [
    encodeTest('literal-wire-and-profile-order', vectors),
    decodeTest('literal-wire', vectors),
  ];
  const u64 = [
    0n,
    1n,
    127n,
    128n,
    255n,
    256n,
    16383n,
    16384n,
    65535n,
    65536n,
    2147483647n,
    2147483648n,
    4294967295n,
    4294967296n,
    9007199254740991n,
    9007199254740992n,
    9223372036854775807n,
    9223372036854775808n,
    18446744073709551615n,
  ];
  let seed = 0x51c0d17n;
  for (let i = 0; i < 24; i++) {
    seed = (seed * 6364136223846793005n + 1442695040888963407n) & ((1n << 64n) - 1n);
    u64.push(seed);
  }
  const integers = u64.map((n) => ({
    schema: 'version',
    message: { version: n.toString() },
    wire: '08' + varint(n),
  }));
  tests.push(
    encodeTest('uint64-boundaries-and-retained-seed', integers),
    decodeTest('uint64-boundaries-and-retained-seed', integers),
  );
  const finite = Array.from({ length: 256 }, (_, n) => ({
    schema: 'version',
    message: { version: String(n) },
    wire: '08' + varint(BigInt(n)),
  }));
  tests.push(encodeTest('finite-uint8-model', finite), decodeTest('finite-uint8-model', finite));
  const devices = [0, 1, 127, 128, 255, 256, 65535, 65536, 2147483647, 2147483648, 4294967295].map(
    (n) => ({ schema: 'patch', message: { deviceIndex: n }, wire: '40' + varint(BigInt(n)) }),
  );
  tests.push(encodeTest('uint32-boundaries', devices), decodeTest('uint32-boundaries', devices));
  const parts = ['0a020801', '2a01ff', '408001'];
  const permutations = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  tests.push(
    decodeTest(
      'field-order-six-permutations',
      permutations.map((p) => ({
        schema: 'patch',
        wire: p.map((i) => parts[i]).join(''),
        message: { version: { version: '1' }, patchMac: b('ff'), deviceIndex: 128 },
      })),
    ),
  );
  tests.push(
    decodeTest('singular-last-value-and-submessage-merge', [
      { schema: 'version', wire: '08010802', message: { version: '2' } },
      { schema: 'index', wire: '0a01010a0102', message: { blob: b('02') } },
      { schema: 'snapshot', wire: '0a0208010a020802', message: { version: { version: '2' } } },
      {
        schema: 'mutation',
        wire: '12050a030a0101120512030a0102',
        message: { record: { index: { blob: b('01') }, value: { blob: b('02') } } },
      },
    ]),
  );
  tests.push(
    decodeTest('repeated-message-order', [
      {
        schema: 'mutations',
        wire: '0a0208000a020801',
        message: { mutations: [{ operation: 0 }, { operation: 1 }] },
      },
      {
        schema: 'mutations',
        wire: '0a0208010a020800',
        message: { mutations: [{ operation: 1 }, { operation: 0 }] },
      },
      {
        schema: 'snapshot',
        wire: '12050a030a010112050a030a0102',
        message: { records: [{ index: { blob: b('01') } }, { index: { blob: b('02') } }] },
      },
    ]),
  );
  tests.push(
    decodeTest(
      'known-fields-with-unknown-wire0-1-2-5',
      [
        '1001089601',
        '110001020304050607089601',
        '120300ff80089601',
        '1500010203089601',
        '1001110001020304050607120300ff801500010203089601',
      ].map((wire) => ({ schema: 'version', wire, message: { version: '150' } })),
    ),
  );
  tests.push(
    decodeTest(
      'malformed-length-varint-overflow-and-invalid-tag',
      [
        { schema: 'version', wire: '08' },
        { schema: 'version', wire: '0880' },
        { schema: 'version', wire: '08ffffffffffffffffff02' },
        { schema: 'version', wire: '088080808080808080808000' },
        { schema: 'index', wire: '0a' },
        { schema: 'index', wire: '0a02ff' },
        { schema: 'index', wire: '0affffffff0f' },
        { schema: 'snapshot', wire: '0a030801' },
        { schema: 'version', wire: '0000' },
        { schema: 'version', wire: '0e' },
        { schema: 'version', wire: '0f' },
        { schema: 'version', wire: '16' },
        { schema: 'version', wire: '17' },
      ].map((c) => ({ ...c, rejected: true })),
    ),
  );
  const nested = '0a0b08ffffffffffffffffff01';
  tests.push(
    decodeTest(
      'all-nonempty-proper-prefixes-of-one-length-delimited-message',
      Array.from({ length: nested.length / 2 - 1 }, (_, i) => ({
        schema: 'snapshot',
        wire: nested.slice(0, (i + 1) * 2),
        rejected: true,
      })),
    ),
  );
  tests.push(
    decodeTest('characterization-known-field-wrong-wire-policy', [
      { schema: 'version', wire: '0a00', rejected: true },
      { schema: 'index', wire: '0801', rejected: true },
      { schema: 'patch', wire: '4200', rejected: true },
    ]),
  );
  tests.push(
    decodeTest('characterization-uint32-overflow-policy', [
      { schema: 'patch', wire: '408080808010', rejected: true },
      { schema: 'patch', wire: '40ffffffffffffffffff01', rejected: true },
    ]),
  );
  tests.push(
    decodeTest('characterization-closed-enum-unknown-policy', [
      { schema: 'mutation', wire: '0802', message: {} },
      { schema: 'mutation', wire: '08000802', message: { operation: 0 } },
    ]),
  );
  return tests;
}
