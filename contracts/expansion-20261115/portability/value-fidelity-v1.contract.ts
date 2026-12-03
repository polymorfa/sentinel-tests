// Shared executable portability assertions. The same bytes run in Sentinel and sentinel-tests.
// Adapters receive only portable inputs. Each expected shape is computed here from the runner's
// own input with TextEncoder, DataView, BigInt and SHA-256; target output never feeds an oracle.
import { createHash } from 'node:crypto';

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

const operation = 'portability.value-shape@1';
export const valueFidelityScope = {
  id: 'library.portability.value-fidelity-v1',
  version: 1,
  operations: [operation],
  seed: 0x9e3779b9,
  generatedBatches: 16,
  generatedValuesPerBatch: 24,
  shapeGrammar: [
    'null -> {kind:null}; boolean -> {kind:boolean,value}',
    'string -> {kind:string,utf8:bytes,scalars:Unicode scalar count}',
    'number -> {kind:number,bits:uint64 IEEE-754 binary64 bits}',
    'array -> {kind:array,items:[shape]} in input order',
    'object -> {kind:object,entries:[{key:bytes UTF-8,value:shape}]} ascending unsigned UTF-8 byte order',
    'bytes -> {kind:bytes,length,sha256:bytes}',
    'int64 -> {kind:int64,bigEndian:8 two-complement bytes}; uint64 -> {kind:uint64,bigEndian:8 bytes}',
    'float64 nan -> {kind:float64,class:nan}; infinity/-infinity/-0 -> {kind:float64,class,bits:uint64}',
    'absent -> {kind:absent}; result {shapes:[shape]} has one shape per input value',
  ],
  properties: [
    'Null, false, zero, empty string, empty bytes, empty array, empty object, absent and missing fields remain distinct after native decoding.',
    'Tagged bytes decode to the exact native byte sequence, including every single-byte value, base64 alphabet edges and padding classes.',
    'int64 and uint64 tags reach native 64-bit integers without precision loss at signed, unsigned, 32-bit and 53-bit boundaries.',
    'Ordinary numbers keep their exact binary64 bits, including subnormal, extreme and non-terminating binary fractions.',
    'float64 tags keep negative zero and infinities as native IEEE values; NaN keeps its class.',
    'Strings keep their exact UTF-8 bytes without Unicode normalization, escape loss or line-separator rewriting.',
    'Object keys are compared by UTF-8 bytes, not UTF-16 code units or insertion order; prototype-like keys stay ordinary data.',
    'Nesting, protocol budget-edge payloads and a retained deterministic generator round-trip through the native representation.',
    'Repeated identical invocations within one session return identical shapes.',
  ],
  gaps: [
    'Lone surrogates, duplicate JSON keys and invalid UTF-8 frames are outside this suite; the protocol kit covers rejected frames.',
    'Shapes describe adapter value decoding only. They do not exercise WhatsApp or library protocol behavior.',
    'NaN payload bits and signalling NaNs are not portable and are not asserted.',
    'Finite binary64 values of magnitude 2^53 or more have no Subject v2 representation: plain numbers must be safe when integral and float64 tags admit only nan, infinity, -infinity and -0. This is a protocol gap, not an adapter result.',
    'Budget-edge inputs follow the reference driver bounds; native adapters may admit more but are not tested beyond them.',
  ],
} as const;

const encoder = new TextEncoder();
function sha256(value: Uint8Array) {
  return new Uint8Array(createHash('sha256').update(value).digest());
}
function base64Decode(value: string) {
  const binary = atob(value);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}
function bigEndian(value: bigint) {
  const out = new Uint8Array(8);
  let rest = BigInt.asUintN(64, value);
  for (let i = 7; i >= 0; i--) {
    out[i] = Number(rest & 255n);
    rest >>= 8n;
  }
  return out;
}
function float64Bits(value: number): Value {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  return { $type: 'uint64', decimal: view.getBigUint64(0).toString() };
}
function compareBytes(a: Uint8Array, b: Uint8Array) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) if (a[i] !== b[i]) return a[i]! - b[i]!;
  return a.length - b.length;
}
const specials: Record<string, number> = { infinity: Infinity, '-infinity': -Infinity, '-0': -0 };

