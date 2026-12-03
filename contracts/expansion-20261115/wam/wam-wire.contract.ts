// Authored WAM wire contracts (expansion 2026-11-15, WAM lane).
// Expected bytes come from the WAM record grammar, IEEE-754 binary64, WHATWG UTF-8 and the
// explicitly labelled source characterizations below. No target encoder, round trip, retained
// output or library table supplies an expected value. Adapters receive operation inputs only.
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
interface Suite {
  id: string;
  version: number;
  tests: { id: string; run(context: Context): Promise<void> }[];
}

/** Tagged JavaScript input values. Missing, undefined, null, zero, -0 and NaN stay distinct. */
export type Js =
  | { js: 'null' }
  | { js: 'undefined' }
  | { js: 'object' }
  | { js: 'boolean'; value: boolean }
  | { js: 'number'; value: number }
  | { js: 'number'; special: 'nan' | 'infinity' | '-infinity' | '-0' }
  | { js: 'number'; decimal: string }
  | { js: 'string'; parts: { units: number[]; count: number }[] };
/** Portable stream values: the common domain of the web encoder, core buffer and libraries. */
export type Pv =
  | { t: 'null' }
  | { t: 'int'; v: number }
  | { t: 'float'; v: number }
  | { t: 'bool'; v: boolean }
  | { t: 'str'; parts: { units: number[]; count: number }[] };
export type CaseScope = 'wire-grammar' | 'source-characterization';
export interface WamCaseRow {
  id: string;
  suite: string;
  scope: CaseScope;
  family: string;
  probes: number;
  input: Value;
  operation: string;
}

export const wamWireScope = {
  lane: 'expansion-20261115/wam',
  version: 1,
  operations: {
    webProtocol: 'wa.wam.web-protocol.write@1',
    coreBuffer: 'wa.wam.core-buffer.write@1',
    stream: 'wa.wam.stream.encode@1',
  },
  suites: {
    webNumeric: 'wa.wam.web-record-numeric-v1',
    webText: 'wa.wam.web-record-text-v1',
    core: 'wa.wam.core-buffer-v1',
    stream: 'wa.wam.stream-portable-v1',
  },
  oracle: {
    grammar:
      'WAM record = flag byte (bits0-1 kind global/event/field, bit2 last/extended, bit3 two-byte id, bits4-7 value type) + id (uint8 or uint16 LE) + payload. Types 0 null,1 zero,2 one,3 int8,4 int16LE,5 int32LE,6 int64LE,7 float64LE,8/9/10 UTF-8 with uint8/uint16LE/uint32LE byte length. Header = "WAM", protocol 5, stream id uint8, sequence uint16LE, channel byte.',
    numbers:
      'IEEE-754 binary64 little-endian bytes from DataView and two-complement integers from BigInt arithmetic; no target arithmetic.',
    text: 'WHATWG UTF-8 encoding of the JavaScript UTF-16 code units, lone surrogates replaced by EF BF BD.',
    characterization:
      'Rows labelled source-characterization encode reviewed WA source decisions (boolean/object writes ignored by the web writer, -0 as the zero record, non-int32 numbers as float64 on the web path and int64 on the core path, WABinary integer guards, partial prefixes before a thrown write, numUtf8Bytes of non-strings). A disagreement is a source change or a library divergence, not a security or server-acceptance claim.',
    decoder:
      'An independent record decoder projects observed and expected bytes for diagnostics; byte equality remains the authoritative assertion.',
  },
  domains: {
    recordIds: [0, 255, 256, 65535],
    largeTextIds: [0, 65535],
    largeTextEventFieldIds: [65535],
    invalidIds: ['65536', '-1', '1.5', 'NaN', '"5"', '256.5'],
    headerChannels: ['regular', 'realtime', 'private', 'REGULAR', 'undefined'],
    headerStreamIds: [0, 1, 255],
    headerSequences: [0, 1, 255, 256, 65535],
    fieldTypes: ['INT=0', 'BOOL=1', 'STRING=2', 'FLOAT=3', '7', '"INT"'],
    nullMaskWidth: 4,
    fuzzSeeds: 16,
    gkxWeightAssignments: [
      '26258=false,26259=false',
      '26258=false,26259=true',
      '26258=true,26259=false',
      '26258=true,26259=true',
    ],
  },
  gaps: [
    'No WAM decoder ships in the selected WA web closure; the decoder here is an authored diagnostic, not a target operation.',
    'WAWebWamLibContext global deltas, sampling weights, private-stats ids, timer omission and WAWebWam rotation (50,000-byte budget) are outside these operations.',
    'WAWam core manager batching/drop/sink transitions depend on Promise -> cr:6640 at 1054085650 and remain unexecuted here.',
    'Event weight inputs derived from the E2eMessageSend descriptor under four GKX assignments are synthetic injections; defineEvents gate execution is not part of these operations.',
    'Arbitrary numbers, strings, ids and write histories are unbounded; listed classes are boundary probes, not exhaustive value coverage.',
    'Server ingestion, telemetry delivery, browser bootstrap, current primary provider closure and security claims are unqualified.',
  ],
} as const;

// ---------------------------------------------------------------------------------------------
// Input constructors.
const units = (text: string) => Array.from({ length: text.length }, (_, i) => text.charCodeAt(i));
export const jsNull: Js = { js: 'null' };
export const jsUndefined: Js = { js: 'undefined' };
export const jsObject: Js = { js: 'object' };
export const jsBool = (value: boolean): Js => ({ js: 'boolean', value });
export function jsNumber(n: number): Js {
  if (Number.isNaN(n)) return { js: 'number', special: 'nan' };
  if (n === Infinity) return { js: 'number', special: 'infinity' };
  if (n === -Infinity) return { js: 'number', special: '-infinity' };
  if (Object.is(n, -0)) return { js: 'number', special: '-0' };
  if (Number.isInteger(n) && !Number.isSafeInteger(n))
    return { js: 'number', decimal: BigInt(n).toString() };
  return { js: 'number', value: n };
}
export const jsString = (text: string, count = 1): Js => ({
  js: 'string',
  parts: [{ units: units(text), count }],
});
const pvString = (text: string, count = 1): Pv => ({
  t: 'str',
  parts: [{ units: units(text), count }],
});
/** The contract's own reconstruction of an input value for the oracle. */
export function jsValue(value: Js): unknown {
  switch (value.js) {
    case 'null':
      return null;
    case 'undefined':
      return undefined;
    case 'object':
      return {};
    case 'boolean':
      return value.value;
    case 'string':
      return value.parts.map((p) => String.fromCharCode(...p.units).repeat(p.count)).join('');
    case 'number':
      if ('special' in value)
        return { nan: NaN, infinity: Infinity, '-infinity': -Infinity, '-0': -0 }[value.special];
      if ('decimal' in value) return Number(value.decimal);
      return value.value;
  }
}
const textUnits = (parts: { units: number[]; count: number }[]) => {
  const out: number[] = [];
  for (const p of parts) for (let i = 0; i < p.count; i++) out.push(...p.units);
  return out;
};

