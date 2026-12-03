// IQ response envelope structure handling with the MEX result parser. Executable assertions only.
// New operation wa.iq.response-structure@1; observation-only adapters never receive expected values.
//
// Input: { stanza: Node } with Node = { tag, attrs: {string: string}, content: null | bytes | Node[] }
// Output: {success:true, result:string}
//       | {success:false, code, text, type, backoff}      (code/backoff numbers or NaN float tags)
//       | {success:'parse-error', message}                (result parser rejected the stanza)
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
const operation = 'wa.iq.response-structure@1';
const NaNTag: Value = { $type: 'float64', value: 'nan' };
const b64 = (text: string) => {
  const bytes = Array.from(text, (c) => c.charCodeAt(0));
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
const bytes = (ascii: string): Value => ({ $type: 'bytes', base64: b64(ascii) });
const node = (tag: string, attrs: Record<string, string> = {}, content: Value = null): Value => ({
  tag,
  attrs,
  content,
});
const res = (text: string) => node('result', {}, bytes(text));
const err = (attrs: Record<string, string>) => node('error', attrs);
const iq = (content: Value, attrs: Record<string, string> = { type: 'result' }) =>
  node('iq', attrs, content);
const ok = (result: string): Value => ({ success: true, result });
const parseError = (tag: string, reason: string): Value => ({
  success: 'parse-error',
  message: `XmppParsingFailure: mexParser: expected <${tag}> ${reason}`,
});
const noResult = (tag = 'iq') => parseError(tag, 'to have child <result>');
const failure = (code: Value, text: string, type = '', backoff: Value = NaNTag): Value => ({
  success: false,
  code,
  text,
  type,
  backoff,
});
const cases: [string, Value, Value][] = [
  ['content-null', iq(null), noResult()],
  ['content-bytes', iq(bytes('{"data":{}}')), noResult()],
  ['content-empty-children', iq([]), noResult()],
  [
    'error-only',
    iq([err({ code: '401', text: 'not-authorized' })]),
    failure(401, 'not-authorized'),
  ],
  ['result-only', iq([res('{"data":1}')]), ok('{"data":1}')],
  ['error-then-result', iq([err({ code: '500' }), res('{}')]), failure(500, '')],
  ['result-then-error', iq([res('{"data":2}'), err({ code: '500' })]), ok('{"data":2}')],
  ['other-then-error', iq([node('info'), err({ code: '409' })]), noResult()],
  ['other-then-result', iq([node('info'), res('x')]), ok('x')],
  ['two-results-first-wins', iq([res('first'), res('second')]), ok('first')],
  [
    'result-with-children',
    iq([node('result', {}, [node('data')])]),
    parseError('result', 'to have binary content, but has children instead'),
  ],
  ['result-without-content', iq([node('result')]), parseError('result', 'to have content')],
  ['result-empty-bytes', iq([node('result', {}, bytes(''))]), ok('')],
  [
    'error-with-children-and-all-attrs',
    iq([node('error', { code: '429', text: 't', type: 'wait', backoff: '9' }, [node('detail')])]),
    failure(429, 't', 'wait', 9),
  ],
  ['uppercase-error-tag-not-error', iq([node('ERROR', { code: '400' })]), noResult()],
  ['error-type-attribute-on-iq-ignored', iq([res('ok')], { type: 'error' }), ok('ok')],
  [
    'iq-type-result-with-error-child',
    iq([err({ code: '403' })], { type: 'result' }),
    failure(403, ''),
  ],
  ['non-iq-root-tag', node('message', {}, [res('m')]), ok('m')],
  ['non-iq-root-without-result', node('ack', {}, [node('x')]), noResult('ack')],
  ['nested-result-not-searched', iq([node('wrap', {}, [res('deep')])]), noResult()],
  ['attrs-unicode-text', iq([err({ code: '1', text: 'é🙂' })]), failure(1, 'é🙂')],
  [
    'result-after-many-siblings',
    iq([node('a'), node('b'), node('c'), node('d'), res('late')]),
    ok('late'),
  ],
];
export const mexIqStructureScope = {
  id: 'wa.mex-x.iq-structure',
  version: 1,
  operations: [operation],
  properties: [
    'Only the first child decides the error path: an <error> first child yields the error envelope even when a <result> follows.',
    'A later <error> child, the IQ type attribute and the root tag never select the error path.',
    'The MEX parser selects the first direct <result> child; nested, missing or non-byte results reject with the source parsing reasons.',
    'Error children may carry children; their attributes still decode as the envelope.',
  ],
  finiteDomains: { structureCases: cases.length, maxChildren: 5, maxDepth: 3 },
  oracle:
    'Stated literal outcomes from WAParseIqResponse.parseIqResponse with the WAWebMexRelayEnvironment mexParser (WADeprecatedWapParser.parseOrThrow over WAParsableWapNode) at 1052834804 and 1054085650. Source characterization; no transport or server oracle.',
  gaps: [
    'Attribute values are strings; WapJid attributes and wire decoding are separate operations.',
    'Custom error parsers (the deprecatedSendIqErrorParser path) are not modeled.',
    'Error code/backoff parseInt breadth is covered by wa.mex-x.iq-error.',
  ],
} as const;
export function mexIqStructureSuite({ contractTest }: API) {
  const tests = cases.map(([name, stanza, expected]) =>
    contractTest(`wa.mex-x.iq-structure/${name}@1`, async ({ subject, assert }) => {
      assert.equal(await subject.invoke(operation, { stanza }), expected);
    }),
  );
  return { id: mexIqStructureScope.id, version: mexIqStructureScope.version, tests };
}
