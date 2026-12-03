// MEX <result> UTF-8 decoding breadth. Synthetic bytes and executable assertions only.
// Reuses the admitted operation wa.graphql.caller-parser@1; expected values stay here.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
}
const operation = 'wa.graphql.caller-parser@1';
/**
 * Independent oracle: the WHATWG Encoding Standard UTF-8 decoder (section 9.1.1) in
 * replacement error mode, preceded by the decode algorithm's UTF-8 BOM removal.
 * Written from the specification; it does not call TextDecoder or Buffer.
 */
export function whatwgUtf8Decode(input: readonly number[]): string {
  const bytes =
    input.length >= 3 && input[0] === 0xef && input[1] === 0xbb && input[2] === 0xbf
      ? input.slice(3)
      : input.slice();
  const out: number[] = [];
  let codePoint = 0,
    seen = 0,
    needed = 0,
    lower = 0x80,
    upper = 0xbf;
  for (let i = 0; i <= bytes.length; i++) {
    if (i === bytes.length) {
      if (needed !== 0) out.push(0xfffd);
      break;
    }
    const byte = bytes[i]!;
    if (needed === 0) {
      if (byte <= 0x7f) out.push(byte);
      else if (byte >= 0xc2 && byte <= 0xdf) {
        needed = 1;
        codePoint = byte & 0x1f;
      } else if (byte >= 0xe0 && byte <= 0xef) {
        if (byte === 0xe0) lower = 0xa0;
        if (byte === 0xed) upper = 0x9f;
        needed = 2;
        codePoint = byte & 0xf;
      } else if (byte >= 0xf0 && byte <= 0xf4) {
        if (byte === 0xf0) lower = 0x90;
        if (byte === 0xf4) upper = 0x8f;
        needed = 3;
        codePoint = byte & 0x7;
      } else out.push(0xfffd);
      continue;
    }
    if (byte < lower || byte > upper) {
      codePoint = seen = needed = 0;
      lower = 0x80;
      upper = 0xbf;
      out.push(0xfffd);
      i--; // restore the byte to the stream
      continue;
    }
    lower = 0x80;
    upper = 0xbf;
    codePoint = (codePoint << 6) | (byte & 0x3f);
    seen++;
    if (seen !== needed) continue;
    out.push(codePoint);
    codePoint = seen = needed = 0;
  }
  let text = '';
  for (const cp of out) text += String.fromCodePoint(cp);
  return text;
}
const utf8 = (text: string) => {
  const out: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp < 0x80) out.push(cp);
    else if (cp < 0x800) out.push(0xc0 | (cp >> 6), 0x80 | (cp & 63));
    else if (cp < 0x10000) out.push(0xe0 | (cp >> 12), 0x80 | ((cp >> 6) & 63), 0x80 | (cp & 63));
    else
      out.push(
        0xf0 | (cp >> 18),
        0x80 | ((cp >> 12) & 63),
        0x80 | ((cp >> 6) & 63),
        0x80 | (cp & 63),
      );
  }
  return out;
};
const hex = (b: number) => b.toString(16).padStart(2, '0');
const twoByteLeads = [0x80, 0xbf, 0xc0, 0xc1, 0xc2, 0xdf, 0xe0, 0xed, 0xef, 0xf0, 0xf4, 0xf5, 0xff];
const twoByteSeconds = [0x00, 0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbf, 0xc0, 0xff];
const threeByte: [number, number[], number[]][] = [
  [0xe0, [0x9f, 0xa0, 0xbf, 0xc0], [0x7f, 0x80, 0xbf, 0xc0]],
  [0xed, [0x7f, 0x80, 0x9f, 0xa0], [0x7f, 0x80, 0xbf, 0xc0]],
  [0xe1, [0x7f, 0x80, 0xbf, 0xc0], [0x7f, 0x80, 0xbf, 0xc0]],
];
const fourByte: [number, number[]][] = [
  [0xf0, [0x8f, 0x90, 0xbf, 0xc0]],
  [0xf4, [0x7f, 0x80, 0x8f, 0x90]],
];
const named: [string, number[], string][] = [
  ['bom-only', [0xef, 0xbb, 0xbf], ''],
  ['bom-json', [0xef, 0xbb, 0xbf, ...utf8('{}')], '{}'],
  ['double-bom', [0xef, 0xbb, 0xbf, 0xef, 0xbb, 0xbf], '﻿'],
  ['late-bom', [...utf8('A'), 0xef, 0xbb, 0xbf], 'A﻿'],
  ['truncated-bom', [0xef, 0xbb], '�'],
  ['max-scalar', [0xf4, 0x8f, 0xbf, 0xbf], '\u{10ffff}'],
  ['first-astral', [0xf0, 0x90, 0x80, 0x80], '\u{10000}'],
  ['cesu-surrogate-pair', [0xed, 0xa0, 0xbd, 0xed, 0xb8, 0x82], '�'.repeat(6)],
  ['overlong-nul', [0xc0, 0x80], '��'],
  ['overlong-three', [0xe0, 0x80, 0x80], '�'.repeat(3)],
  ['overlong-four', [0xf0, 0x80, 0x80, 0x80], '�'.repeat(4)],
  ['five-byte-form', [0xf8, 0x88, 0x80, 0x80, 0x80], '�'.repeat(5)],
  ['above-max', [0xf4, 0x90, 0x80, 0x80], '�'.repeat(4)],
  ['truncated-end-two-of-three', [0xe2, 0x82], '�'],
  ['truncated-end-three-of-four', [0xf0, 0x9f, 0x99], '�'],
  ['truncated-then-ascii', [0xe2, 0x82, 0x41], '�A'],
  ['lone-continuations', [0x80, 0x80, 0x41, 0xbf], '��A�'],
  ['literal-replacement', [0xef, 0xbf, 0xbd], '�'],
  ['mixed-valid', utf8('aé☃🙂'), 'aé☃🙂'],
  ['line-separators', utf8('  \u0085'), '  \u0085'],
  ['nul-and-del', [0x00, 0x7f], '\u0000\u007f'],
  ['max-admitted-three-byte', [...utf8('☃'.repeat(1365)), 0x41], '☃'.repeat(1365) + 'A'],
];
export const mexResultUtf8Scope = {
  id: 'wa.mex-x.result-utf8',
  version: 1,
  operations: [operation],
  properties: [
    'The MEX result parser decodes <result> bytes with the WHATWG UTF-8 decoder in replacement mode, emitting U+FFFD per maximal invalid subpart.',
    'A leading UTF-8 BOM is removed once per response; later BOMs and a second leading BOM are preserved.',
    'Overlong, surrogate, above-U+10FFFF and invalid-lead forms decode to the specified replacement count; truncated sequences at end of input yield one U+FFFD.',
    'A single parser instance decodes successive responses independently: missing <result> rejections do not change later decoding.',
  ],
  finiteDomains: {
    singleBytes: 256,
    twoBytePairs: twoByteLeads.length * twoByteSeconds.length,
    threeByteBoundaries: threeByte.reduce((n, [, b, c]) => n + b.length * c.length, 0),
    fourByteBoundaries: fourByte.reduce((n, [, b]) => n + b.length * 4, 0),
    namedCases: named.length,
    sequenceCases: 2,
    responsesPerInvocation: 8,
    maxResponseBytes: 4096,
  },
  oracle:
    'Authored transcription of the WHATWG Encoding Standard UTF-8 decoder and BOM handling (https://encoding.spec.whatwg.org/#utf-8-decoder); the oracle does not call TextDecoder or Buffer. Rejection fields for a missing <result> child are source characterization of WAParsableWapNode at 1052834804 and 1054085650.',
  gaps: [
    'Byte-boundary probes cover stated lead/continuation boundaries, not every byte sequence.',
    'A literal U+FFFD input is indistinguishable from a decoding error in the observed text.',
    'Result children with nested elements, multiple <result> elements and JSON parsing belong to other operations.',
    'No transport framing, compression, server response or GraphQL schema validation is established.',
  ],
} as const;
type Response = { bytes: number[] } | { missing: true };
const response = (r: Response): Value =>
  'missing' in r
    ? { responseKind: 'missing-result' }
    : { responseKind: 'result', responseBytes: r.bytes };