// ---------------------------------------------------------------------------------------------
// Independent oracle primitives.
export function utf8(codeUnits: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < codeUnits.length; i++) {
    const u = codeUnits[i]!,
      next = codeUnits[i + 1];
    if (u >= 0xd800 && u <= 0xdbff && next !== undefined && next >= 0xdc00 && next <= 0xdfff) {
      const cp = 0x10000 + ((u - 0xd800) << 10) + (next - 0xdc00);
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 63),
        0x80 | ((cp >> 6) & 63),
        0x80 | (cp & 63),
      );
      i++;
    } else if (u >= 0xd800 && u <= 0xdfff) out.push(0xef, 0xbf, 0xbd);
    else if (u < 0x80) out.push(u);
    else if (u < 0x800) out.push(0xc0 | (u >> 6), 0x80 | (u & 63));
    else out.push(0xe0 | (u >> 12), 0x80 | ((u >> 6) & 63), 0x80 | (u & 63));
  }
  return out;
}
const le = (n: bigint, width: number) => {
  const out: number[] = [];
  let x = BigInt.asUintN(width * 8, n);
  for (let i = 0; i < width; i++) {
    out.push(Number(x & 255n));
    x >>= 8n;
  }
  return out;
};
export function float64(n: number): number[] {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, n, true);
  return Array.from(new Uint8Array(view.buffer));
}
export const header = (id: number, flag: number) =>
  id < 256 ? [flag, id] : [flag | 8, ...le(BigInt(id), 2)];
function stringRecord(flag: number, id: number, bytes: number[]) {
  const n = bytes.length;
  return n < 256
    ? [...header(id, flag | 128), n, ...bytes]
    : n < 65536
      ? [...header(id, flag | 144), ...le(BigInt(n), 2), ...bytes]
      : [...header(id, flag | 160), ...le(BigInt(n), 4), ...bytes];
}
export function int32Record(flag: number, id: number, n: number) {
  if (n === 0) return header(id, flag | 16);
  if (n === 1) return header(id, flag | 32);
  if (n >= -128 && n < 128) return [...header(id, flag | 48), ...le(BigInt(n), 1)];
  if (n >= -32768 && n < 32768) return [...header(id, flag | 64), ...le(BigInt(n), 2)];
  return [...header(id, flag | 80), ...le(BigInt(n), 4)];
}
export const floatRecord = (flag: number, id: number, n: number) => [
  ...header(id, flag | 112),
  ...float64(n),
];
export const WAM_HEADER = [0x57, 0x41, 0x4d, 5];

/** Thrown-value model for WABinary integer guards (source characterization of WABinary G). */
class Thrown {
  readonly message: string;
  constructor(message: string) {
    this.message = message;
  }
}
function guard(value: unknown, low: number, high: number, label: string) {
  if (
    typeof value !== 'number' ||
    value !== value ||
    Math.floor(value) !== value ||
    value < low ||
    value >= high
  )
    throw new Thrown(
      typeof value === 'string'
        ? 'TyperError WriteError: string "' + value + '" is not a valid ' + label
        : 'TypeError WriteError: ' + String(value) + ' is not a valid ' + label,
    );
}
/** Emits header bytes exactly as WABinary would write them, including a prefix before a guard throw. */
function writeHeader(out: number[], id: unknown, flag: number) {
  if ((id as number) < 256) {
    out.push(flag);
    guard(id, 0, 256, 'uint8');
    out.push(id as number);
  } else {
    out.push(flag | 8);
    guard(id, 0, 65536, 'uint16');
    out.push(...le(BigInt(id as number), 2));
  }
}

// Web protocol (WAWebWamLibProtocol over a little-endian WABinary).
export interface WebWrite {
  fn: 'global' | 'event' | 'field';
  id: Js;
  value: Js;
  flag: boolean;
}
export interface ThrownRecord {
  index: number;
  name: string;
  message: string;
}
export function webExpected(writes: WebWrite[]): { bytes: number[]; thrown: ThrownRecord | null } {
  const out: number[] = [];
  for (let index = 0; index < writes.length; index++) {
    const w = writes[index]!,
      id = jsValue(w.id),
      value = jsValue(w.value);
    const flag = w.fn === 'global' ? 0 : w.fn === 'event' ? (w.flag ? 1 : 5) : w.flag ? 2 : 6;
    try {
      if (value == null) {
        if (flag === 0) writeHeader(out, id, 0);
      } else if (typeof value === 'number' && value === (value | 0)) {
        const kind =
          value === 0
            ? 16
            : value === 1
              ? 32
              : value >= -128 && value < 128
                ? 48
                : value >= -32768 && value < 32768
                  ? 64
                  : 80;
        writeHeader(out, id, flag | kind);
        if (kind === 48) out.push(...le(BigInt(value), 1));
        else if (kind === 64) out.push(...le(BigInt(value), 2));
        else if (kind === 80) out.push(...le(BigInt(value), 4));
      } else if (typeof value === 'number') {
        writeHeader(out, id, flag | 112);
        out.push(...float64(value));
      } else if (typeof value === 'string') {
        const body = utf8(units(value)),
          n = body.length;
        writeHeader(out, id, flag | (n < 256 ? 128 : n < 65536 ? 144 : 160));
        out.push(...le(BigInt(n), n < 256 ? 1 : n < 65536 ? 2 : 4), ...body);
      }
    } catch (error) {
      if (!(error instanceof Thrown)) throw error;
      return { bytes: out, thrown: { index, name: 'Error', message: error.message } };
    }
  }
  return { bytes: out, thrown: null };
}

// Core buffer (WAWamBuffer over a little-endian WABinary).
export interface CoreEventField {
  id: number;
  type: Js;
  value: Js;
}
export type CoreWrite =
  | { fn: 'global'; id: Js; value: Js }
  | { fn: 'event'; commitTimeMs: Js; id: number; value: Js; fields: CoreEventField[] }
  | { fn: 'finalize' };