export function valueFidelitySuite({ contractTest, bytes }: API) {
  /** Independent shape oracle over the runner's own portable input. */
  function shapeOf(value: Value): Value {
    if (value === null) return { kind: 'null' };
    if (typeof value === 'boolean') return { kind: 'boolean', value };
    if (typeof value === 'string')
      return { kind: 'string', utf8: bytes(encoder.encode(value)), scalars: [...value].length };
    if (typeof value === 'number') return { kind: 'number', bits: float64Bits(value) };
    if (Array.isArray(value)) return { kind: 'array', items: value.map(shapeOf) };
    if (Object.hasOwn(value, '$type')) {
      const tag = value.$type;
      if (tag === 'bytes') {
        const data = base64Decode(String(value.base64));
        return { kind: 'bytes', length: data.length, sha256: bytes(sha256(data)) };
      }
      if (tag === 'int64' || tag === 'uint64')
        return { kind: tag, bigEndian: bytes(bigEndian(BigInt(String(value.decimal)))) };
      if (tag === 'float64') {
        const name = String(value.value);
        if (name === 'nan') return { kind: 'float64', class: 'nan' };
        return { kind: 'float64', class: name, bits: float64Bits(specials[name]!) };
      }
      if (tag === 'absent') return { kind: 'absent' };
      throw TypeError('Unknown authored tag');
    }
    const entries = Object.keys(value)
      .map((key) => ({ key: encoder.encode(key), value: shapeOf(value[key]!) }))
      .sort((a, b) => compareBytes(a.key, b.key));
    return {
      kind: 'object',
      entries: entries.map((entry) => ({ key: bytes(entry.key), value: entry.value })),
    };
  }
  const b = (values: number[]) => bytes(Uint8Array.from(values));
  const i64 = (decimal: string): Value => ({ $type: 'int64', decimal });
  const u64 = (decimal: string): Value => ({ $type: 'uint64', decimal });
  const f64 = (name: string): Value => ({ $type: 'float64', value: name });
  const absent: Value = { $type: 'absent' };
  const pattern = (length: number, salt: number) =>
    Uint8Array.from({ length }, (_, i) => (i * 37 + salt * 11 + 5) & 255);
  /** An object whose own keys are inserted in exactly this order. */
  const ordered = (pairs: [string, Value][]): Value => {
    const out: { [key: string]: Value } = {};
    for (const [key, item] of pairs)
      Object.defineProperty(out, key, {
        value: item,
        enumerable: true,
        writable: true,
        configurable: true,
      });
    return out;
  };
  const nest = (depth: number, leaf: Value): Value => (depth ? [nest(depth - 1, leaf)] : leaf);
  const fixed: { name: string; values: Value[] }[] = [
    { name: 'scalars-null-boolean', values: [null, true, false] },
    {
      name: 'strings-ascii-and-lookalikes',
      values: ['', 'a', 'q', 'hello world', '0', 'null', 'true', '$type', 'base64', 'absent'],
    },
    {
      name: 'strings-json-escapes',
      values: ['"', '\\', '/', '\b\f\n\r\t', '\u0000', '\u0001\u001f', '\u007f', '  '],
    },
    {
      name: 'strings-utf8-boundaries',
      values: ['\u0080', '߿', 'ࠀ', '퟿', '', '�', '￿', '\u{10000}', '\u{10ffff}', '﻿bom'],
    },
    {
      name: 'strings-no-normalization',
      values: [
        'é',
        'é',
        'Å',
        'Å',
        'ﬁ',
        '\u{1f469}‍\u{1f469}‍\u{1f467}',
        '\u{1f1e7}\u{1f1f7}',
        'العربية',
      ],
    },
    {
      name: 'numbers-safe-integers',
      values: [
        0, 1, -1, 2, 255, 256, 65535, 2147483647, -2147483648, 4294967295, 4294967296,
        9007199254740991, -9007199254740991,
      ],
    },
    {
      name: 'numbers-binary-fractions',
      values: [0.5, -0.5, 0.1, 0.2, 0.30000000000000004, 1 / 3, 2 / 3, 1e-7, 123456.789, -1.5e-10],
    },
    {
      name: 'numbers-extremes',
      values: [
        5e-324, -5e-324, 2.225073858507201e-308, 2.2250738585072014e-308, 4503599627370495.5,
        -4503599627370495.5,
      ],
    },
    {
      name: 'float64-tags',
      values: [f64('nan'), f64('infinity'), f64('-infinity'), f64('-0')],
    },
    {
      name: 'int64-boundaries',
      values: [
        '-9223372036854775808',
        '-9223372036854775807',
        '-9007199254740993',
        '-4294967296',
        '-2147483649',
        '-2147483648',
        '-1',
        '0',
        '1',
        '2147483647',
        '2147483648',
        '4294967295',
        '4294967296',
        '9007199254740993',
        '9223372036854775806',
        '9223372036854775807',
      ].map(i64),
    },
    {
      name: 'uint64-boundaries',
      values: [
        '0',
        '1',
        '255',
        '256',
        '4294967295',
        '4294967296',
        '9007199254740991',
        '9007199254740993',
        '9223372036854775807',
        '9223372036854775808',
        '9223372036854775809',
        '18446744073709551614',
        '18446744073709551615',
      ].map(u64),
    },
    {
      name: 'native-zero-kinds-distinct',
      values: [
        0,
        i64('0'),
        u64('0'),
        false,
        null,
        '',
        absent,
        b([]),
        [],
        {},
        f64('-0'),
        '0',
        5,
        i64('5'),
        u64('5'),
        '5',
        b([5]),
      ],
    },
    {
      name: 'bytes-lengths-0-to-32',
      values: Array.from({ length: 33 }, (_, n) => bytes(pattern(n, n))),
    },
    {
      name: 'bytes-every-single-byte',
      values: Array.from({ length: 256 }, (_, n) => b([n])),
    },
    {
      name: 'bytes-base64-alphabet-and-padding',
      values: [
        b([0xfb, 0xff]),
        b([0xff]),
        b([0xff, 0xff]),
        b([0xff, 0xff, 0xff]),
        b([0xf8, 0x3e, 0xff, 0xfb]),
        b([0x00]),
        b([0x00, 0x00]),
        b([0x00, 0x00, 0x00]),
        b([0xfc, 0x00, 0x3f]),
      ],
    },
    {
      name: 'bytes-large-payloads',
      values: [bytes(pattern(4096, 1)), bytes(pattern(60000, 2))],
    },
    {
      name: 'presence-object-fields',
      values: [
        ordered([
          ['a', null],
          ['b', absent],
          ['c', false],
          ['d', 0],
          ['e', ''],
          ['f', []],
          ['g', {}],
          ['h', b([])],
          ['i', i64('0')],
          ['j', u64('0')],
          ['k', f64('-0')],
        ]),
        ordered([['a', null]]),
        ordered([['b', absent]]),
        {},
      ],
    },
    {
      name: 'presence-nested-absent',
      values: [absent, [absent], [absent, null], ordered([['x', absent]]), [[absent], {}]],
    },
    {
      name: 'objects-utf8-key-order',
      values: [
        ordered([
          ['b', 1],
          ['a', 2],
          ['', 3],
          ['aa', 4],
          ['A', 5],
          ['Z', 6],
          ['é', 7],
          ['｡', 8],
          ['\u{1f600}', 9],
          ['\u0000', 10],
          ['~', 11],
          ['é', 12],
        ]),
      ],
    },
    {
      name: 'objects-insertion-order-irrelevant',
      values: [
        ordered([
          ['x', 1],
          ['y', b([1])],
          ['z', [null]],
        ]),
        ordered([
          ['z', [null]],
          ['x', 1],
          ['y', b([1])],
        ]),
      ],
    },
    {
      name: 'objects-prototype-like-keys',
      values: [
        ordered([
          ['__proto__', 1],
          ['constructor', 'c'],
          ['toString', null],
          ['hasOwnProperty', false],
          ['length', 3],
        ]),
      ],
    },
    {
      name: 'arrays-mixed-and-empty',
      values: [
        [1, 'a', null, [true, [b([9])]], ordered([['k', [i64('-1')]]])],
        [],
        [[]],
        [null],
        [absent],
        [{}],
      ],
    },
    {
      name: 'arrays-nesting-13',
      values: [nest(13, 7), nest(13, b([1, 2])), nest(6, ordered([['n', nest(6, 'leaf')]]))],
    },
    {
      name: 'budget-two-70000-byte-values',
      values: [bytes(pattern(70000, 3)), bytes(pattern(70000, 4))],
    },
    {
      name: 'budget-2500-small-values',
      values: Array.from({ length: 2500 }, (_, i) => (i % 3 ? i : `${i}`)),
    },
  ];
  // Retained xorshift32 generator; receipts contain each generated input.
  let state = valueFidelityScope.seed;
  const next = () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
  const stringPool = [
    'a',
    'Z',
    '0',
    ' ',
    '"',
    '\\',
    '\n',
    '\u0000',
    'é',
    'é',
    'λ',
    ' ',
    '￿',
    '\u{1f600}',
    '\u{10ffff}',
  ];
  const keyPool = ['a', 'b', 'A', '', 'k1', 'é', '｡', '\u{1f600}', '__proto__', '$t'];
  const generate = (depth: number): Value => {
    const kind = next() % (depth < 3 ? 12 : 10);
    if (kind === 0) return null;
    if (kind === 1) return next() % 2 === 0;
    if (kind === 2)
      return Array.from({ length: next() % 6 }, () => stringPool[next() % stringPool.length]).join(
        '',
      );
    if (kind === 3) {
      const mode = next() % 3;
      if (mode === 0) return (next() % 2001) / 8 - 125;
      if (mode === 1) return (next() % 2147483647) - 1073741823;
      return (next() % 1000000) / 997;
    }
    if (kind === 4) return bytes(Uint8Array.from({ length: next() % 41 }, () => next() & 255));
    if (kind === 5) {
      const raw = (BigInt(next()) << 32n) | BigInt(next());
      return i64(BigInt.asIntN(64, raw).toString());
    }
    if (kind === 6) return u64(((BigInt(next()) << 32n) | BigInt(next())).toString());
    if (kind === 7) return f64(['nan', 'infinity', '-infinity', '-0'][next() % 4]!);
    if (kind === 8) return absent;
    if (kind === 9) return next() % 5 === 0 ? 0 : '';
    if (kind === 10) return Array.from({ length: next() % 5 }, () => generate(depth + 1));
    const pairs: [string, Value][] = [];
    for (let i = next() % 5; i > 0; i--) {
      const key = keyPool[next() % keyPool.length]!;
      if (!pairs.some(([k]) => k === key)) pairs.push([key, generate(depth + 1)]);
    }
    return ordered(pairs);
  };
  const generated = Array.from({ length: valueFidelityScope.generatedBatches }, (_, batch) => ({
    name: `generated-seed-9e3779b9-batch-${batch}`,
    values: Array.from({ length: valueFidelityScope.generatedValuesPerBatch }, () => generate(0)),
  }));
  const tests = [...fixed, ...generated].map(({ name, values }) =>
    contractTest(`library.portability.value-fidelity/${name}@1`, async ({ subject, assert }) => {
      assert.equal(await subject.invoke(operation, { values }), { shapes: values.map(shapeOf) });
    }),
  );
  const repeated = [b([]), absent, null, i64('-9223372036854775808'), f64('-0'), ' '];
  tests.push(
    contractTest(
      'library.portability.value-fidelity/session-repeat-stability@1',
      async ({ subject, assert }) => {
        const expected = { shapes: repeated.map(shapeOf) };
        for (let round = 0; round < 3; round++)
          assert.equal(await subject.invoke(operation, { values: repeated }), expected);
      },
    ),
  );
  return { id: valueFidelityScope.id, version: valueFidelityScope.version, tests };
}
