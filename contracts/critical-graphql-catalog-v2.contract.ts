// Ordinary executable catalog assertions. Identical source runs for every target.
// Document identities and local null/default policies do not establish server acceptance.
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
export const criticalGraphqlCatalogV2Scope = {
  version: 2,
  operations: [
    'wa.graphql.catalog-document@1',
    'wa.graphql.catalog-wire-variables@1',
    'wa.graphql.catalog-friendly-variables@1',
    'wa.graphql.catalog-page@2',
  ],
  properties: [
    'Persisted catalog, product and collection documents retain their exact local ID, operation kind and response discriminator.',
    'Original Relay filters declared top-level variables, supplies its document default and derives the stable JSON request identifier; nested values remain intact.',
    'The native friendly builder retains its stated numeric-string, dimension, cursor and JID policies; the original full caller is a separate unbound operation.',
    'Document-bound response decoding retains selected product IDs/names, ordering, opaque cursors and Unicode; unselected extra fields do not appear in observations.',
    'The finite malformed/null/missing/duplicate-ID cases retain literal expected local observations, including implementation policy disagreements.',
  ],
  finiteDomains: {
    documents: 3,
    wireVariableCases: 4,
    friendlyBuilderCases: 8,
    responseCases: 23,
    maxProducts: 3,
    maxCursorBytes: 2049,
    maxInvocationsPerTest: 1,
  },
  presenceSchema:
    'catalog-page-presence@2: missing, undefined, null, and value are distinct own-property observations; no input-derived defaults',
  migration: {
    priorSuite: 'wa.graphql.catalog',
    priorVersion: 1,
    priorSha256: 'bc5cc9758f1ce33464af7d9315070555da7cbcedeb5ecf8cb503e766b1b09c58',
    reason:
      'V1 selected projection collapsed absent or undefined values into null. V2 preserves actual property presence and retains V1 source and receipts unchanged.',
  },
  oracle:
    'Manually fixed document/variable/shape/cursor literals. Persisted metadata is local source characterization, not an independent server registration oracle. JSON/GraphQL structural rules do not imply schema-requiredness.',
  gaps: [
    'Original Relay wire-variable filtering and native friendly construction are distinct operations; unsupported operations remain binding-unavailable.',
    'Only the stated product ID/name and cursor observation projection is shared. Original normalization uses selected document fields; native domain decoding has its own policies.',
    'No complete original request caller, account/sanction checks, transport, authentication, HTTP/MEX envelope, GraphQL server schema validation or server acceptance.',
    'No full browser Relay configuration, gate domain closure, cross-page store publication/merging, deferred/streamed results, retries or universal proof.',
    'Null/missing/duplicate-identity behavior is explicitly scoped local characterization; library differences require a policy decision before any fix.',
  ],
} as const;
export function criticalGraphqlCatalogV2Suite({ contractTest }: API) {
  const tests = [];
  for (const [document, id, responseField] of [
    ['catalog', '30445081048424116', 'xwa_product_catalog_get_product_catalog'],
    ['product', '9660926520672123', 'xwa_product_catalog_get_product'],
    ['collections', '9430970660362540', 'xwa_product_catalog_get_collections'],
  ])
    tests.push(
      contractTest(`wa.graphql.catalog-v2/document-${document}@1`, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.graphql.catalog-document@1', { document: document! }),
          { id: id!, kind: 'query', responseField: responseField! },
        );
      }),
    );
  for (const [name, variables, expectedVariables, identifier] of [
    ['missing-request', {}, { request: null }, '30445081048424116{"request":null}'],
    [
      'null-request',
      { request: null, ignored: true },
      { request: null },
      '30445081048424116{"request":null}',
    ],
    [
      'nested-unknown',
      {
        request: {
          product_catalog: {
            limit: '50',
            jid: '15550000001@s.whatsapp.net',
            after: 'cursor🙂',
            extra: { z: 1, a: true },
          },
        },
        ignored: 'dropped',
      },
      {
        request: {
          product_catalog: {
            limit: '50',
            jid: '15550000001@s.whatsapp.net',
            after: 'cursor🙂',
            extra: { z: 1, a: true },
          },
        },
      },
      '30445081048424116{"request":{"product_catalog":{"after":"cursor🙂","extra":{"a":true,"z":1},"jid":"15550000001@s.whatsapp.net","limit":"50"}}}',
    ],
    [
      'numeric-boolean-array',
      { request: { a: [false, 0, null, 'é'], z: 2 }, ignored: [] },
      { request: { a: [false, 0, null, 'é'], z: 2 } },
      '30445081048424116{"request":{"a":[false,0,null,"é"],"z":2}}',
    ],
  ] as const)
    tests.push(
      contractTest(
        `wa.graphql.catalog-v2/wire-variables-${name}@1`,
        async ({ subject, assert }) => {
          assert.equal(
            await subject.invoke('wa.graphql.catalog-wire-variables@1', {
              document: 'catalog',
              variables: JSON.parse(JSON.stringify(variables)),
            }),
            { variables: JSON.parse(JSON.stringify(expectedVariables)), identifier },
          );
        },
      ),
    );
  const friendly = (after?: string, limit = '50', width = '100', height = '100') => ({
    status: 'variables',
    variables: {
      request: {
        product_catalog: {
          jid: '15550000001@s.whatsapp.net',
          limit,
          width,
          height,
          variant_thumbnail_width: width,
          variant_thumbnail_height: height,
          variant_info_fields: {},
          allow_shop_source: 'ALLOWSHOPSOURCE_FALSE',
          ...(after ? { after } : {}),
        },
      },
    },
  });
  for (const [name, input, expected] of [
    ['defaults', { jid: '15550000001@s.whatsapp.net' }, friendly()],
    [
      'explicit',
      { jid: '15550000001:9@s.whatsapp.net', limit: 1, width: 1, height: 1024, after: 'cursor🙂' },
      friendly('cursor🙂', '1', '1', '1024'),
    ],
    ['limit-low', { jid: '15550000001@s.whatsapp.net', limit: -1 }, { status: 'rejected' }],
    ['limit-high', { jid: '15550000001@s.whatsapp.net', limit: 101 }, { status: 'rejected' }],
    ['dimension-low', { jid: '15550000001@s.whatsapp.net', width: -1 }, { status: 'rejected' }],
    ['dimension-high', { jid: '15550000001@s.whatsapp.net', height: 1025 }, { status: 'rejected' }],
    [
      'cursor-boundary',
      { jid: '15550000001@s.whatsapp.net', after: 'x'.repeat(2048) },
      friendly('x'.repeat(2048)),
    ],
    [
      'cursor-overflow',
      { jid: '15550000001@s.whatsapp.net', after: 'x'.repeat(2049) },
      { status: 'rejected' },
    ],
  ] as [string, Value, Value][])
    tests.push(
      contractTest(`wa.graphql.catalog-v2/friendly-${name}@1`, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.graphql.catalog-friendly-variables@1', input),
          expected,
        );
      }),
    );
  const raw = (products: Value, paging: Value = { after: 'next', before: 'previous' }): Value => ({
    xwa_product_catalog_get_product_catalog: { product_catalog: { products, paging } },
  });
  const field = (record: Record<string, Value>, key: string): Value =>
    !Object.hasOwn(record, key)
      ? { kind: 'undefined' }
      : record[key] === null
        ? { kind: 'null' }
        : { kind: 'value', value: record[key]! };
  const productValues = (items: Value): Value =>
    items === null
      ? { kind: 'null' }
      : {
          kind: 'value',
          value: (items as Value[]).map((p): Value =>
            p === null
              ? { kind: 'null' }
              : {
                  kind: 'value',
                  value: {
                    id: field(p as Record<string, Value>, 'id'),
                    name: field(p as Record<string, Value>, 'name'),
                  },
                },
          ),
        };
  const page = (items: Value, after: Value = 'next', before: Value = 'previous'): Value => ({
    status: 'page',
    products: productValues(items),
    after: after === null ? { kind: 'null' } : { kind: 'value', value: after },
    before: before === null ? { kind: 'null' } : { kind: 'value', value: before },
  });
  const noPaging = (items: Value, paging: Value): Value => ({
    status: 'page',
    products: productValues(items),
    paging,
  });
  const a = { id: 'p1', name: 'Alpha' },
    b = { id: 'p2', name: 'Beta' },
    c = { id: 'p3', name: 'Gamma' };
  for (const [name, data, expected] of [
    ['empty', raw([]), page([])],
    ['single', raw([a]), page([a])],
    ['order-123', raw([a, b, c]), page([a, b, c])],
    ['order-321', raw([c, b, a]), page([c, b, a])],
    [
      'unicode',
      raw([{ id: '商品🙂', name: 'Café\u0000Tea' }], { after: 'α🙂', before: 'opaque+/=' }),
      page([{ id: '商品🙂', name: 'Café\u0000Tea' }], 'α🙂', 'opaque+/='),
    ],
    ['empty-cursors', raw([a], { after: '', before: '' }), page([a], '', '')],
    [
      'large-string-id',
      raw([{ id: '9007199254740993', name: 'Exact' }]),
      page([{ id: '9007199254740993', name: 'Exact' }]),
    ],
    [
      'unknown-fields',
      raw([{ ...a, not_selected: { private_value: 'synthetic' } }], {
        after: 'next',
        before: 'previous',
        extra: true,
      }),
      page([a]),
    ],
    ['products-null', raw(null), page(null)],
    ['paging-null', raw([a], null), noPaging([a], { kind: 'null' })],
    ['missing-root', {}, { status: 'root', observation: { kind: 'undefined' } }],
    [
      'null-root',
      { xwa_product_catalog_get_product_catalog: null },
      { status: 'root', observation: { kind: 'null' } },
    ],
    ['null-data', null, { status: 'rejected' }],
    ['products-number', raw(7), { status: 'rejected' }],
    ['products-object', raw({ id: 'p1' }), { status: 'rejected' }],
    ['products-string', raw('bad'), { status: 'rejected' }],
    ['numeric-product-id', raw([{ id: 7, name: 'Invalid' }]), { status: 'rejected' }],
    [
      'duplicate-id',
      raw([a, { id: 'p1', name: 'Updated' }]),
      page([
        { id: 'p1', name: 'Updated' },
        { id: 'p1', name: 'Updated' },
      ]),
    ],
    ['null-product', raw([null]), page([null])],
    ['missing-product-name', raw([{ id: 'p1' }]), page([{ id: 'p1' }])],
    ['null-product-name', raw([{ id: 'p1', name: null }]), page([{ id: 'p1', name: null }])],
    ['null-cursor-fields', raw([a], { after: null, before: null }), page([a], null, null)],
    [
      'missing-products',
      {
        xwa_product_catalog_get_product_catalog: {
          product_catalog: { paging: { after: 'next', before: 'previous' } },
        },
      },
      {
        status: 'page',
        products: { kind: 'undefined' },
        after: { kind: 'value', value: 'next' },
        before: { kind: 'value', value: 'previous' },
      },
    ],
  ] as [string, Value, Value][])
    tests.push(
      contractTest(`wa.graphql.catalog-v2/page-${name}@1`, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.graphql.catalog-page@2', {
            document: 'catalog',
            variables: { request: { product_catalog: { after: 'prior' } } },
            data,
          }),
          expected,
        );
      }),
    );
  return { id: 'wa.graphql.catalog-v2', version: 2, tests };
}