export interface CoreCase {
  channel: Js;
  streamId: Js;
  sequence: Js;
  initialGlobals: { id: number; value: Js }[];
  writes: CoreWrite[];
}
export interface CoreResult {
  constructed: boolean;
  thrown: ThrownRecord | null;
  bytes: number[] | null;
  size: number | null;
  key: { streamId: Js; sequenceNumber: Js; channel: Js } | null;
  hasEvents: boolean | null;
  isFinalized: boolean | null;
}
function coreInt(out: number[], id: unknown, flag: number, r: unknown) {
  const x = r as number;
  if (x === 0) writeHeader(out, id, flag | 16);
  else if (x === 1) writeHeader(out, id, flag | 32);
  else if (-128 <= x && x < 128) {
    writeHeader(out, id, flag | 48);
    guard(r, -128, 128, 'signed int8');
    out.push(...le(BigInt(x), 1));
  } else if (-32768 <= x && x < 32768) {
    writeHeader(out, id, flag | 64);
    guard(r, -32768, 32768, 'signed int16');
    out.push(...le(BigInt(x), 2));
  } else if (-2147483648 <= x && x < 2147483648) {
    writeHeader(out, id, flag | 80);
    guard(r, -2147483648, 2147483648, 'signed int32');
    out.push(...le(BigInt(x), 4));
  } else {
    writeHeader(out, id, flag | 96);
    guard(r, -0x8000000000000000, 0x8000000000000000, 'signed int64');
    out.push(...le(BigInt(x), 8));
  }
}
/** numUtf8Bytes of a non-string reads `.length`; for numbers/booleans that is undefined, so 0. */
function coreString(out: number[], id: unknown, flag: number, r: unknown) {
  const body = typeof r === 'string' ? utf8(units(r)) : [],
    n = body.length;
  writeHeader(out, id, flag | (n < 256 ? 128 : n < 65536 ? 144 : 160));
  out.push(...le(BigInt(n), n < 256 ? 1 : n < 65536 ? 2 : 4), ...body);
}
const coreFloat = (out: number[], id: unknown, flag: number, r: unknown) => {
  writeHeader(out, id, flag | 112);
  out.push(...float64(Number(r)));
};
function coreGlobal(out: number[], id: unknown, value: unknown) {
  if (value == null) writeHeader(out, id, 0);
  else if (typeof value === 'string') coreString(out, id, 0, value);
  else if (typeof value === 'number') coreInt(out, id, 0, value);
  else if (typeof value === 'boolean') coreInt(out, id, 0, value ? 1 : 0);
  else throw new Thrown('Incorrect value type ' + typeof value);
}
export function coreExpected(c: CoreCase): CoreResult {
  const channel = jsValue(c.channel),
    streamId = jsValue(c.streamId),
    sequence = jsValue(c.sequence);
  const out: number[] = [...WAM_HEADER];
  let hasEvents = false,
    finalized = false;
  try {
    guard(streamId, 0, 256, 'uint8');
    out.push(streamId as number);
    guard(sequence, 0, 65536, 'uint16');
    out.push(...le(BigInt(sequence as number), 2));
    out.push(channel === 'regular' ? 0 : channel === 'realtime' ? 1 : 2);
    for (const g of c.initialGlobals) coreGlobal(out, g.id, jsValue(g.value));
  } catch (error) {
    if (!(error instanceof Thrown)) throw error;
    return {
      constructed: false,
      thrown: { index: -1, name: 'Error', message: error.message },
      bytes: null,
      size: null,
      key: null,
      hasEvents: null,
      isFinalized: null,
    };
  }
  const done = (thrown: ThrownRecord | null): CoreResult => ({
    constructed: true,
    thrown,
    bytes: out,
    size: out.length,
    key: { streamId: c.streamId, sequenceNumber: c.sequence, channel: c.channel },
    hasEvents,
    isFinalized: finalized,
  });
  for (let index = 0; index < c.writes.length; index++) {
    const w = c.writes[index]!;
    try {
      if (w.fn === 'finalize') finalized = true;
      else if (w.fn === 'global') coreGlobal(out, jsValue(w.id), jsValue(w.value));
      else {
        coreInt(out, 47, 0, Math.floor((jsValue(w.commitTimeMs) as number) / 1e3));
        let last = -1;
        w.fields.forEach((f, i) => {
          if (jsValue(f.value) != null) last = i;
        });
        coreInt(out, w.id, last === -1 ? 5 : 1, jsValue(w.value));
        w.fields.forEach((f, i) => {
          const v = jsValue(f.value);
          if (v == null) return;
          const flag = i === last ? 6 : 2,
            type = jsValue(f.type);
          if (type === 0) coreInt(out, f.id, flag, v);
          else if (type === 1) coreInt(out, f.id, flag, v ? 1 : 0);
          else if (type === 2) coreString(out, f.id, flag, v);
          else coreFloat(out, f.id, flag, v);
        });
        hasEvents = true;
      }
    } catch (error) {
      if (!(error instanceof Thrown)) throw error;
      return done({ index, name: 'Error', message: error.message });
    }
  }
  return done(null);
}

// Portable stream (header + ordered globals, commit time and event records).
export interface StreamEvent {
  globals: { id: number; value: Pv }[];
  commitTimeMs: number;
  id: number;
  weight: number;
  fields: { id: number; value: Pv }[];
}
export interface StreamInput {
  protocolVersion: 5;
  streamId: 1;
  channel: 'regular';
  sequence: number;
  events: StreamEvent[];
}
function pvRecord(out: number[], flag: number, id: number, v: Pv) {
  if (v.t === 'null') out.push(...header(id, flag));
  else if (v.t === 'int') out.push(...int32Record(flag, id, v.v));
  else if (v.t === 'bool') out.push(...int32Record(flag, id, v.v ? 1 : 0));
  else if (v.t === 'float') out.push(...floatRecord(flag, id, v.v));
  else out.push(...stringRecord(flag, id, utf8(textUnits(v.parts))));
}
export function streamExpected(s: StreamInput): number[] {
  const out = [...WAM_HEADER, 1, ...le(BigInt(s.sequence), 2), 0];
  for (const e of s.events) {
    for (const g of e.globals) pvRecord(out, 0, g.id, g.value);
    out.push(...int32Record(0, 47, Math.floor(e.commitTimeMs / 1000)));
    const present = e.fields.filter((f) => f.value.t !== 'null');
    out.push(...int32Record(present.length ? 1 : 5, e.id, -e.weight));
    present.forEach((f, i) => pvRecord(out, i === present.length - 1 ? 6 : 2, f.id, f.value));
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Independent decoder and digests (diagnostic projection; bytes equality stays authoritative).
const K = Uint32Array.from(
  '428a2f98 71374491 b5c0fbcf e9b5dba5 3956c25b 59f111f1 923f82a4 ab1c5ed5 d807aa98 12835b01 243185be 550c7dc3 72be5d74 80deb1fe 9bdc06a7 c19bf174 e49b69c1 efbe4786 0fc19dc6 240ca1cc 2de92c6f 4a7484aa 5cb0a9dc 76f988da 983e5152 a831c66d b00327c8 bf597fc7 c6e00bf3 d5a79147 06ca6351 14292967 27b70a85 2e1b2138 4d2c6dfc 53380d13 650a7354 766a0abb 81c2c92e 92722c85 a2bfe8a1 a81a664b c24b8b70 c76c51a3 d192e819 d6990624 f40e3585 106aa070 19a4c116 1e376c08 2748774c 34b0bcb5 391c0cb3 4ed8aa4a 5b9cca4f 682e6ff3 748f82ee 78a5636f 84c87814 8cc70208 90befffa a4506ceb bef9a3f7 c67178f2'
    .split(' ')
    .map((h) => parseInt(h, 16)),
);
/** FIPS 180-4 SHA-256 for bounded diagnostic summaries of large observed payloads. */
export function sha256Hex(data: ArrayLike<number>): string {
  const bitLength = data.length * 8,
    padded = new Uint8Array(((data.length + 9 + 63) >> 6) << 6);
  for (let i = 0; i < data.length; i++) padded[i] = data[i]!;
  padded[data.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 4, bitLength >>> 0);
  view.setUint32(padded.length - 8, Math.floor(bitLength / 2 ** 32));
  const h = Uint32Array.from([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
      0x5be0cd19,
    ]),
    w = new Uint32Array(64);
  const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));
  for (let block = 0; block < padded.length; block += 64) {
    for (let i = 0; i < 16; i++) w[i] = view.getUint32(block + i * 4);
    for (let i = 16; i < 64; i++) {
      const a = w[i - 15]!,
        b = w[i - 2]!;
      w[i] =
        (w[i - 16]! +
          (rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3)) +
          w[i - 7]! +
          (rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10))) >>>
        0;
    }
    let [a, b, c, d, e, f, g, k] = Array.from(h) as [
      number,
      number,
      number,
      number,
      number,
      number,
      number,
      number,
    ];
    for (let i = 0; i < 64; i++) {
      const t1 =
          (k + (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) + ((e & f) ^ (~e & g)) + K[i]! + w[i]!) >>>
          0,
        t2 = ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0;
      k = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, k].forEach((x, i) => (h[i] = (h[i]! + x) >>> 0));
  }
  return Array.from(h, (x) => x.toString(16).padStart(8, '0')).join('');
}
const hex = (b: ArrayLike<number>) =>
  Array.from(b as number[], (x) => x.toString(16).padStart(2, '0')).join('');
