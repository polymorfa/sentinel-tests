// Source-grounded WhatsApp MEX service request construction, revision-pinned expectations.
// New operation wa.mex.service-request@1; observation-only adapters never receive expected values.
//
// Input: { service, args: Typed[] } (positional native arguments; {$type:'absent'} is undefined)
// Output: {requested:true, queryId, body:{$type:'bytes'}} when the service reaches the w:mex
//         request boundary, or {requested:false, returned} when it settles without a request.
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
const operation = 'wa.mex.service-request@1';
const absent: Value = { $type: 'absent' };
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
const request = (queryId: string, body: string): Value => ({
  requested: true,
  queryId,
  body: { $type: 'bytes', base64: base64(utf8(body)) },
});
const N = '120363000000000001@newsletter',
  G = '120363000000000002@g.us',
  U = '15550000001@s.whatsapp.net';
// Persisted IDs and variable mappings read from revision 1054085650 Job/document modules.
const ids = {
  join: '24404358912487870',
  leave: '9767147403369991',
  remove: '30062808666639665',
  adminInfo: '26278439461859188',
  inviteCode: '29247029834912157',
  isInternal: '34119218944390847',
  growthInvite: '28250338504572715',
  linkPreview: '9101130456653613',
  privacyList: '26806428515612550',
  username: '25347099718279209',
};
const cases: [string, string, Value[], Value][] = [
  ['join', 'newsletter.join', [N], request(ids.join, `{"variables":{"newsletter_id":"${N}"}}`)],
  ['join-undefined-id', 'newsletter.join', [absent], request(ids.join, '{"variables":{}}')],
  ['leave', 'newsletter.leave', [N], request(ids.leave, `{"variables":{"newsletter_id":"${N}"}}`)],
  [
    'delete-first-attempt',
    'newsletter.delete',
    [N],
    request(ids.remove, `{"variables":{"newsletter_id":"${N}"}}`),
  ],
  [
    'admin-info',
    'newsletter.admin-info',
    [N],
    request(ids.adminInfo, `{"variables":{"newsletter_id":"${N}"}}`),
  ],
  [
    'group-invite-code',
    'group.invite-code',
    [G],
    request(ids.inviteCode, `{"variables":{"id":"${G}","query_context":"INVITE_CODE"}}`),
  ],
  [
    'group-is-internal',
    'group.is-internal',
    [G],
    request(ids.isInternal, `{"variables":{"id":"${G}"}}`),
  ],
  [
    'group-is-internal-null',
    'group.is-internal',
    [null],
    request(ids.isInternal, '{"variables":{"id":null}}'),
  ],
  [
    'growth-invite-all',
    'growth.create-invite-code',
    [U, 'CHAT_LIST', true],
    request(
      ids.growthInvite,
      `{"variables":{"input":{"receiver":"${U}","entry_point":"CHAT_LIST","server_send_sms":true}}}`,
    ),
  ],
  [
    'growth-invite-omitted-trailing',
    'growth.create-invite-code',
    [U],
    request(ids.growthInvite, `{"variables":{"input":{"receiver":"${U}"}}}`),
  ],
  [
    'growth-invite-undefined-middle',
    'growth.create-invite-code',
    [U, absent, false],
    request(
      ids.growthInvite,
      `{"variables":{"input":{"receiver":"${U}","server_send_sms":false}}}`,
    ),
  ],
  [
    'privacy-list-complete',
    'privacy.list',
    [{ jid: U, dhash: 'h1', category: 'contacts', type: 'except' }],
    request(
      ids.privacyList,
      `{"variables":{"input":{"query_input":[{"jid":"${U}","privacy_contact_list_type":{"dhash":"h1","category":"contacts","type":"except"}}]}}}`,
    ),
  ],
  [
    'privacy-list-partial',
    'privacy.list',
    [{ jid: U }],
    request(
      ids.privacyList,
      `{"variables":{"input":{"query_input":[{"jid":"${U}","privacy_contact_list_type":{}}]}}}`,
    ),
  ],
  [
    'privacy-list-extra-fields-dropped',
    'privacy.list',
    [{ jid: U, dhash: null, category: 'all', type: 'x', extra: 'ignored' }],
    request(
      ids.privacyList,
      `{"variables":{"input":{"query_input":[{"jid":"${U}","privacy_contact_list_type":{"dhash":null,"category":"all","type":"x"}}]}}}`,
    ),
  ],
  ['username-get', 'username.get', [], request(ids.username, '{"variables":{}}')],
];
// WHATWG URL parser validity decides whether the link-preview service issues a request.
const urls: [string, string, boolean][] = [
  ['https-path-query-fragment', 'https://example.com/a?b=1#c', true],
  ['http-ipv4', 'http://127.0.0.1:8080/', true],
  ['mailto', 'mailto:someone@example.com', true],
  ['javascript-scheme', 'javascript:void(0)', true],
  ['idn-host', 'https://例え.jp/', true],
  ['ipv6-host', 'http://[::1]/', true],
  ['missing-scheme', 'example.com', false],
  ['empty', '', false],
  ['empty-host', 'http://', false],
  ['space-in-host', 'https://exa mple.com/', false],
  ['scheme-relative', '//example.com/x', false],
  ['unterminated-ipv6', 'http://[::1/', false],
];
export const mexServiceRequestScope = {
  id: 'wa.mex-x.service-request',
  version: 1,
  sourceRevision: '1054085650',
  operations: [operation],
  properties: [
    'Each named service attaches its revision-1054085650 persisted query ID and builds the stated variables object from its native arguments.',
    'Undefined native arguments are omitted from variables objects, null is kept, and unread argument fields are not copied.',
    'The group invite-code service sends the stringified id with query_context INVITE_CODE; the retrying delete service issues the same first request.',
    'The link-preview service issues a request only for URLs accepted by the WHATWG URL parser and otherwise settles to null without a request.',
  ],
  finiteDomains: { services: 10, serviceCases: cases.length, urlCases: urls.length },
  oracle:
    'Persisted IDs and argument mappings read from revision 1054085650 Job and .graphql modules (source characterization, cited in the private inventory); JSON texts follow ECMA-262 JSON.stringify; URL validity follows the WHATWG URL Standard parser. A changed persisted ID at a later revision fails by design and needs a new versioned expectation.',
  gaps: [
    'Persisted IDs do not establish server acceptance, document registration or account eligibility.',
    'Response interpretation of these services (state checks, 404 mapping, retries after the first attempt) is not observed.',
    'Only ten services of the MEX surface are mapped here; the remaining Job inventory is backlog.',
    'Arguments are synthetic identifiers; no real newsletter, group, user or invite is involved.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexServiceRequestSuite({ contractTest }: API) {
  const tests = [];
  for (const [name, service, args, expected] of cases)
    tests.push(
      contractTest(`wa.mex-x.service-request/${name}@1`, async ({ subject, assert }) => {
        const observed = await subject.invoke(operation, { service, args });
        assert.equal(read(observed, 'requested'), true);
        assert.equal(read(observed, 'queryId'), read(expected, 'queryId'));
        assert.equal(read(observed, 'body'), read(expected, 'body'));
      }),
    );
  for (const [name, url, valid] of urls)
    tests.push(
      contractTest(
        `wa.mex-x.service-request/link-preview-${name}@1`,
        async ({ subject, assert }) => {
          const observed = await subject.invoke(operation, {
            service: 'newsletter.link-preview',
            args: [url],
          });
          if (valid) {
            if (Array.from(url).some((c) => c === '"' || c === '\\' || c.charCodeAt(0) < 0x20))
              throw Error('URL literal needs no JSON escapes');
            const expected = request(ids.linkPreview, `{"variables":{"input":{"url":"${url}"}}}`);
            assert.equal(read(observed, 'requested'), true);
            assert.equal(read(observed, 'queryId'), read(expected, 'queryId'));
            assert.equal(read(observed, 'body'), read(expected, 'body'));
          } else assert.equal(observed, { requested: false, returned: null });
        },
      ),
    );
  return { id: mexServiceRequestScope.id, version: mexServiceRequestScope.version, tests };
}