export const criticalGraphqlCatalogV2Provenance = [
  {
    url: 'https://raw.githubusercontent.com/polymorfa/hypermeow/7852ff1c171870a1fe43ce366799a00385572fd9/mex/spec.json',
    fileSha256: '35d8df331baae0e637b22b77f02b1df7736ba1b3615c213531fd2d6caac44c5f',
    scope:
      'Public persisted IDs, query kind and response discriminator; identity characterization only, not server registration',
  },
  {
    url: 'https://raw.githubusercontent.com/polymorfa/hypermeow/7852ff1c171870a1fe43ce366799a00385572fd9/business.go',
    fileSha256: '500155aaa511672f63a61aa4e95e305cd447f869ca76c4bcd7b5b6e0cac5c985',
    scope: 'Friendly builder and page decoder local native API policy; no transport qualification',
  },
  {
    url: 'https://raw.githubusercontent.com/oxidezap/whatsapp-rust/1fcb58a272334604261eb23f5e2a3f1b54059a33/wacore/src/iq/mex_operations.rs',
    fileSha256: 'ca62dec410314d5c118d1874dfd82e7ee81bd2f7ba95ff1960140b77f7d8da0a',
    scope:
      'Public catalog variable and response field shapes, explicitly heuristic and not server requiredness',
  },
] as const;

export const criticalGraphqlCatalogV2Groups = [
  {
    id: 'persisted-document-identity',
    prefix: 'wa.graphql.catalog-v2/document-',
    classification: 'local-document-identity-characterization',
    expected: 3,
  },
  {
    id: 'relay-wire-variable-pipeline',
    prefix: 'wa.graphql.catalog-v2/wire-variables-',
    classification: 'original-relay-local-variable-and-identifier-semantics',
    expected: 4,
  },
  {
    id: 'native-friendly-builder',
    prefix: 'wa.graphql.catalog-v2/friendly-',
    classification: 'native-library-policy-original-caller-unbound',
    expected: 8,
  },
  {
    id: 'document-bound-page-projection',
    prefix: 'wa.graphql.catalog-v2/page-',
    classification: 'local-response-shape-cursor-order-and-normalization-policy',
    expected: 23,
  },
] as const;
