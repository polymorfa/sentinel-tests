// MEX response payload validation breadth. Synthetic responses and executable assertions only.
// Reuses the admitted operation wa.graphql.caller-response@1; expected values stay here.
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
const operation = 'wa.graphql.caller-response@1';
const missing = 'data is missing in mex response',
  array = 'mex response is an array';
const nested = (depth: number): Value =>
  depth === 0 ? { leaf: null } : { level: depth, child: nested(depth - 1) };
const accepted: [string, Value][] = [
  ['string', 'x'],
  ['string-null-word', 'null'],
  ['negative', -1],
  ['fraction', 0.1],
  ['true', true],
  ['array-of-null', [null]],
  ['array-of-false', [false]],
  ['nested-empty-array', [[]]],
  ['null-fields-kept', { viewer: null, items: [null, { id: null }] }],
  ['nested-data-null', { data: null }],
  ['typename-union', { node: { __typename: 'XWA2Newsletter', id: 'synthetic' } }],
  ['unicode-keys', { clé: '☃', '🙂': ['é'] }],
  ['deep-object', nested(20)],
  ['wide-array', Array.from({ length: 200 }, (_, i) => ({ i }))],
  [
    'page-info-without-cursor',
    { edges: [], page_info: { has_next_page: false, end_cursor: null } },
  ],
];
export const mexPayloadValidateScope = {
  id: 'wa.mex-x.payload-validate',
  version: 1,
  operations: [operation],
  properties: [
    'Any non-nullish data member is accepted unchanged, including strings, negatives, fractions, nested nulls, typename unions and deep or wide values.',
    'Only data is returned; sibling errors, extensions and unknown members neither reject nor leak into the accepted value.',
    'Arrays reject as array responses regardless of their elements; other responses without a non-nullish data member reject as missing data.',
    'Member lookup is exact: differently cased or padded keys and primitive responses are missing data.',
  ],
  finiteDomains: {
    acceptedValues: accepted.length,
    siblingMembers: 4,
    arrayRejections: 4,
    missingRejections: 9,
  },
  oracle:
    'Stated literal outcomes from the response validator rule (data != null accepts; arrays reject before the missing-data rejection). Source characterization of WAWebMexNativeClient at 1052834804 and 1054085650 (both variants); no GraphQL-specification or server oracle.',
  gaps: [
    'A null response is excluded: the original validator dereferences it before its own rejection, which the admitted observation classifies as infrastructure.',
    'This operation validates parsed JSON only; transport, JSON text parsing, fatal-error selection and cache publication are separate operations.',
    'Partial-data semantics of the full caller (errors present with data) are characterized by the response-outcome operation, not here.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexPayloadValidateSuite({ contractTest }: API) {
  const tests = [];
  for (const [name, data] of accepted)
    tests.push(
      contractTest(`wa.mex-x.payload-validate/accept-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, { response: { data } }), {
          status: 'ok',
          data,
        });
      }),
    );
  for (const [name, response, data] of [
    [
      'errors-ignored',
      { data: { a: 1 }, errors: [{ message: 'x', extensions: { error_code: 1 } }] },
      { a: 1 },
    ],
    ['extensions-ignored', { extensions: { is_final: true }, data: 'ok' }, 'ok'],
    ['unknown-member-ignored', { label: 'x', path: ['p'], data: [1] }, [1]],
    ['empty-errors', { errors: [], data: false }, false],
  ] as [string, Value, Value][])
    tests.push(
      contractTest(`wa.mex-x.payload-validate/sibling-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, { response }), { status: 'ok', data });
      }),
    );
  for (const [name, response, detail] of [
    ['array-with-data-object', [{ data: 1 }], array],
    ['array-of-null', [null], array],
    ['array-nested', [[]], array],
    ['array-numbers', [1, 2], array],
    ['string', 'x', missing],
    ['empty-string', '', missing],
    ['number', 5, missing],
    ['zero', 0, missing],
    ['false', false, missing],
    ['case-sensitive-key', { Data: 1 }, missing],
    ['padded-key', { 'data ': 1 }, missing],
    ['errors-only', { errors: [{ message: 'x' }] }, missing],
    ['null-data-with-errors', { data: null, errors: [{ message: 'x' }] }, missing],
  ] as [string, Value, string][])
    tests.push(
      contractTest(`wa.mex-x.payload-validate/reject-${name}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, { response });
        assert.equal(read(result, 'status'), 'rejected');
        assert.equal(read(result, 'detail'), detail);
        assert.equal(read(result, 'name'), 'MexPayloadParsingError');
      }),
    );
  return { id: mexPayloadValidateScope.id, version: mexPayloadValidateScope.version, tests };
}
