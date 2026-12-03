// IQ error-envelope attribute decoding breadth. Synthetic inputs and executable assertions only.
// Reuses the admitted operation wa.graphql.caller-iq-response@1; expected values stay here.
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
const operation = 'wa.graphql.caller-iq-response@1';
const NaNValue: Value = { kind: 'NaN' };
// ECMA-262 parseInt(string, 10) answers, stated literally (no engine parseInt in the oracle).
// Whitespace per StrWhiteSpaceChar; digits are ASCII 0-9 only; trailing text is ignored.
const numericCases: [string, string | null, Value][] = [
  ['absent', null, NaNValue],
  ['empty', '', NaNValue],
  ['zero', '0', 0],
  ['plain', '404', 404],
  ['leading-zeros', '00042', 42],
  ['space', ' 42', 42],
  ['ascii-whitespace', '\t\n\v\f\r 7', 7],
  ['nbsp-bom', ' 8﻿', 8],
  ['line-separator-ideographic-space', ' 　 9', 9],
  ['ogham-en-quad', '   3', 3],
  ['zero-width-space-not-whitespace', '​5', NaNValue],
  ['plus', '+7', 7],
  ['minus', '-5', -5],
  ['double-minus', '--5', NaNValue],
  ['plus-minus', '+-5', NaNValue],
  ['sign-only', '-', NaNValue],
  ['exponent-truncates', '4e2', 4],
  ['hex-prefix-radix10', '0x1F', 0],
  ['trailing-letters', '12abc', 12],
  ['letters', 'abc', NaNValue],
  ['arabic-indic-digits', '١٢', NaNValue],
  ['fullwidth-digits', '１２', NaNValue],
  ['decimal-truncates', '1.9', 1],
  ['leading-dot', '.5', NaNValue],
  ['max-safe', '9007199254740991', 9007199254740991],
  ['min-safe', '-9007199254740991', -9007199254740991],
  ['uint32-overflow', '4294967296', 4294967296],
  ['infinity-word', 'Infinity', NaNValue],
  ['trailing-space', '500 ', 500],
  ['inner-space', '5 0', 5],
  ['trailing-unicode-digit', '7٣', 7],
];
const textCases: [string, string | null, string][] = [
  ['absent', null, ''],
  ['empty', '', ''],
  ['ascii', 'bad-request', 'bad-request'],
  ['whitespace-kept', '  spaced  ', '  spaced  '],
  ['astral', 'rate 🙂 limit', 'rate 🙂 limit'],
  ['nul', 'a\u0000b', 'a\u0000b'],
  ['numeric-text', '0', '0'],
  ['max-length', 'x'.repeat(1024), 'x'.repeat(1024)],
];
export const mexIqErrorScope = {
  id: 'wa.mex-x.iq-error',
  version: 1,
  operations: [operation],
  properties: [
    'IQ error code and backoff attributes use radix-10 parseInt semantics: leading StrWhiteSpaceChar and one sign are skipped, ASCII digits only, trailing text ignored, NaN for no digits.',
    'Code and backoff are decoded independently; one attribute never changes the other.',
    'Text and type are returned verbatim when present and nonempty, and as empty string when absent or empty.',
    'A result child without an error child returns the decoded result text through the actual MEX parser.',
  ],
  finiteDomains: {
    numericStrings: numericCases.length,
    codeCases: numericCases.length,
    backoffCases: numericCases.length,
    textCases: textCases.length,
    typeCases: textCases.length,
    independenceCases: 4,
    successCases: 3,
    maxAttributeLength: 1024,
  },
  oracle:
    'Literal answers from the ECMA-262 parseInt algorithm (StrWhiteSpaceChar trimming, sign, ASCII digit prefix) and stated empty-string defaults. WAParseIqResponse source characterization at 1052834804 (parseInt(code,10)) and 1054085650 (parseInt(String(code),10)); the two are equivalent for string or absent attributes.',
  independence:
    'Source reads code, text, type and backoff with four separate expressions and no shared state; the product is therefore tested one factor at a time plus explicit pairwise independence cases.',
  gaps: [
    'Attribute values are strings or absent; WapJid-valued attributes and non-string wire forms are outside this operation input schema.',
    '"-0" is excluded: the observation boundary cannot distinguish negative zero from zero.',
    'Only the first IQ child is modeled by this operation; multi-child envelopes belong to a separate structure operation.',
    'No server error-code meaning, retry/backoff policy or transport behavior is established.',
  ],
} as const;
const attrs = (entries: [string, string | null][]): Record<string, Value> =>
  Object.fromEntries(entries.filter((e): e is [string, string] => e[1] !== null));
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
const ascii = (text: string) => Array.from(text, (c) => c.charCodeAt(0));
export function mexIqErrorSuite({ contractTest }: API) {
  const tests = [];
  for (const [name, value, expected] of numericCases) {
    tests.push(
      contractTest(`wa.mex-x.iq-error/code-${name}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, {
          responseKind: 'error',
          errorAttrs: attrs([
            ['code', value],
            ['text', 'synthetic'],
          ]),
        });
        assert.equal(read(result, 'status'), 'error');
        assert.equal(read(result, 'code'), expected);
      }),
    );
    tests.push(
      contractTest(`wa.mex-x.iq-error/backoff-${name}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, {
          responseKind: 'error',
          errorAttrs: attrs([
            ['code', '429'],
            ['backoff', value],
          ]),
        });
        assert.equal(read(result, 'status'), 'error');
        assert.equal(read(result, 'backoff'), expected);
      }),
    );
  }
  for (const [name, value, expected] of textCases) {
    tests.push(
      contractTest(`wa.mex-x.iq-error/text-${name}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, {
          responseKind: 'error',
          errorAttrs: attrs([
            ['code', '400'],
            ['text', value],
          ]),
        });
        assert.equal(read(result, 'text'), expected);
      }),
    );
    tests.push(
      contractTest(`wa.mex-x.iq-error/type-${name}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, {
          responseKind: 'error',
          errorAttrs: attrs([
            ['code', '400'],
            ['type', value],
          ]),
        });
        assert.equal(read(result, 'type'), expected);
      }),
    );
  }
  for (const [name, errorAttrs, expected] of [
    ['all-absent', {}, { status: 'error', code: NaNValue, text: '', type: '', backoff: NaNValue }],
    [
      'all-present',
      { code: '503', text: 'unavailable', type: 'wait', backoff: '30' },
      { status: 'error', code: 503, text: 'unavailable', type: 'wait', backoff: 30 },
    ],
    [
      'code-text-swapped-shapes',
      { code: 'oops', text: '42', type: '7', backoff: 'x9' },
      { status: 'error', code: NaNValue, text: '42', type: '7', backoff: NaNValue },
    ],
    [
      'same-numeric-string',
      { code: ' +12x', text: ' +12x', type: ' +12x', backoff: ' +12x' },
      { status: 'error', code: 12, text: ' +12x', type: ' +12x', backoff: 12 },
    ],
  ] as [string, Value, Value][])
    tests.push(
      contractTest(`wa.mex-x.iq-error/independence-${name}@1`, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke(operation, { responseKind: 'error', errorAttrs }),
          expected,
        );
      }),
    );
  for (const [name, input, text] of [
    ['json', { responseKind: 'result', responseBytes: ascii('{"data":{}}') }, '{"data":{}}'],
    ['bytes-omitted', { responseKind: 'result' }, ''],
    ['error-word', { responseKind: 'result', responseBytes: ascii('error') }, 'error'],
  ] as [string, Value, string][])
    tests.push(
      contractTest(`wa.mex-x.iq-error/success-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, input), { status: 'ok', result: text });
      }),
    );
  return { id: mexIqErrorScope.id, version: mexIqErrorScope.version, tests };
}
