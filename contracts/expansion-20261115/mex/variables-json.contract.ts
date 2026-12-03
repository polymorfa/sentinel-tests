// MEX request variable serialization breadth. Synthetic variables and executable assertions only.
// Reuses the admitted operation wa.graphql.caller-request@1; expected bytes stay here.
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
const operation = 'wa.graphql.caller-request@1';
// Number::toString answers stated literally (ECMA-262 shortest round-trip form).
const numberText = new Map<number, string>([
  [1.5, '1.5'],
  [0.1, '0.1'],
  [1e-7, '1e-7'],
  [1.5e-7, '1.5e-7'],
  [123.456, '123.456'],
  [5e-324, '5e-324'],
  [0.000001, '0.000001'],
  [1.23e-18, '1.23e-18'],
  [0.000025, '0.000025'],
  [0.30000000000000004, '0.30000000000000004'],
  [0.3333333333333333, '0.3333333333333333'],
  [4.35, '4.35'],
  [-2.5, '-2.5'],
]);
const integerText = (n: number) => {
  if (n === 0) return '0';
  let rest = Math.abs(n),
    out = '';
  while (rest > 0) {
    out = '0123456789'[rest % 10] + out;
    rest = Math.floor(rest / 10);
  }
  return (n < 0 ? '-' : '') + out;
};
const escapes: Record<number, string> = {
  0x08: '\\b',
  0x09: '\\t',
  0x0a: '\\n',
  0x0c: '\\f',
  0x0d: '\\r',
  0x22: '\\"',
  0x5c: '\\\\',
};
/** Authored ECMA-262 QuoteJSONString for well-formed strings; lone surrogates are rejected here. */
function quote(text: string): string {
  let out = '"';
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) throw Error('Lone surrogates are outside this oracle');
    if (escapes[cp]) out += escapes[cp];
    else if (cp < 0x20) out += '\\u' + cp.toString(16).padStart(4, '0');
    else out += ch;
  }
  return out + '"';
}
/** Authored SerializeJSONProperty for the portable domain; keys follow the input object order. */
function jsonText(value: Value): string {
  if (value === null) return 'null';
  if (value === true) return 'true';
  if (value === false) return 'false';
  if (typeof value === 'string') return quote(value);
  if (typeof value === 'number') {
    if (Number.isSafeInteger(value)) return integerText(value);
    const literal = numberText.get(value);
    if (literal === undefined) throw Error('Number lacks a stated literal answer');
    return literal;
  }
  if (Array.isArray(value)) return '[' + value.map(jsonText).join(',') + ']';
  return (
    '{' +
    Object.keys(value)
      .map((k) => quote(k) + ':' + jsonText(value[k]!))
      .join(',') +
    '}'
  );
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
const envelope = (variablesText: string) => utf8('{"variables":' + variablesText + '}');
const nestedArray = (depth: number): Value => (depth === 0 ? [] : [nestedArray(depth - 1)]);
const nestedObject = (depth: number): Value => (depth === 0 ? {} : { n: nestedObject(depth - 1) });
export const mexVariablesJsonScope = {
  id: 'wa.mex-x.variables-json',
  version: 1,
  operations: [operation],
  properties: [
    'The w:mex <query> body is the UTF-8 encoding of JSON.stringify({variables}) for every portable variable value.',
    'All 128 ASCII code units serialize with the JSON short escapes, lowercase \\u00XX for other controls, and literal DEL, slash and printable characters.',
    'Non-ASCII scalars, including U+2028, U+2029, U+FEFF, noncharacters and astral scalars, are emitted literally as UTF-8.',
    'Numbers use shortest round-trip text; non-object variable roots are serialized without coercion.',
    'Object members keep engine own-key order: array-index keys ascending first, then string keys in insertion order.',
  ],
  finiteDomains: {
    asciiCodeUnits: 128,
    nonAsciiScalars: 12,
    numberLiterals: numberText.size + 4,
    rootTypes: 7,
    nestingCases: 4,
    keyOrderCases: 6,
    sizeCases: 3,
    keyEscapeCases: 2,
    maxInputBytes: 16384,
  },
  oracle:
    'Authored transcription of ECMA-262 QuoteJSONString/SerializeJSONProperty with literal Number::toString answers and literal key-order texts, followed by an authored UTF-8 encoder. Source characterization: WAWebMexRelayEnvironment builds Binary.build(JSON.stringify({variables})) at 1052834804 and 1054085650; it does not establish GraphQL variable-type validity or server acceptance.',
  gaps: [
    'Lone surrogates, undefined, NaN, infinities, negative zero and BigInt values are outside the portable input path of this operation; they belong to a separately versioned typed request operation.',
    'Integers outside the safe range cannot be expressed as portable inputs.',
    'Document identity and IQ attributes are covered by the existing caller suite; here only body bytes are asserted.',
    'No persisted document validation, schema typing, transport, server acceptance or response is established.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexVariablesJsonSuite({ contractTest }: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const body = (id: string, variables: Value, text?: string) =>
    tests.push(
      contractTest(`wa.mex-x.variables-json/${id}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, { document: 'catalog', variables });
        assert.equal(read(read(result, 'query'), 'bytes'), envelope(text ?? jsonText(variables)));
      }),
    );
  for (let start = 0; start < 128; start += 8) {
    const variables: Record<string, Value> = {};
    for (let c = start; c < start + 8; c++)
      variables['c' + c.toString(16).padStart(2, '0')] = String.fromCharCode(c);
    body(
      `ascii-${start.toString(16).padStart(2, '0')}-${(start + 7).toString(16).padStart(2, '0')}`,
      variables,
    );
  }
  body('non-ascii-two-and-three-byte', {
    a: '\u0080',
    b: 'ÿ',
    c: '߿',
    d: 'ࠀ',
    e: '￿',
    f: '￾',
  });
  body('non-ascii-separators-and-astral', {
    a: ' ',
    b: ' ',
    c: '﻿',
    d: '�',
    e: '\u{10000}',
    f: '\u{10ffff}',
  });
  body('numbers-integers', { a: 0, b: 1, c: -1, d: 9007199254740991, e: -9007199254740991 });
  const fractions = [...numberText.keys()];
  body(
    'numbers-fractions-a',
    Object.fromEntries(fractions.slice(0, 7).map((n, i) => ['n' + i, n])),
  );
  body('numbers-fractions-b', Object.fromEntries(fractions.slice(7).map((n, i) => ['n' + i, n])));
  body('numbers-array', fractions);
  for (const [name, variables] of [
    ['root-string', 'x'],
    ['root-empty-string', ''],
    ['root-number', 5],
    ['root-true', true],
    ['root-false', false],
    ['root-empty-array', []],
    ['root-array', [null, true, 'a']],
  ] as [string, Value][])
    body(name, variables);
  body('nesting-array-depth-20', nestedArray(20));
  body('nesting-object-depth-20', nestedObject(20));
  body('nesting-mixed', { a: [{ b: [{}] }, [], {}] });
  body('nesting-empty-containers', [[], {}, [{}], { a: [] }]);
  for (const [name, variables, text] of [
    ['key-order-insertion', { b: 1, a: 2 }, '{"b":1,"a":2}'],
    ['key-order-index-first', { b: 3, 2: 1, 1: 2 }, '{"1":2,"2":1,"b":3}'],
    ['key-order-leading-zero', { '01': 1, 1: 2 }, '{"1":2,"01":1}'],
    ['key-order-negative', { '-1': 1, 1: 2 }, '{"1":2,"-1":1}'],
    ['key-order-fraction', { '1.5': 1, 2: 2 }, '{"2":2,"1.5":1}'],
    ['key-order-empty-key', { '': 1, a: 2 }, '{"":1,"a":2}'],
  ] as [string, Value, string][])
    body(name, variables, text);
  body(
    'size-200-keys',
    Object.fromEntries(
      Array.from({ length: 200 }, (_, i) => ['k' + String(i).padStart(3, '0'), i]),
    ),
  );
  body('size-2000-char-string', { s: 'ab'.repeat(1000) });
  body(
    'size-500-integers',
    Array.from({ length: 500 }, (_, i) => i * 7),
  );
  body('key-names-builtin', { constructor: 1, toString: 2, hasOwnProperty: 3, valueOf: 4 });
  body('key-names-escaped', { 'a"b': 1, 'c\\d': 2, 'e\nf': 3, '\u0001': 4, '/': 5 });
  return { id: mexVariablesJsonScope.id, version: mexVariablesJsonScope.version, tests };
}
