// Candidate shared local-caller assertions V2. V1 is retained unchanged; V2 corrects a manually authored ASCII oracle missing its outer JSON closing brace. No target source or expected output is sent to the adapter.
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
const ascii = (literal: string) =>
  Array.from(literal, (c) => {
    const n = c.charCodeAt(0);
    if (n > 127) throw Error('ASCII oracle literal required');
    return n;
  });
export const criticalGraphqlCallerScopeV2 = {
  version: 2,
  operations: [
    'wa.graphql.caller-request@1',
    'wa.graphql.caller-parser@1',
    'wa.graphql.caller-iq-response@1',
    'wa.graphql.caller-response@1',
  ],
  finiteDomains: {
    persistedDocuments: 3,
    documentWrappers: 2,
    variablePresenceShapes: 4,
    documentWrapperPresenceProduct: 24,
    UTF8ProperPrefixes: 5,
    maxParserBytes: 4096,
  },
  properties: [
    'Actual native caller chain constructs w:mex IQ and query_id with original persisted documents before transport',
    'Missing, null and present variables retain distinct literal JSON byte representations; cursor and unknown fields retain their local caller representation',
    'Original constructed result parser follows independent UTF8 valid/incomplete byte answers and rejects missing result child without losing subsequent parser usability',
    'Actual IQ response decoder preserves selected transport code/text/type/backoff values',
    'Exact lexical caller response validator preserves present false/zero/empty data and rejects the stated missing/null/array shapes',
  ],
  oracle:
    'Literal ASCII/UTF8 byte answers and independently stated JSON/presence rules. Document IDs and IQ/validator policy are source characterization; UTF8 proper-prefix answers follow the WHATWG UTF8 decoder. No related-library roundtrip oracle.',
  gaps: [
    'Debugger stops before WAComms; no transport, server, account or full fetchQuery roundtrip acceptance',
    'Response parser and exact lexical validator execute while paused in actual caller frames; asynchronous posttransport orchestration, WAM publication, cache/store merge and real pagination calls remain unqualified',
    'Full original factory dependency/gate/provider/bootstrap domains remain P0; selected original full exports initialize in a DERIVED entry-linked Babel/data/native-browser context',
    'Finite input assignments and retained seeds are not exhaustive unbounded JSON/UTF8/resource/security or formal proofs',
    'Library adapters for these exact caller observations remain unavailable until separately admitted',
  ],
} as const;
export function criticalGraphqlCallerSuiteV2({ contractTest }: API) {
  const tests = [];
  const documents = [
    ['catalog', '30445081048424116'],
    ['product', '9660926520672123'],
    ['collections', '9430970660362540'],
  ] as const;
  const shapes: [string, Value, string][] = [
    ['absent', { variablesPresent: false }, '{}'],
    ['null', { variables: null }, '{"variables":null}'],
    ['empty', { variables: {} }, '{"variables":{}}'],
    ['cursor', { variables: { cursor: 'q', count: 1 } }, '{"variables":{"cursor":"q","count":1}}'],
  ];
  for (const [document, id] of documents)
    for (const documentWrapper of ['direct', 'default'])
      for (const [name, shape, literal] of shapes)
        tests.push(
          contractTest(
            `wa.graphql.caller/request-${document}-${documentWrapper}-${name}@2`,
            async ({ subject, assert }) => {
              const result = (await subject.invoke('wa.graphql.caller-request@1', {
                document,
                documentWrapper,
                ...(shape as object),
              })) as any;
              assert.equal(result.tag, 'iq');
              assert.equal(
                { to: result.attrs.to, type: result.attrs.type, xmlns: result.attrs.xmlns },
                { to: 's.whatsapp.net', type: 'get', xmlns: 'w:mex' },
              );
              assert.equal(typeof result.attrs.id, 'string');
              assert.equal(/^\d{1,5}\.\d{1,5}-1$/.test(result.attrs.id), true);
              assert.equal(
                result.attrs.id
                  .split(/[.-]/)
                  .slice(0, 2)
                  .every((n: string) => Number(n) <= 65535),
                true,
              );
              assert.equal(result.query, {
                tag: 'query',
                attrs: { query_id: id },
                bytes: ascii(literal),
              });
            },
          ),
        );
  for (const [name, variables, expected] of [
    [
      'unicode',
      { cursor: '☃🙂' },
      [
        ...ascii('{"variables":{"cursor":"'),
        0xe2,
        0x98,
        0x83,
        0xf0,
        0x9f,
        0x99,
        0x82,
        ...ascii('"}}'),
      ],
    ],
    [
      'unknown-key',
      { request: { after: 'opaque', limit: '50' }, ignored: true },
      ascii('{"variables":{"request":{"after":"opaque","limit":"50"},"ignored":true}}'),
    ],
  ] as [string, Value, number[]][])
    tests.push(
      contractTest(`wa.graphql.caller/request-${name}@2`, async ({ subject, assert }) => {
        const result = (await subject.invoke('wa.graphql.caller-request@1', { variables })) as any;
        assert.equal(result.query.bytes, expected);
      }),
    );
  const parserCases: [string, number[], string][] = [
    ['empty', [], ''],
    ['json', ascii('{}'), '{}'],
    ['unicode', [0xe2, 0x98, 0x83, 0xf0, 0x9f, 0x99, 0x82], '☃🙂'],
    ['malformed-byte', [255], '�'],
    ['maximum-admitted', Array.from({ length: 4096 }, () => 65), 'A'.repeat(4096)],
  ];
  for (const [label, scalar] of [
    ['snow', [0xe2, 0x98, 0x83]],
    ['smile', [0xf0, 0x9f, 0x99, 0x82]],
  ] as [string, number[]][])
    for (let width = 1; width < scalar.length; width++)
      parserCases.push([label + '-prefix-' + width, scalar.slice(0, width), '�']);
  for (const [name, responseBytes, text] of parserCases)
    tests.push(
      contractTest(`wa.graphql.caller/result-parser-${name}@2`, async ({ subject, assert }) => {
        const result = (await subject.invoke('wa.graphql.caller-parser@1', {
          responseKind: 'result',
          responseBytes,
        })) as any;
        assert.equal(result.results, [{ status: 'ok', text }]);
      }),
    );
  tests.push(
    contractTest(
      'wa.graphql.caller/missing-result-then-valid-same-parser@2',
      async ({ subject, assert }) => {
        const result = (await subject.invoke('wa.graphql.caller-parser@1', {
          responses: [
            { responseKind: 'missing-result' },
            { responseKind: 'result', responseBytes: ascii('{}') },
          ],
        })) as any;
        assert.equal(result.results, [
          {
            status: 'rejected',
            name: 'XmppParsingFailure',
            parser: 'mexParser',
            reason: 'expected <iq> to have child <result>',
          },
          { status: 'ok', text: '{}' },
        ]);
      },
    ),
  );
  for (const [name, errorAttrs, expected] of [
    [
      'retry',
      { code: '429', text: 'slow', type: 'wait', backoff: '30' },
      { status: 'error', code: 429, text: 'slow', type: 'wait', backoff: 30 },
    ],
    [
      'missing',
      {},
      { status: 'error', code: { kind: 'NaN' }, text: '', type: '', backoff: { kind: 'NaN' } },
    ],
    [
      'decimal-prefix',
      { code: '500suffix', backoff: '12s', text: 'x' },
      { status: 'error', code: 500, text: 'x', type: '', backoff: 12 },
    ],
  ] as [string, Value, Value][])
    tests.push(
      contractTest(`wa.graphql.caller/iq-error-${name}@2`, async ({ subject, assert }) =>
        assert.equal(
          await subject.invoke('wa.graphql.caller-iq-response@1', {
            responseKind: 'error',
            errorAttrs,
          }),
          expected,
        ),
      ),
    );
  tests.push(
    contractTest('wa.graphql.caller/iq-result-raw-json@2', async ({ subject, assert }) =>
      assert.equal(
        await subject.invoke('wa.graphql.caller-iq-response@1', {
          responseKind: 'result',
          responseBytes: ascii('{"data":null}'),
        }),
        { status: 'ok', result: '{"data":null}' },
      ),
    ),
  );
  for (const [name, data] of [
    ['false', false],
    ['zero', 0],
    ['empty-string', ''],
    ['empty-array', []],
    ['object', {}],
    [
      'cursor',
      { items: [{ id: 'synthetic' }], page_info: { end_cursor: 'opaque', has_next_page: true } },
    ],
  ] as [string, Value][])
    tests.push(
      contractTest(`wa.graphql.caller/response-data-${name}@2`, async ({ subject, assert }) =>
        assert.equal(await subject.invoke('wa.graphql.caller-response@1', { response: { data } }), {
          status: 'ok',
          data,
        }),
      ),
    );
  for (const [name, response, detail] of [
    ['missing', {}, 'data is missing in mex response'],
    ['null-data', { data: null }, 'data is missing in mex response'],
    ['array', [], 'mex response is an array'],
  ] as [string, Value, string][])
    tests.push(
      contractTest(`wa.graphql.caller/response-reject-${name}@2`, async ({ subject, assert }) =>
        assert.equal(await subject.invoke('wa.graphql.caller-response@1', { response }), {
          status: 'rejected',
          name: 'MexPayloadParsingError',
          detail,
        }),
      ),
    );
  return { id: 'wa.graphql.caller-local', version: 2, tests };
}

export const criticalGraphqlCallerMigrationV2 = {
  parentSuiteSha256: '8f1cb613b70786eb6230a785be854e5d230e213362c47d8a3e9f3708572774b2',
  change:
    'Correct unknown-key manually authored JSON ASCII literal by adding its required outer closing brace; no observed-output-derived expectation or other assertion changes',
  oldFailureRetained: true,
} as const;