/** Decodes WAM records; the result is plain data, never thrown, so assertions classify mismatches. */
export function decodeWam(bytes: Uint8Array, withHeader: boolean): Value {
  const records: Value[] = [];
  let at = 0,
    head: Value = null;
  const need = (n: number) => {
    if (at + n > bytes.length) throw new RangeError('truncated');
  };
  const u = (n: number) => {
    need(n);
    let x = 0n;
    for (let i = n - 1; i >= 0; i--) x = (x << 8n) | BigInt(bytes[at + i]!);
    at += n;
    return x;
  };
  try {
    if (withHeader) {
      need(8);
      head = {
        magic: hex(bytes.subarray(0, 3)),
        protocol: bytes[3]!,
        streamId: bytes[4]!,
        sequenceLE: bytes[5]! | (bytes[6]! << 8),
        channel: bytes[7]!,
      };
      at = 8;
    }
    while (at < bytes.length) {
      const flag = bytes[at++]!,
        id = Number(u(flag & 8 ? 2 : 1)),
        type = flag >> 4,
        kind = ['global', 'event', 'field', 'reserved'][flag & 3]!;
      let value: Value;
      if (type === 0) value = { type: 'null' };
      else if (type === 1) value = { type: 'zero' };
      else if (type === 2) value = { type: 'one' };
      else if (type >= 3 && type <= 6) {
        const width = [1, 2, 4, 8][type - 3]!,
          raw = BigInt.asIntN(width * 8, u(width));
        value = { type: ['int8', 'int16', 'int32', 'int64'][type - 3]!, decimal: raw.toString() };
      } else if (type === 7) {
        need(8);
        value = { type: 'float64', hex: hex(bytes.subarray(at, at + 8)) };
        at += 8;
      } else if (type >= 8 && type <= 10) {
        const n = Number(u([1, 2, 4][type - 8]!));
        need(n);
        const body = bytes.subarray(at, at + n);
        at += n;
        value =
          n <= 64
            ? { type: ['str8', 'str16', 'str32'][type - 8]!, bytes: n, hex: hex(body) }
            : { type: ['str8', 'str16', 'str32'][type - 8]!, bytes: n, sha256: sha256Hex(body) };
      } else return { header: head, records, error: 'reserved-value-type-' + type, offset: at };
      records.push({ kind, last: (flag & 4) !== 0, extendedId: (flag & 8) !== 0, id, value });
      if (records.length > 512)
        return { header: head, records: records.slice(0, 8), error: 'record-budget', offset: at };
    }
  } catch {
    return { header: head, records, error: 'truncated', offset: at };
  }
  return { header: head, records, error: null, offset: at };
}
function portableBytes(value: unknown): Uint8Array | null {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).sort().join(',') !== '$type,base64' ||
    (value as Record<string, unknown>).$type !== 'bytes' ||
    typeof (value as Record<string, unknown>).base64 !== 'string'
  )
    return null;
  const text = (value as { base64: string }).base64;
  if (text.length > 100000 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text) || text.length % 4) return null;
  const binary = atob(text),
    out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}
const summary = (b: ArrayLike<number>): Value => ({
  bytes: b.length,
  sha256: sha256Hex(b),
  head: Array.from(b as number[]).slice(0, 24),
  tail: Array.from(b as number[]).slice(-24),
});
const field = (value: unknown, key: string): unknown =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? (value as Record<string, unknown>)[key]
    : { missingField: key };
/** Byte assertion: direct for bounded payloads, digest summary beyond the portable array budget. */
function assertWire(
  assert: Context['assert'],
  observed: unknown,
  expected: number[],
  withHeader: boolean,
  label: Value,
) {
  const got = portableBytes(observed);
  assert.equal(
    { label, records: got ? decodeWam(got, withHeader) : { notPortableBytes: true } },
    { label, records: decodeWam(Uint8Array.from(expected), withHeader) },
  );
  if (expected.length <= 8192) assert.bytesEqual(observed, Uint8Array.from(expected));
  else assert.equal(got ? summary(got) : { notPortableBytes: true }, summary(expected));
}

