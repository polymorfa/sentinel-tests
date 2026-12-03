// Shared executable assertions: the independent oracle never calls a target codec/native UTF8 encoder.
import { createHash } from 'node:crypto';
type V = null | boolean | string | number | V[] | { [key: string]: V };
interface C {
  subject: { invoke(op: string, input: V): Promise<V> };
  assert: { equal(a: unknown, b: V): void; bytesEqual(a: unknown, b: Uint8Array): void };
}
interface API {
  contractTest(id: string, run: (c: C) => Promise<void>): { id: string; run(c: C): Promise<void> };
  bytes(v: Uint8Array): V;
}
type D = Record<string, any>;
export const unicodeScalarDenominator = 1112064;
export function scalarAtOrdinal(ordinal: number) {
  if (!Number.isInteger(ordinal) || ordinal < 0 || ordinal >= unicodeScalarDenominator)
    throw Error('unicode-scalar-ordinal');
  return ordinal < 0xd800 ? ordinal : ordinal + 0x800;
}
/** RFC3629 section3 bit allocation, not TextEncoder/Buffer UTF8 conversion. */
export function scalarUtf8(scalar: number): Uint8Array {
  if (
    !Number.isInteger(scalar) ||
    scalar < 0 ||
    scalar > 0x10ffff ||
    (scalar >= 0xd800 && scalar <= 0xdfff)
  )
    throw Error('RFC3629-scalar-domain');
  if (scalar < 0x80) return Uint8Array.of(scalar);
  if (scalar < 0x800) return Uint8Array.of(0xc0 | (scalar >>> 6), 0x80 | (scalar & 63));
  if (scalar < 0x10000)
    return Uint8Array.of(
      0xe0 | (scalar >>> 12),
      0x80 | ((scalar >>> 6) & 63),
      0x80 | (scalar & 63),
    );
  return Uint8Array.of(
    0xf0 | (scalar >>> 18),
    0x80 | ((scalar >>> 12) & 63),
    0x80 | ((scalar >>> 6) & 63),
    0x80 | (scalar & 63),
  );
}
const join = (...parts: Uint8Array[]) => Uint8Array.from(Buffer.concat(parts));
const u32 = (n: number) => Uint8Array.of(n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255);
const snowman = Uint8Array.of(0xe2, 0x98, 0x83);
export function unicodeLiteralFrame(payload: Uint8Array) {
  const n = payload.length;
  if (n > 2097152) throw Error('unicode-model-resource-bound');
  const prefix =
    n < 256
      ? Uint8Array.of(252, n)
      : n < 0x100000
        ? Uint8Array.of(253, (n >>> 16) & 15, (n >>> 8) & 255, n & 255)
        : join(Uint8Array.of(254), u32(n));
  return join(Uint8Array.of(0, 248, 1), prefix, payload);
}
export function packUnicodeRecords(records: Uint8Array[]) {
  return join(...records.flatMap((r) => [u32(r.length), r]));
}
export function scalarUtf16(scalar: number) {
  return scalar < 65536
    ? Uint8Array.of(scalar >>> 8, scalar & 255)
    : Uint8Array.of(
        0xd8 | ((scalar - 65536) >>> 18),
        ((scalar - 65536) >>> 10) & 255,
        0xdc | (((scalar - 65536) & 1023) >>> 8),
        scalar & 255,
      );
}
export function qualifyUnicodeOracle() {
  const known: [number[], number[]][] = [
    [
      [0x41, 0x2262, 0x391, 0x2e],
      [0x41, 0xe2, 0x89, 0xa2, 0xce, 0x91, 0x2e],
    ],
    [
      [0xd55c, 0xad6d, 0xc5b4],
      [0xed, 0x95, 0x9c, 0xea, 0xb5, 0xad, 0xec, 0x96, 0xb4],
    ],
    [
      [0x65e5, 0x672c, 0x8a9e],
      [0xe6, 0x97, 0xa5, 0xe6, 0x9c, 0xac, 0xe8, 0xaa, 0x9e],
    ],
    [
      [0xfeff, 0x233b4],
      [0xef, 0xbb, 0xbf, 0xf0, 0xa3, 0x8e, 0xb4],
    ],
  ];
  for (const [scalars, answer] of known)
    if (join(...scalars.map(scalarUtf8)).join(',') !== answer.join(','))
      throw Error('RFC3629-section7-known-answer');
  if (
    createHash('sha256')
      .update(Uint8Array.of(0x61, 0x62, 0x63))
      .digest('hex') !== 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  )
    throw Error('SHA256-abc-model-control');
  return { publishedRFC3629Examples: 4, scalarDenominator: unicodeScalarDenominator };
}
export const criticalWireUnicodeScope = {
  version: 2,
  operations: [
    'wa.node-unicode.encode-scalars@1',
    'wa.node-unicode.decode-packed@1',
    'wa.node-unicode.generated@1',
  ],
  domain: {
    validScalarValues: unicodeScalarDenominator,
    excludedSurrogateCodePoints: 2048,
    maxScalarsPerBatch: 4096,
    enumeration:
      'ordinal ascending, codepoint=ordinal belowD800 elseordinal+800; includes noncharacters/unassigned/NUL',
    maxPackedBytes: 65536,
    subjectFrameBytes: 256000,
    maxExpandedBytes: 2097152,
  },
  oracle:
    'Independent RFC3629 UTF8 bits + literal WAP raw string/list/length framing, qualified by four published RFC3629§7 examples. Every finite scalar uses exact packed byte equality, not a roundtrip or hash-only comparison.',
  gaps: [
    'All sequences of multiple scalars are unbounded; only fixed U2603 prefix plus each single scalar is exhaustive.',
    'Dictionary/nibble/JID dispatch, standalone BOM policy and caller/server semantics remain separate.',
    'Malformed UTF16/UTF8 policy is separate characterization, outside valid-scalar numerator.',
    'Zero-length decoder input is outside current native batch adapter admission; nonempty proper prefixes and same-batch recovery are separately bounded.',
    'Large length boundary checks use exact size/prefix/suffix + qualifiedSHA256 of full actual output, not universal proof.',
    'Raw gate/bootstrap/caller/current-revision domains stay unknown even if the finite scalar domain passes.',
  ],
  source: 'https://www.rfc-editor.org/rfc/rfc3629.html#section-7',
} as const;
/** Compares EVERY byte in authored TS; hashes are compact evidence, never the equality oracle. */
export function unicodePackedComparison(
  actualValue: unknown,
  expected: Uint8Array,
  offset?: number,
) {
  const tag = actualValue as D;
  if (tag?.$type !== 'bytes' || typeof tag.base64 !== 'string')
    throw Error('unicode-observed-byte-shape');
  const actual = Uint8Array.from(Buffer.from(tag.base64, 'base64'));
  let mismatch = -1;
  for (let i = 0; i < Math.max(actual.length, expected.length); i++)
    if (actual[i] !== expected[i]) {
      mismatch = i;
      break;
    }
  let detail: any = null;
  if (mismatch >= 0) {
    let at = 0,
      index = 0;
    const view = new DataView(expected.buffer, expected.byteOffset, expected.byteLength);
    while (at + 4 <= expected.length) {
      const n = view.getUint32(at);
      if (mismatch < at + 4 + n || at + 4 + n === expected.length) {
        let actualAt = 0;
        for (let i = 0; i < index && actualAt + 4 <= actual.length; i++) {
          const n = new DataView(actual.buffer, actual.byteOffset, actual.byteLength).getUint32(
            actualAt,
          );
          actualAt += 4 + n;
        }
        const actualLength =
          actualAt + 4 <= actual.length
            ? new DataView(actual.buffer, actual.byteOffset, actual.byteLength).getUint32(actualAt)
            : null;
        detail = {
          record: index,
          byteOffset: mismatch,
          ordinal: offset === undefined ? null : offset + index,
          scalar: offset === undefined ? null : scalarAtOrdinal(offset + index),
          expectedRecordBytes: Array.from(
            expected.subarray(at + 4, Math.min(expected.length, at + 4 + n, at + 36)),
          ),
          actualRecordBytes: Array.from(
            actual.subarray(
              Math.min(actualAt + 4, actual.length),
              Math.min(actual.length, actualAt + 36),
            ),
          ),
          actualDeclaredLength: actualLength,
          expectedDeclaredLength: n,
        };
        break;
      }
      at += 4 + n;
      index++;
    }
  }
  return {
    equal: mismatch < 0,
    actualBytes: actual.length,
    expectedBytes: expected.length,
    actualSha256: createHash('sha256').update(actual).digest('hex'),
    expectedSha256: createHash('sha256').update(expected).digest('hex'),
    firstMismatch: detail,
  };
}
function comparePackedExact(
  assert: C['assert'],
  actual: unknown,
  expected: Uint8Array,
  offset?: number,
) {
  const wantedHash = createHash('sha256').update(expected).digest('hex');
  assert.equal(unicodePackedComparison(actual, expected, offset), {
    equal: true,
    actualBytes: expected.length,
    expectedBytes: expected.length,
    actualSha256: wantedHash,
    expectedSha256: wantedHash,
    firstMismatch: null,
  });
}
export const criticalWireUnicodePartitions = [
  {
    id: 'wa.critical-wire-unicode.encode-low',
    factory: 'criticalWireUnicodeEncodeLowSuite',
    direction: 'encode',
    ordinalStart: 0,
    ordinalEndExclusive: 1048576,
    scalarCount: 1048576,
    rows: 256,
  },
  {
    id: 'wa.critical-wire-unicode.encode-high',
    factory: 'criticalWireUnicodeEncodeHighSuite',
    direction: 'encode',
    ordinalStart: 1048576,
    ordinalEndExclusive: 1112064,
    scalarCount: 63488,
    rows: 16,
  },
  {
    id: 'wa.critical-wire-unicode.decode-low',
    factory: 'criticalWireUnicodeDecodeLowSuite',
    direction: 'decode',
    ordinalStart: 0,
    ordinalEndExclusive: 1048576,
    scalarCount: 1048576,
    rows: 256,
  },
  {
    id: 'wa.critical-wire-unicode.decode-high',
    factory: 'criticalWireUnicodeDecodeHighSuite',
    direction: 'decode',
    ordinalStart: 1048576,
    ordinalEndExclusive: 1112064,
    scalarCount: 63488,
    rows: 16,
  },
  {
    id: 'wa.critical-wire-unicode.edges',
    factory: 'criticalWireUnicodeEdgesSuite',
    direction: 'separate-length-and-recovery',
    rows: 19,
  },
] as const;
type Selection = 'encode-low' | 'encode-high' | 'decode-low' | 'decode-high' | 'edges';
function buildUnicodeSuite({ contractTest, bytes }: API, selection: Selection) {
  qualifyUnicodeOracle();
  const tests = [];
  const id = 'wa.critical-wire-unicode.' + selection;
  if (selection !== 'edges') {
    const low = selection.endsWith('low'),
      encode = selection.startsWith('encode'),
      start = low ? 0 : 1048576,
      end = low ? 1048576 : unicodeScalarDenominator;
    for (let offset = start; offset < end; offset += 4096) {
      const first = offset,
        count = Math.min(4096, end - offset);
      const frames = Array.from({ length: count }, (_, i) =>
          unicodeLiteralFrame(join(snowman, scalarUtf8(scalarAtOrdinal(first + i)))),
        ),
        encoded = packUnicodeRecords(frames);
      const expected = encode
        ? encoded
        : packUnicodeRecords(
            Array.from({ length: count }, (_, i) =>
              join(Uint8Array.of(0x26, 3), scalarUtf16(scalarAtOrdinal(first + i))),
            ),
          );
      tests.push(
        contractTest(
          `wa.node-unicode/all-scalars-${encode ? 'encode' : 'decode'}/ordinal-${first}-count-${count}@2`,
          async ({ subject, assert }) => {
            const out = (await subject.invoke(
              encode ? 'wa.node-unicode.encode-scalars@1' : 'wa.node-unicode.decode-packed@1',
              encode
                ? { offset: first, count }
                : { count, frames: bytes(encoded), includeRaw: false },
            )) as D;
            assert.equal(out.count, count);
            assert.equal(out.errors, []);
            comparePackedExact(assert, out.records, expected, first);
          },
        ),
      );
    }
    return { id, version: 2, tests };
  }
  for (const n of [254, 255, 256, 257, 65535, 65536, 0xfffff, 0x100000, 0x100001]) {
    const repeated = n - 3,
      payload = new Uint8Array(n).fill(0x61);
    payload.set(snowman);
    const frame = unicodeLiteralFrame(payload),
      expected = {
        bytes: frame.length,
        sha256: createHash('sha256').update(frame).digest('hex'),
        head: Array.from(frame.subarray(0, 16)),
        tail: Array.from(frame.subarray(-16)),
      };
    tests.push(
      contractTest(
        `wa.node-unicode/length-prefix-encode/bytes-${n}@2`,
        async ({ subject, assert }) => {
          assert.equal(
            await subject.invoke('wa.node-unicode.generated@1', {
              action: 'encode',
              units: [0x2603],
              repeatedUnit: 0x61,
              repeat: repeated,
            }),
            expected,
          );
        },
      ),
    );
    const head = frame.subarray(0, frame.length - repeated),
      utf16 = new Uint8Array((repeated + 1) * 2);
    utf16.set([0x26, 3]);
    for (let i = 1; i <= repeated; i++) utf16[i * 2 + 1] = 0x61;
    const decodedExpected = {
      bytes: utf16.length,
      sha256: createHash('sha256').update(utf16).digest('hex'),
      head: Array.from(utf16.subarray(0, 16)),
      tail: Array.from(utf16.subarray(-16)),
    };
    tests.push(
      contractTest(
        `wa.node-unicode/length-prefix-decode/bytes-${n}@2`,
        async ({ subject, assert }) => {
          assert.equal(
            await subject.invoke('wa.node-unicode.generated@1', {
              action: 'decode',
              head: bytes(head),
              pattern: bytes(Uint8Array.of(0x61)),
              repeat: repeated,
              tail: bytes(new Uint8Array()),
            }),
            decodedExpected,
          );
        },
      ),
    );
  }
  const recoveryFrame = unicodeLiteralFrame(join(snowman, scalarUtf8(0x1f6f0)));
  const incomplete = Array.from({ length: recoveryFrame.length - 1 }, (_, i) =>
    recoveryFrame.subarray(0, i + 1),
  );
  tests.push(
    contractTest(
      'wa.node-unicode/nonempty-proper-prefix-rejection-and-same-batch-valid-recovery@2',
      async ({ subject, assert }) => {
        const out = (await subject.invoke('wa.node-unicode.decode-packed@1', {
          count: incomplete.length + 1,
          frames: bytes(packUnicodeRecords([...incomplete, recoveryFrame])),
          includeRaw: false,
        })) as D;
        assert.equal(out.count, incomplete.length + 1);
        assert.equal(
          out.errors.map((e: D) => e.index),
          Array.from({ length: incomplete.length }, (_, i) => i),
        );
        comparePackedExact(
          assert,
          out.records,
          packUnicodeRecords([
            ...incomplete.map(() => new Uint8Array()),
            join(Uint8Array.of(0x26, 3), scalarUtf16(0x1f6f0)),
          ]),
          undefined,
        );
      },
    ),
  );
  return { id, version: 2, tests };
}

export const criticalWireUnicodeEncodeLowSuite = (api: API) => buildUnicodeSuite(api, 'encode-low');
export const criticalWireUnicodeEncodeHighSuite = (api: API) =>
  buildUnicodeSuite(api, 'encode-high');
export const criticalWireUnicodeDecodeLowSuite = (api: API) => buildUnicodeSuite(api, 'decode-low');
export const criticalWireUnicodeDecodeHighSuite = (api: API) =>
  buildUnicodeSuite(api, 'decode-high');
export const criticalWireUnicodeEdgesSuite = (api: API) => buildUnicodeSuite(api, 'edges');
