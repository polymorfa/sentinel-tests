// Typed w:mex request construction. Synthetic inputs and executable assertions only.
// New operation wa.mex.request@1; observation-only adapters never receive expected values.
//
// Input: { queryId?: string | null, variables?: Typed }. Typed values are portable JSON plus
//   {$type:'absent'}                       -> undefined
//   {$type:'float64', value:'nan'|'infinity'|'-infinity'|'-0'}
//   {$type:'int64', decimal}               -> BigInt
//   {$utf16:[code units]}                  -> string built from UTF-16 code units (lone surrogates allowed)
// A missing `variables` key passes no variables argument. A missing `queryId` key passes no id.
// Output: { tag, attrs:{id,to,type,xmlns}, children:[{tag, attrs:{query_id?}, body:{$type:'bytes'}}] }
// or an operation error when the native caller rejects before producing a request.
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
const operation = 'wa.mex.request@1';
const absent: Value = { $type: 'absent' };
const f64 = (value: 'nan' | 'infinity' | '-infinity' | '-0'): Value => ({
  $type: 'float64',
  value,
});
const units = (...u: number[]): Value => ({ $utf16: u });
const base64 = (bytes: number[]) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]!;
    out += b === undefined ? '=' : alphabet[(n >> 6) & 63]!;
    out += c === undefined ? '=' : alphabet[n & 63]!;
  }
  return out;
};
const utf8 = (text: string) => {
  const out: number[] = [];
  for (const ch of text) {
    const cp = ch.codePointAt(0)!;
    if (cp >= 0xd800 && cp <= 0xdfff) throw Error('Expected texts are well-formed');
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
const bodyOf = (text: string): Value => ({ $type: 'bytes', base64: base64(utf8(text)) });
// Expected JSON texts stated literally from ECMA-262 JSON.stringify (ES2019 well-formed output).
const bodies: [string, Value | undefined, string][] = [
  ['variables-argument-omitted', undefined, '{}'],
  ['variables-undefined', absent, '{}'],
  ['member-undefined-dropped', { a: absent }, '{"variables":{}}'],
  ['member-undefined-between', { a: 1, b: absent, c: 2 }, '{"variables":{"a":1,"c":2}}'],
  ['array-undefined-null', [absent], '{"variables":[null]}'],
  ['array-undefined-mixed', [absent, 1, absent], '{"variables":[null,1,null]}'],
  ['nested-undefined', { a: { b: absent, c: [absent] } }, '{"variables":{"a":{"c":[null]}}}'],
  ['nan-member', { a: f64('nan') }, '{"variables":{"a":null}}'],
  ['infinity-member', { a: f64('infinity') }, '{"variables":{"a":null}}'],
  ['negative-infinity-member', { a: f64('-infinity') }, '{"variables":{"a":null}}'],
  ['negative-zero-member', { a: f64('-0') }, '{"variables":{"a":0}}'],
  ['nonfinite-array', [f64('nan'), f64('-0'), f64('infinity')], '{"variables":[null,0,null]}'],
  ['root-nan', f64('nan'), '{"variables":null}'],
  ['root-negative-zero', f64('-0'), '{"variables":0}'],
  ['lone-high', { s: units(0xd800) }, '{"variables":{"s":"\\ud800"}}'],
  ['lone-low', { s: units(0xdfff) }, '{"variables":{"s":"\\udfff"}}'],
  ['reversed-pair', { s: units(0xde42, 0xd83d) }, '{"variables":{"s":"\\ude42\\ud83d"}}'],
  ['embedded-lone', { s: units(0x61, 0xd800, 0x62) }, '{"variables":{"s":"a\\ud800b"}}'],
  ['double-high', { s: units(0xd800, 0xd800) }, '{"variables":{"s":"\\ud800\\ud800"}}'],
  ['high-at-end', { s: units(0x41, 0xdbff) }, '{"variables":{"s":"A\\udbff"}}'],
  ['valid-pair', { s: units(0xd83d, 0xde42) }, '{"variables":{"s":"🙂"}}'],
  ['max-pair', { s: units(0xdbff, 0xdfff) }, '{"variables":{"s":"\u{10ffff}"}}'],
  [
    'units-not-marker-with-extra-key',
    { $utf16: [0x41], x: 1 },
    '{"variables":{"$utf16":[65],"x":1}}',
  ],
];
const rejections: [string, Value][] = [
  ['bigint-root', { variables: { $type: 'int64', decimal: '1' } }],
  ['bigint-member', { variables: { a: { $type: 'int64', decimal: '-9007199254740993' } } }],
  ['bigint-in-array', { variables: [1, { $type: 'int64', decimal: '0' }] }],
  ['query-id-null', { queryId: null, variables: {} }],
  ['query-id-omitted', { variables: {} }],
];
export const mexRequestTypedScope = {
  id: 'wa.mex-x.request-typed',
  version: 1,
  operations: [operation],
  properties: [
    'undefined members are omitted, undefined array elements and non-finite numbers become null, and negative zero becomes 0 in the w:mex body.',
    'Lone UTF-16 surrogates are emitted as lowercase \\uXXXX escapes; valid surrogate pairs are emitted as literal 4-byte UTF-8.',
    'BigInt anywhere in the variables, and a null or missing persisted query ID, reject before any request is produced.',
    'An empty-string or zero query ID is still attached as the query_id attribute; the IQ is a get to s.whatsapp.net in xmlns w:mex with one <query> child.',
  ],
  finiteDomains: {
    bodyCases: bodies.length,
    rejectionCases: rejections.length,
    queryIdCases: 3,
    structureCases: 1,
  },
  oracle:
    'Literal JSON texts from ECMA-262 SerializeJSONProperty/QuoteJSONString (ES2019 well-formed stringify) with an authored UTF-8 encoder. Rejection and query_id behavior is source characterization of WAWebMexRelayEnvironment.fetchFunc/sendMexIq (nullthrows on params.id, query_id when id != null) at 1052834804 and 1054085650.',
  gaps: [
    'The typed input grammar is a Sentinel operation contract, not a WhatsApp or GraphQL type system.',
    'Variables are not validated against the persisted document argument definitions; no server acceptance is implied.',
    'The IQ id format/lifetime is a separate operation.',
    'Functions, symbols, cyclic values and toJSON hooks are not representable inputs.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
const query = (result: Value): Value => {
  const children = read(result, 'children');
  return Array.isArray(children) && children.length === 1 ? children[0]! : { $type: 'absent' };
};
async function rejected(subject: Context['subject'], input: Value) {
  try {
    await subject.invoke(operation, input);
    return false;
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      (error as { status?: unknown }).status === 'operation-error'
    )
      return true;
    throw error;
  }
}
export function mexRequestTypedSuite({ contractTest }: API) {
  const tests = [];
  for (const [name, variables, text] of bodies)
    tests.push(
      contractTest(`wa.mex-x.request-typed/body-${name}@1`, async ({ subject, assert }) => {
        const input: Record<string, Value> = { queryId: '30445081048424116' };
        if (variables !== undefined) input.variables = variables;
        const result = await subject.invoke(operation, input);
        assert.equal(read(query(result), 'body'), bodyOf(text));
      }),
    );
  for (const [name, input] of rejections)
    tests.push(
      contractTest(`wa.mex-x.request-typed/reject-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await rejected(subject, input), true);
      }),
    );
  for (const [name, queryId] of [
    ['empty', ''],
    ['zero', '0'],
    ['persisted', '24404358912487870'],
  ] as [string, string][])
    tests.push(
      contractTest(`wa.mex-x.request-typed/query-id-${name}@1`, async ({ subject, assert }) => {
        const result = await subject.invoke(operation, { queryId, variables: { a: 1 } });
        assert.equal(read(query(result), 'attrs'), { query_id: queryId });
        assert.equal(read(query(result), 'body'), bodyOf('{"variables":{"a":1}}'));
      }),
    );
  tests.push(
    contractTest('wa.mex-x.request-typed/structure-iq-get@1', async ({ subject, assert }) => {
      const result = await subject.invoke(operation, { queryId: '1', variables: null });
      const attrs = read(result, 'attrs');
      assert.equal(read(result, 'tag'), 'iq');
      assert.equal(
        { to: read(attrs, 'to'), type: read(attrs, 'type'), xmlns: read(attrs, 'xmlns') },
        { to: 's.whatsapp.net', type: 'get', xmlns: 'w:mex' },
      );
      assert.equal(typeof read(attrs, 'id') === 'string' && read(attrs, 'id') !== '', true);
      assert.equal(read(query(result), 'tag'), 'query');
      assert.equal(read(query(result), 'body'), bodyOf('{"variables":null}'));
    }),
  );
  return { id: mexRequestTypedScope.id, version: mexRequestTypedScope.version, tests };
}