// ---------------------------------------------------------------------------------------------
// Case generation. All products are complete over the listed finite classes.
const numericClasses: { name: string; value: Js; scope: CaseScope }[] = [
  ...[
    0, 1, -1, 2, 127, 128, -128, -129, 255, 256, 32767, 32768, -32768, -32769, 65535, 65536,
    2147483647, -2147483648,
  ].map((n) => ({ name: 'int32-' + n, value: jsNumber(n), scope: 'wire-grammar' as const })),
  ...[0.5, -0.5, 1.5, -2.25, 5e-324, 1.7976931348623157e308, 1e-300].map((n, i) => ({
    name: 'fraction-' + i,
    value: jsNumber(n),
    scope: 'wire-grammar' as const,
  })),
  ...[2147483648, -2147483649, 4294967296, 9007199254740991, -9007199254740991, 2 ** 53, 1e21].map(
    (n, i) => ({
      name: 'beyond-int32-' + i,
      value: jsNumber(n),
      scope: 'source-characterization' as const,
    }),
  ),
  ...(['-0', 'nan', 'infinity', '-infinity'] as const).map((special) => ({
    name: 'special-' + special,
    value: { js: 'number', special } as Js,
    scope: 'source-characterization' as const,
  })),
];
const textClasses: { name: string; value: Js; scope: CaseScope; large?: true }[] = [
  { name: 'empty', value: jsString(''), scope: 'wire-grammar' },
  { name: 'ascii-1', value: jsString('a'), scope: 'wire-grammar' },
  { name: 'ascii-255', value: jsString('Z', 255), scope: 'wire-grammar' },
  { name: 'ascii-256', value: jsString('Z', 256), scope: 'wire-grammar' },
  { name: 'ascii-65535', value: jsString('Z', 65535), scope: 'wire-grammar', large: true },
  { name: 'ascii-65536', value: jsString('Z', 65536), scope: 'wire-grammar', large: true },
  { name: 'two-byte-254', value: jsString('é', 127), scope: 'wire-grammar' },
  { name: 'two-byte-256', value: jsString('é', 128), scope: 'wire-grammar' },
  { name: 'three-byte-255', value: jsString('€', 85), scope: 'wire-grammar' },
  { name: 'three-byte-258', value: jsString('€', 86), scope: 'wire-grammar' },
  { name: 'two-byte-65536', value: jsString('é', 32768), scope: 'wire-grammar', large: true },
  { name: 'astral-pair', value: jsString('😀'), scope: 'wire-grammar' },
  { name: 'max-scalar', value: jsString('􏿿'), scope: 'wire-grammar' },
  { name: 'utf8-boundaries', value: jsString('\u0000\u007f\u0080߿ࠀ￿'), scope: 'wire-grammar' },
  { name: 'lone-high', value: jsString('\ud800'), scope: 'source-characterization' },
  { name: 'lone-low', value: jsString('\udfff'), scope: 'source-characterization' },
  { name: 'high-at-end', value: jsString('a\ud800'), scope: 'source-characterization' },
  { name: 'reversed-pair', value: jsString('\udc00\ud800'), scope: 'source-characterization' },
];
const otherClasses: { name: string; value: Js; scope: CaseScope }[] = [
  { name: 'null', value: jsNull, scope: 'wire-grammar' },
  { name: 'undefined', value: jsUndefined, scope: 'source-characterization' },
  { name: 'true', value: jsBool(true), scope: 'source-characterization' },
  { name: 'false', value: jsBool(false), scope: 'source-characterization' },
  { name: 'object', value: jsObject, scope: 'source-characterization' },
];
const fnVariants = {
  global: [false],
  event: [true, false],
  field: [true, false],
} as const;
function webRowsFor(
  suite: string,
  classes: { name: string; value: Js; scope: CaseScope; large?: true }[],
): WamCaseRow[] {
  const rows: WamCaseRow[] = [];
  for (const c of classes)
    for (const fn of ['global', 'event', 'field'] as const) {
      // Large payloads keep at most two sequences per observation (portable 256,000-byte budget).
      const ids = !c.large
        ? wamWireScope.domains.recordIds
        : fn === 'global'
          ? wamWireScope.domains.largeTextIds
          : wamWireScope.domains.largeTextIds.slice(1);
      const sequences: Value[] = [];
      for (const flag of fnVariants[fn])
        for (const id of ids)
          sequences.push({
            writes: [{ fn, id: jsNumber(id), value: c.value, flag }] as unknown as Value,
          });
      // A null/undefined event or field write is source-characterized: the web writer emits no record.
      const scope: CaseScope =
        c.scope === 'wire-grammar' && !(c.name === 'null' && fn !== 'global')
          ? 'wire-grammar'
          : 'source-characterization';
      rows.push({
        id: `${suite}/${scope}/${fn}-${c.name}@1`,
        suite,
        scope,
        family: 'web-record-value-class',
        probes: sequences.length,
        operation: wamWireScope.operations.webProtocol,
        input: { sequences },
      });
    }
  return rows;
}
/** Deterministic xorshift32; seeds are listed in the scope. */
function prng(seed: number) {
  let x = seed >>> 0 || 1;
  return (n: number) => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x % n;
  };
}
function webCompositionRows(suite: string): WamCaseRow[] {
  const ids = [0, 1, 47, 255, 256, 4358, 65535],
    values: Js[] = [
      jsNumber(0),
      jsNumber(1),
      jsNumber(-1),
      jsNumber(300),
      jsNumber(-70000),
      jsNumber(0.25),
      jsString(''),
      jsString('wam'),
      jsString('é😀'),
      jsNull,
    ];
  const rows: WamCaseRow[] = [];
  for (let seed = 1; seed <= wamWireScope.domains.fuzzSeeds; seed++) {
    const r = prng(0x9e3779b9 ^ (seed * 2654435761));
    const writes: WebWrite[] = [];
    const globals = 1 + r(3);
    for (let i = 0; i < globals; i++)
      writes.push({
        fn: 'global',
        id: jsNumber(ids[r(ids.length)]!),
        value: values[r(values.length)]!,
        flag: false,
      });
    const fields = r(5);
    writes.push({
      fn: 'event',
      id: jsNumber(ids[r(ids.length)]!),
      value: jsNumber(-(1 + r(1000))),
      flag: fields > 0,
    });
    for (let i = 0; i < fields; i++)
      writes.push({
        fn: 'field',
        id: jsNumber(ids[r(ids.length)]!),
        value: values[r(values.length)]!,
        flag: i < fields - 1,
      });
    rows.push({
      id: `${suite}/wire-grammar/composed-seed-${seed}@1`,
      suite,
      scope: 'wire-grammar',
      family: 'web-record-generated-sequence',
      probes: writes.length,
      operation: wamWireScope.operations.webProtocol,
      input: { sequences: [{ writes: writes as unknown as Value }] },
    });
  }
  return rows;
}
function webIdErrorRows(suite: string): WamCaseRow[] {
  const bad: [string, Js][] = [
    ['65536', jsNumber(65536)],
    ['minus-1', jsNumber(-1)],
    ['fraction', jsNumber(1.5)],
    ['nan', jsNumber(NaN)],
    ['string-5', jsString('5')],
    ['extended-fraction', jsNumber(256.5)],
  ];
  const rows: WamCaseRow[] = [];
  for (const [name, id] of bad)
    for (const [fn, value, flag] of [
      ['global', jsNumber(7), false],
      ['event', jsNumber(-1), true],
      ['field', jsString('x'), false],
    ] as const)
      rows.push({
        id: `${suite}/source-characterization/id-guard-${fn}-${name}@1`,
        suite,
        scope: 'source-characterization',
        family: 'web-record-id-guard',
        probes: 1,
        operation: wamWireScope.operations.webProtocol,
        input: {
          sequences: [
            {
              writes: [
                { fn: 'global', id: jsNumber(3), value: jsNumber(2), flag: false },
                { fn, id, value, flag },
                { fn: 'global', id: jsNumber(4), value: jsNumber(5), flag: false },
              ] as unknown as Value,
            },
          ],
        },
      });
  return rows;
}