const missingResult: Value = {
  status: 'rejected',
  name: 'XmppParsingFailure',
  parser: 'mexParser',
  reason: 'expected <iq> to have child <result>',
};
const expected = (r: Response): Value =>
  'missing' in r ? missingResult : { status: 'ok', text: whatwgUtf8Decode(r.bytes) };
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexResultUtf8Suite({ contractTest }: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const batch = (id: string, responses: Response[]) =>
    tests.push(
      contractTest(`wa.mex-x.result-utf8/${id}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, { responses: responses.map(response) });
        assert.equal(read(result, 'results'), responses.map(expected));
      }),
    );
  for (let start = 0; start < 256; start += 8)
    batch(
      `single-byte-${hex(start)}-${hex(start + 7)}`,
      Array.from({ length: 8 }, (_, i) => ({ bytes: [start + i] })),
    );
  const pairs = twoByteLeads.flatMap((lead) => twoByteSeconds.map((second) => [lead, second]));
  for (let i = 0; i < pairs.length; i += 8) {
    const chunk = pairs.slice(i, i + 8);
    batch(
      `two-byte-${chunk[0]!.map(hex).join('')}-${chunk.at(-1)!.map(hex).join('')}`,
      chunk.map((bytes) => ({ bytes })),
    );
  }
  for (const [lead, seconds, thirds] of threeByte) {
    const all = seconds.flatMap((s) => thirds.map((t) => [lead, s, t]));
    for (let i = 0; i < all.length; i += 8)
      batch(
        `three-byte-${hex(lead)}-${i / 8}`,
        all.slice(i, i + 8).map((bytes) => ({ bytes })),
      );
  }
  for (const [lead, seconds] of fourByte) {
    const all = seconds.flatMap((s) =>
      [0x80, 0xbf].flatMap((t) => [0x80, 0xc0].map((f) => [lead, s, t, f])),
    );
    for (let i = 0; i < all.length; i += 8)
      batch(
        `four-byte-${hex(lead)}-${i / 8}`,
        all.slice(i, i + 8).map((bytes) => ({ bytes })),
      );
  }
  // Hand-stated literals qualify the transcribed decoder before any target is invoked.
  for (const [name, bytes, literal] of named) {
    if (whatwgUtf8Decode(bytes) !== literal) throw Error(`UTF-8 oracle disagrees: ${name}`);
    batch(`named-${name}`, [{ bytes }]);
  }
  batch('sequence-missing-interleaved', [
    { bytes: [0xef, 0xbb, 0xbf, 0x61] },
    { missing: true },
    { bytes: [0xe2, 0x82] },
    { missing: true },
    { missing: true },
    { bytes: utf8('{"data":null}') },
    { bytes: [] },
    { missing: true },
  ]);
  batch(
    'sequence-bom-per-response',
    Array.from({ length: 8 }, (_, i) => ({ bytes: [0xef, 0xbb, 0xbf, 0x30 + i] })),
  );
  return { id: mexResultUtf8Scope.id, version: mexResultUtf8Scope.version, tests };
}