// Core buffer rows.
const coreCase = (c: Partial<CoreCase> & Pick<CoreCase, 'writes'>): CoreCase => ({
  channel: jsString('regular'),
  streamId: jsNumber(1),
  sequence: jsNumber(7),
  initialGlobals: [],
  ...c,
});
const intField = (id: number, value: Js): CoreEventField => ({ id, type: jsNumber(0), value });
const event = (
  fields: CoreEventField[],
  extra: Partial<{ commitTimeMs: Js; id: number; value: Js }> = {},
): CoreWrite => ({
  fn: 'event',
  commitTimeMs: jsNumber(1700000000123),
  id: 4358,
  value: jsNumber(-1),
  fields,
  ...extra,
});
function coreRows(suite: string): WamCaseRow[] {
  const rows: WamCaseRow[] = [];
  const add = (scope: CaseScope, family: string, name: string, cases: CoreCase[]) =>
    rows.push({
      id: `${suite}/${scope}/${name}@1`,
      suite,
      scope,
      family,
      probes: cases.length,
      operation: wamWireScope.operations.coreBuffer,
      input: { cases: cases as unknown as Value },
    });
  const channels: [string, Js][] = [
    ['regular', jsString('regular')],
    ['realtime', jsString('realtime')],
    ['private', jsString('private')],
    ['uppercase', jsString('REGULAR')],
    ['undefined', jsUndefined],
  ];
  for (const [name, channel] of channels)
    for (const streamId of wamWireScope.domains.headerStreamIds)
      add(
        name === 'regular' || name === 'realtime' ? 'wire-grammar' : 'source-characterization',
        'core-header-product',
        `header-${name}-stream-${streamId}`,
        wamWireScope.domains.headerSequences.map((sequence) =>
          coreCase({
            channel,
            streamId: jsNumber(streamId),
            sequence: jsNumber(sequence),
            writes: [],
          }),
        ),
      );
  for (const [name, streamId, sequence] of [
    ['stream-256', jsNumber(256), jsNumber(0)],
    ['stream-minus-1', jsNumber(-1), jsNumber(0)],
    ['stream-fraction', jsNumber(1.5), jsNumber(0)],
    ['stream-string', jsString('1'), jsNumber(0)],
    ['stream-nan', jsNumber(NaN), jsNumber(0)],
    ['sequence-65536', jsNumber(1), jsNumber(65536)],
    ['sequence-minus-1', jsNumber(1), jsNumber(-1)],
    ['sequence-fraction', jsNumber(1), jsNumber(0.5)],
    ['sequence-string', jsNumber(1), jsString('1')],
    ['sequence-undefined', jsNumber(1), jsUndefined],
  ] as [string, Js, Js][])
    add('source-characterization', 'core-header-guard', `header-guard-${name}`, [
      coreCase({ streamId, sequence, writes: [] }),
    ]);
  const globalClasses: [string, Js, CaseScope][] = [
    ...[2147483648, -2147483649, 4294967296, 9007199254740991, -9007199254740991].map(
      (n, i) => ['int64-' + i, jsNumber(n), 'source-characterization'] as [string, Js, CaseScope],
    ),
    ...[
      '9007199254740992',
      '4611686018427387904',
      '9223372036854774784',
      '-9223372036854775808',
      '9223372036854775808',
      '-9223372036854777856',
    ].map(
      (d, i) =>
        ['int64-decimal-' + i, { js: 'number', decimal: d } as Js, 'source-characterization'] as [
          string,
          Js,
          CaseScope,
        ],
    ),
    ...[0.5, 200.5, 70000.5, 3000000000.5, 1e-300].map(
      (n, i) =>
        ['fraction-width-' + i, jsNumber(n), 'source-characterization'] as [string, Js, CaseScope],
    ),
    ...(['-0', 'nan', 'infinity', '-infinity'] as const).map(
      (s) =>
        ['special-' + s, { js: 'number', special: s } as Js, 'source-characterization'] as [
          string,
          Js,
          CaseScope,
        ],
    ),
    ['true', jsBool(true), 'source-characterization'],
    ['false', jsBool(false), 'source-characterization'],
    ['null', jsNull, 'wire-grammar'],
    ['undefined', jsUndefined, 'source-characterization'],
    ['object', jsObject, 'source-characterization'],
    ['string-two-byte-256', jsString('é', 128), 'wire-grammar'],
    ['string-lone-high', jsString('\ud800'), 'source-characterization'],
  ];
  for (const [name, value, scope] of globalClasses)
    add(
      scope,
      'core-global-value-class',
      `global-${name}`,
      wamWireScope.domains.recordIds.map((id) =>
        coreCase({ writes: [{ fn: 'global', id: jsNumber(id), value }] }),
      ),
    );
  const fieldTypes: [string, Js][] = [
    ['int', jsNumber(0)],
    ['bool', jsNumber(1)],
    ['string', jsNumber(2)],
    ['float', jsNumber(3)],
    ['type-7', jsNumber(7)],
    ['type-string', jsString('INT')],
  ];
  const fieldValues: [string, Js][] = [
    ['0', jsNumber(0)],
    ['1', jsNumber(1)],
    ['minus-129', jsNumber(-129)],
    ['70000', jsNumber(70000)],
    ['3e9', jsNumber(3e9)],
    ['half', jsNumber(0.5)],
    ['nan', jsNumber(NaN)],
    ['true', jsBool(true)],
    ['false', jsBool(false)],
    ['empty', jsString('')],
    ['digit-string', jsString('5')],
    ['word', jsString('abc')],
    ['e-acute', jsString('é')],
  ];
  for (const [tName, type] of fieldTypes)
    for (const [vName, value] of fieldValues) {
      const grammar =
        (tName === 'int' && ['0', '1', 'minus-129', '70000'].includes(vName)) ||
        (tName === 'bool' && ['true', 'false'].includes(vName)) ||
        (tName === 'string' && ['empty', 'digit-string', 'word', 'e-acute'].includes(vName)) ||
        (tName === 'float' && vName === 'half');
      add(
        grammar ? 'wire-grammar' : 'source-characterization',
        'core-field-type-product',
        `field-${tName}-${vName}`,
        [coreCase({ writes: [event([{ id: 2, type, value }])] })],
      );
    }
  for (let mask = 0; mask < 1 << wamWireScope.domains.nullMaskWidth; mask++)
    add(
      'wire-grammar',
      'core-last-field-null-mask',
      `null-mask-${mask.toString(2).padStart(4, '0')}`,
      [
        coreCase({
          writes: [
            event(
              [0, 1, 2, 3].map((i) => intField(i + 1, mask & (1 << i) ? jsNull : jsNumber(3 + i))),
            ),
          ],
        }),
      ],
    );
  for (const [name, t, scope] of [
    ['0', jsNumber(0), 'wire-grammar'],
    ['999', jsNumber(999), 'wire-grammar'],
    ['1000', jsNumber(1000), 'wire-grammar'],
    ['1999', jsNumber(1999), 'wire-grammar'],
    ['minus-1', jsNumber(-1), 'source-characterization'],
    ['minus-1000', jsNumber(-1000), 'source-characterization'],
    ['minus-1001', jsNumber(-1001), 'source-characterization'],
    ['epoch-ms', jsNumber(1700000000123), 'wire-grammar'],
    ['fraction', jsNumber(0.5), 'source-characterization'],
    ['nan', jsNumber(NaN), 'source-characterization'],
    ['string-5000', jsString('5000'), 'source-characterization'],
    ['infinity', jsNumber(Infinity), 'source-characterization'],
  ] as [string, Js, CaseScope][])
    add(scope, 'core-commit-time', `commit-time-${name}`, [
      coreCase({ writes: [event([intField(1, jsNumber(9))], { commitTimeMs: t })] }),
    ]);
  const lifecycle: [string, CoreCase[]][] = [
    ['fresh', [coreCase({ writes: [] })]],
    [
      'global-only-has-no-events',
      [coreCase({ writes: [{ fn: 'global', id: jsNumber(11), value: jsNumber(3) }] })],
    ],
    ['event-sets-has-events', [coreCase({ writes: [event([])] })]],
    [
      'finalize-then-write',
      [
        coreCase({
          writes: [{ fn: 'finalize' }, event([intField(1, jsNumber(2))]), { fn: 'finalize' }],
        }),
      ],
    ],
    [
      'failed-field-keeps-prefix-then-retry',
      [
        coreCase({ writes: [event([intField(1, jsNumber(2)), intField(2, jsNumber(0.5))])] }),
        coreCase({
          writes: [
            event([intField(1, jsNumber(2)), intField(2, jsNumber(0.5))]),
            event([intField(1, jsNumber(2))]),
          ],
        }),
      ],
    ],
    [
      'failed-field-after-success-keeps-has-events',
      [
        coreCase({
          writes: [event([intField(1, jsNumber(4))]), event([intField(2, jsString('abc'))])],
        }),
      ],
    ],
    [
      'initial-globals-insertion-order',
      [
        coreCase({
          initialGlobals: [
            { id: 300, value: jsString('web') },
            { id: 5, value: jsBool(true) },
            { id: 47, value: jsNull },
            { id: 65535, value: jsNumber(-40000) },
          ],
          writes: [],
        }),
      ],
    ],
    [
      'initial-global-object-fails-construction',
      [coreCase({ initialGlobals: [{ id: 5, value: jsObject }], writes: [] })],
    ],
    [
      'empty-event-and-weightless',
      [coreCase({ writes: [event([], { value: jsNumber(0) }), event([], { value: jsNull })] })],
    ],
    [
      'two-events-interleaved-globals',
      [
        coreCase({
          writes: [
            { fn: 'global', id: jsNumber(11), value: jsNumber(3) },
            event([intField(1, jsNumber(2))]),
            { fn: 'global', id: jsNumber(11), value: jsNumber(3) },
            event([intField(2, jsNumber(-2))], { id: 854, value: jsNumber(-20) }),
          ],
        }),
      ],
    ],
  ];
  for (const [name, cases] of lifecycle)
    add('source-characterization', 'core-lifecycle', `lifecycle-${name}`, cases);
  return rows;
}

// Portable stream rows. Event/field/global ids are present in the WA descriptors at
// 1054085650 and, except where noted, in the library table under test.
const DROPPED = 4358,
  SEND = 854,
  E2E = 476,
  COUNTS = 1644;
const ev = (
  fields: { id: number; value: Pv }[],
  extra: Partial<StreamEvent> = {},
): StreamEvent => ({
  globals: [],
  commitTimeMs: 1700000000123,
  id: DROPPED,
  weight: 1,
  fields,
  ...extra,
});
const stream = (events: StreamEvent[], sequence = 0): StreamInput => ({
  protocolVersion: 5,
  streamId: 1,
  channel: 'regular',
  sequence,
  events,
});
function streamRows(suite: string): WamCaseRow[] {
  const rows: WamCaseRow[] = [];
  const add = (
    family: string,
    name: string,
    input: StreamInput,
    scope: CaseScope = 'wire-grammar',
  ) =>
    rows.push({
      id: `${suite}/${scope}/${name}@1`,
      suite,
      scope,
      family,
      probes: 1,
      operation: wamWireScope.operations.stream,
      input: input as unknown as Value,
    });
  for (const sequence of [0, 1, 255, 256, 257, 4660, 65535])
    add(
      'stream-header-sequence',
      `sequence-${sequence}`,
      stream([ev([{ id: 1, value: { t: 'int', v: 9 } }])], sequence),
    );
  for (const v of [
    0, 1, -1, 127, 128, -128, -129, 32767, 32768, -32768, -32769, 2147483647, -2147483648,
  ])
    add(
      'stream-int-field',
      `int-${v}`,
      stream([ev([{ id: 6, value: { t: 'int', v } }], { id: SEND })]),
    );
  for (const [i, v] of [0.5, -2.25, 1e-300, 4503599627370495.5].entries())
    add(
      'stream-float-field',
      `float-${i}`,
      stream([ev([{ id: 20, value: { t: 'float', v } }], { id: SEND })]),
    );
  for (const [name, value] of [
    ['empty', pvString('')],
    ['ascii', pvString('wam')],
    ['ascii-255', pvString('Z', 255)],
    ['ascii-256', pvString('Z', 256)],
    ['two-byte-256', pvString('é', 128)],
    ['astral', pvString('😀')],
    ['lone-high', pvString('\ud800')],
    ['ascii-4000', pvString('Q', 4000)],
  ] as [string, Pv][])
    add(
      'stream-string-field',
      `string-${name}`,
      stream([ev([{ id: 57, value }], { id: SEND })]),
      name === 'lone-high' ? 'source-characterization' : 'wire-grammar',
    );
  for (const v of [true, false])
    add(
      'stream-bool-field',
      `bool-${v}`,
      stream([ev([{ id: 4, value: { t: 'bool', v } }], { id: SEND })]),
    );
  const send = (n: number) =>
    [
      { id: 6, value: { t: 'int', v: 2 } },
      { id: 4, value: { t: 'bool', v: true } },
      { id: 57, value: pvString('k') },
      { id: 20, value: { t: 'float', v: 0.75 } },
    ].slice(0, n) as { id: number; value: Pv }[];
  for (const n of [2, 3, 4])
    add('stream-multi-field', `fields-${n}`, stream([ev(send(n), { id: SEND })]));
  add(
    'stream-multi-field',
    'dropped-event-three',
    stream([
      ev([
        { id: 1, value: { t: 'int', v: 12 } },
        { id: 2, value: { t: 'int', v: 3 } },
        { id: 3, value: { t: 'bool', v: false } },
      ]),
    ]),
  );
  add(
    'stream-multi-field',
    'counts-high-ids',
    stream([
      ev(
        [
          { id: 3, value: { t: 'int', v: 1 } },
          { id: 247, value: pvString('m') },
          { id: 248, value: { t: 'int', v: 40000 } },
        ],
        { id: COUNTS },
      ),
    ]),
  );
  add(
    'stream-multi-field',
    'counts-extended-field-id-265',
    stream([
      ev(
        [
          { id: 3, value: { t: 'int', v: 1 } },
          { id: 265, value: { t: 'int', v: 77 } },
        ],
        { id: COUNTS },
      ),
    ]),
  );
  const nulls: [string, { id: number; value: Pv }[]][] = [
    [
      'trailing',
      [
        { id: 1, value: { t: 'int', v: 5 } },
        { id: 2, value: { t: 'null' } },
      ],
    ],
    [
      'leading',
      [
        { id: 1, value: { t: 'null' } },
        { id: 2, value: { t: 'int', v: 5 } },
      ],
    ],
    [
      'middle',
      [
        { id: 1, value: { t: 'int', v: 5 } },
        { id: 2, value: { t: 'null' } },
        { id: 3, value: { t: 'bool', v: true } },
      ],
    ],
    [
      'all',
      [
        { id: 1, value: { t: 'null' } },
        { id: 2, value: { t: 'null' } },
      ],
    ],
  ];
  for (const [name, fields] of nulls)
    add('stream-null-field', `null-${name}`, stream([ev(fields)]));
  add('stream-null-field', 'no-fields', stream([ev([])]));
  const g = (id: number, value: Pv) => ({ id, value });
  const globalsCases: [string, { id: number; value: Pv }[]][] = [
    ['null', [g(17, { t: 'null' })]],
    ['int', [g(11, { t: 'int', v: 3 })]],
    ['string', [g(17, pvString('2.3000.0'))]],
    ['bool', [g(21, { t: 'bool', v: true })]],
    ['extended-string', [g(4473, pvString('ab'))]],
    ['extended-int', [g(18529, { t: 'int', v: 70000 })]],
    [
      'several',
      [
        g(11, { t: 'int', v: 3 }),
        g(17, pvString('v')),
        g(21, { t: 'bool', v: false }),
        g(4473, { t: 'null' }),
      ],
    ],
  ];
  for (const [name, globals] of globalsCases)
    add(
      'stream-globals',
      `globals-${name}`,
      stream([ev([{ id: 1, value: { t: 'int', v: 1 } }], { globals })]),
    );
  add(
    'stream-globals',
    'two-events-with-globals',
    stream([
      ev([{ id: 1, value: { t: 'int', v: 1 } }], { globals: [g(11, { t: 'int', v: 3 })] }),
      ev([{ id: 6, value: { t: 'int', v: 2 } }], {
        id: SEND,
        globals: [g(17, pvString('x'))],
        commitTimeMs: 1700000001999,
      }),
    ]),
  );
  // E2eMessageSend descriptor tuple at 1054085650 declares weights [1,20,20]; defineEvents selects
  // 1, then gkx 26259 -> weights[1], then gkx 26258 -> weights[2]. These are synthetic injections.
  for (const [a, b] of [
    [false, false],
    [false, true],
    [true, false],
    [true, true],
  ] as const) {
    const weight = a ? 20 : b ? 20 : 1;
    add(
      'stream-gkx-weight-injection',
      `e2e-weight-26258-${a}-26259-${b}`,
      stream([
        ev(
          [
            { id: 1, value: { t: 'bool', v: true } },
            { id: 3, value: { t: 'int', v: 0 } },
          ],
          { id: E2E, weight },
        ),
      ]),
    );
  }
  for (const t of [0, 999, 1000, 1700000000123])
    add(
      'stream-commit-time',
      `commit-${t}`,
      stream([ev([{ id: 1, value: { t: 'int', v: 1 } }], { commitTimeMs: t })]),
    );
  const pool: { id: number; value: Pv }[][] = [
    [
      { id: 6, value: { t: 'int', v: 3 } },
      { id: 16, value: { t: 'int', v: -300 } },
      { id: 31, value: { t: 'int', v: 70000 } },
      { id: 32, value: { t: 'int', v: 0 } },
    ],
    [
      { id: 4, value: { t: 'bool', v: true } },
      { id: 5, value: { t: 'bool', v: false } },
    ],
    [
      { id: 57, value: pvString('h') },
      { id: 67, value: pvString('é€') },
    ],
    [
      { id: 20, value: { t: 'float', v: 1.25 } },
      { id: 42, value: { t: 'float', v: -9.5 } },
    ],
  ];
  for (let seed = 1; seed <= wamWireScope.domains.fuzzSeeds; seed++) {
    const r = prng(0x85ebca6b ^ (seed * 40503));
    const events: StreamEvent[] = [];
    for (let e = 0, n = 1 + r(3); e < n; e++) {
      const fields: { id: number; value: Pv }[] = [];
      const used = new Set<number>();
      for (let f = 0, m = r(5); f < m; f++) {
        const group = pool[r(pool.length)]!,
          pick = group[r(group.length)]!;
        if (!used.has(pick.id)) {
          used.add(pick.id);
          fields.push(pick);
        }
      }
      const globals = r(2) ? [g(11, { t: 'int', v: r(4) })] : [];
      events.push(ev(fields, { id: SEND, globals, commitTimeMs: 1700000000000 + r(5000) }));
    }
    add('stream-generated-sequence', `generated-seed-${seed}`, stream(events, r(65536)));
  }
  return rows;
}

export function wamWireRows(): WamCaseRow[] {
  const s = wamWireScope.suites;
  return [
    ...webRowsFor(s.webNumeric, numericClasses),
    ...webRowsFor(s.webText, [...textClasses, ...otherClasses]),
    ...webIdErrorRows(s.webText),
    ...webCompositionRows(s.webText),
    ...coreRows(s.core),
    ...streamRows(s.stream),
  ];
}

// ---------------------------------------------------------------------------------------------
// Runners. Expectations are computed here from the row input; the adapter never sees them.
async function runWeb(row: WamCaseRow, { subject, assert }: Context) {
  const sequences = (row.input as unknown as { sequences: { writes: WebWrite[] }[] }).sequences;
  const out = await subject.invoke(row.operation, row.input);
  const results = field(out, 'results');
  assert.equal(Array.isArray(results) ? results.length : { notArray: true }, sequences.length);
  for (const [index, sequence] of sequences.entries()) {
    const observed = (results as unknown[])[index],
      expected = webExpected(sequence.writes);
    assert.equal(
      { index, size: field(observed, 'size'), thrown: field(observed, 'thrown') },
      { index, size: expected.bytes.length, thrown: expected.thrown as unknown as Value },
    );
    assertWire(assert, field(observed, 'bytes'), expected.bytes, false, { index });
  }
}
async function runCore(row: WamCaseRow, { subject, assert }: Context) {
  const cases = (row.input as unknown as { cases: CoreCase[] }).cases;
  const out = await subject.invoke(row.operation, row.input);
  const results = field(out, 'results');
  assert.equal(Array.isArray(results) ? results.length : { notArray: true }, cases.length);
  for (const [index, c] of cases.entries()) {
    const observed = (results as unknown[])[index],
      expected = coreExpected(c);
    const meta = (r: unknown) => ({
      index,
      constructed: field(r, 'constructed'),
      thrown: field(r, 'thrown'),
      size: field(r, 'size'),
      key: field(r, 'key'),
      hasEvents: field(r, 'hasEvents'),
      isFinalized: field(r, 'isFinalized'),
    });
    assert.equal(meta(observed), meta(expected) as unknown as Value);
    if (expected.bytes)
      assertWire(assert, field(observed, 'bytes'), expected.bytes, true, { index });
    else assert.equal(field(observed, 'bytes'), null);
  }
}
async function runStream(row: WamCaseRow, { subject, assert }: Context) {
  const expected = streamExpected(row.input as unknown as StreamInput);
  const out = await subject.invoke(row.operation, row.input);
  assert.equal({ thrown: field(out, 'thrown') }, { thrown: null });
  assertWire(assert, field(out, 'bytes'), expected, true, { stream: true });
}
const runners: Record<string, (row: WamCaseRow, context: Context) => Promise<void>> = {
  [wamWireScope.operations.webProtocol]: runWeb,
  [wamWireScope.operations.coreBuffer]: runCore,
  [wamWireScope.operations.stream]: runStream,
};
function suiteOf(api: API, id: string): Suite {
  const tests = wamWireRows()
    .filter((row) => row.suite === id)
    .map((row) => api.contractTest(row.id, (context) => runners[row.operation]!(row, context)));
  return { id, version: wamWireScope.version, tests };
}
export const wamWebRecordNumericSuite = (api: API) => suiteOf(api, wamWireScope.suites.webNumeric);
export const wamWebRecordTextSuite = (api: API) => suiteOf(api, wamWireScope.suites.webText);
export const wamCoreBufferSuite = (api: API) => suiteOf(api, wamWireScope.suites.core);
export const wamStreamPortableSuite = (api: API) => suiteOf(api, wamWireScope.suites.stream);
export const wamWireSuites = (api: API) => [
  wamWebRecordNumericSuite(api),
  wamWebRecordTextSuite(api),
  wamCoreBufferSuite(api),
  wamStreamPortableSuite(api),
];
