// Authored executable assertions; no vendor source. Version 1 is immutable on admission.
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
export const missing: Value = { $type: 'absent' };
export const orderStates = [
  'pending',
  'processing',
  'partially_shipped',
  'shipped',
  'completed',
  'canceled',
  'payment_requested',
  'preparing_to_ship',
  'delivered',
  'confirmed',
  'delayed',
  'out_for_delivery',
  'failed',
  'refunded',
] as const;
export const paymentStates = ['pending', 'captured', 'failed'] as const;
export const scope = {
  version: 1,
  sourceRevision: '1054085650',
  operations: [
    'wa.channels.chat@1',
    'wa.status.mention-parse@1',
    'wa.status.normalize-id@1',
    'wa.channels.status-metadata@1',
    'wa.channels.role@1',
    'wa.channels.muted@1',
    'wa.channels.picture-url@1',
    'wa.business.catalog-validate@1',
    'wa.business.numeric@1',
    'wa.business.attachment@1',
    'wa.business.bid-ceiling@1',
    'wa.business.order-status@1',
    'wa.business.payment-info@1',
    'wa.business.tracking@1',
    'wa.broadcast.secret@1',
    'library.baileys.product-node@1',
    'library.baileys.order-node@1',
  ],
  gaps: [
    'Gate/provider/bootstrap/caller/variant closure is required before original execution; authored inputs are synthetic, never observed assignments.',
    'No server/account/channel enablement, transport, payment settlement, status-origin attribution or broadcast delivery acceptance.',
    'Finite input products and boundary probes do not exhaust strings, bytes, JSON, temporal histories or security properties.',
    'No persistent model, worker, storage, restart/reconnect or gate update propagation execution.',
    'Baileys native business serialization/parser cohort is library-only; it is not WhatsApp parity.',
  ],
} as const;
const b = (api: API, v: number[]) => api.bytes(Uint8Array.from(v));
const seedNumbers = () => {
  let state = 0x6c8e9cf5;
  return Array.from({ length: 128 }, () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state % 1000000;
  });
};
export function channelsSuite(api: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const add = (id: string, run: (ctx: Context) => Promise<void>) =>
    tests.push(api.contractTest(`wa.channels/${id}@1`, run));
  for (const role of [
    'admin',
    'owner',
    'follower',
    'guest',
    '',
    'ADMIN',
    'administrator',
    null,
    false,
    0,
  ])
    add(`role-${JSON.stringify(role)}`, async ({ subject, assert }) => {
      assert.equal(
        await subject.invoke('wa.channels.role@1', { role }),
        role === 'admin' || role === 'owner',
      );
    });
  for (const value of [-2, -1, 0, 1, '-1', null, false, missing])
    add(`mute-${JSON.stringify(value)}`, async ({ subject, assert }) => {
      assert.equal(await subject.invoke('wa.channels.muted@1', { value }), value === -1);
    });
  const numbers: [Value, Value][] = [
    [missing, null],
    [null, null],
    ['', 0],
    ['0', 0],
    ['0007', 7],
    ['-1', -1],
    ['1.5', 1.5],
    ['1e3', 1000],
    ['invalid', null],
    [false, 0],
    [true, 1],
  ];
  for (let row = 0; row < numbers.length; row++) {
    const [serverId, serverNumber] = numbers[row]!;
    add(`status-presence-row-${row}`, async ({ subject, assert }) => {
      for (const [sentTime, timeNumber] of numbers) {
        const bothMissing =
          (serverId === null || serverId === missing) &&
          (sentTime === null || sentTime === missing);
        assert.equal(
          await subject.invoke('wa.channels.status-metadata@1', { serverId, sentTime }),
          bothMissing ? null : { lastStatusServerId: serverNumber, lastStatusSentTime: timeNumber },
        );
      }
    });
  }
  for (const [id, path, expected] of [
    ['null', null, null],
    ['absent', missing, null],
    ['empty', '', null],
    ['root', '/v/a', 'https://pps.whatsapp.net/v/a'],
    ['relative', 'v/a', 'https://pps.whatsapp.net/v/a'],
    ['parent', '../a', 'https://pps.whatsapp.net/a'],
    ['query', '?q=1', 'https://pps.whatsapp.net/?q=1'],
    ['fragment', '#a', 'https://pps.whatsapp.net/#a'],
    ['absolute', 'https://example.invalid/p', 'https://example.invalid/p'],
    ['network-path', '//example.invalid/p', 'https://example.invalid/p'],
  ] as [string, Value, Value][])
    add(`picture-${id}`, async ({ subject, assert }) =>
      assert.equal(await subject.invoke('wa.channels.picture-url@1', { path }), expected),
    );
  add('role-and-mute-replay', async ({ subject, assert }) => {
    for (const [role, mute, owner, muted] of [
      ['guest', 0, false, false],
      ['admin', -1, true, true],
      ['follower', 0, false, false],
      ['owner', -1, true, true],
      ['guest', 0, false, false],
    ] as const) {
      assert.equal(await subject.invoke('wa.channels.role@1', { role }), owner);
      assert.equal(await subject.invoke('wa.channels.muted@1', { value: mute }), muted);
    }
  });
  for (const role of ['owner', 'admin', 'follower', 'guest', missing])
    for (const mute of ['ON', 'OFF', missing])
      add(
        `chat-role-mute-${JSON.stringify(role)}-${JSON.stringify(mute)}`,
        async ({ subject, assert }) => {
          for (const name of [missing, '', 'Synthetic channel'])
            for (const creation of [missing, 0, 123456]) {
              const newsletter: Record<string, Value> = { idJid: '123456789@newsletter' };
              if (role !== missing)
                newsletter.newsletterMembershipMetadataMixin = { membershipType: role };
              if (mute !== missing)
                newsletter.newsletterUserSettingsMetadataMixin = [
                  { type: 'MUTE_ADMIN_ACTIVITY', value: mute },
                ];
              if (name !== missing)
                newsletter.newsletterNameMetadataMixin = { nameElementValue: name };
              if (creation !== missing)
                newsletter.newsletterCreationTimeMetadataMixin = { creationTimeValue: creation };
              const expected: Record<string, Value> = {
                id: '123456789@newsletter',
                name,
                isReadOnly: role === missing ? missing : !['owner', 'admin'].includes(String(role)),
                t: creation,
              };
              if (mute !== missing) expected.muteExpiration = mute === 'ON' ? -1 : 0;
              assert.equal(await subject.invoke('wa.channels.chat@1', { newsletter }), expected);
            }
        },
      );
  return { id: 'wa.expansion.channels-v1', version: 1, tests };
}
export function catalogSuite(api: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const add = (id: string, run: (ctx: Context) => Promise<void>) =>
    tests.push(api.contractTest(`wa.business.catalog/${id}@1`, run));
  const names = ['', ' ', '\t\n', 'item', '🙂', '0'];
  for (let name = 0; name < names.length; name++)
    for (const images of [[], ['synthetic-image']])
      for (const required of [false, true])
        for (const country of ['', ' ', 'LB']) {
          const input = {
            itemName: names[name]!,
            images,
            isCountryOfOriginRequired: required,
            countryOfOrigin: country,
          };
          const blocked = name < 3 || images.length === 0 || (required && country !== 'LB');
          add(
            `save-${name}-${images.length}-${required}-${JSON.stringify(country)}`,
            async ({ subject, assert }) => {
              assert.equal(await subject.invoke('wa.business.catalog-validate@1', input), {
                hasBlockingError: blocked,
                nameValid: name >= 3,
                imagesValid: images.length !== 0,
              });
            },
          );
        }
  for (const [id, values, valid] of [
    ['valid', ['', '0', '00', '1', '.5', '5.', '5.0', '000.000'], true],
    [
      'invalid',
      ['.', '..', '1.2.3', '-1', '+1', '1e3', ' 1', '1 ', '١', 'NaN', 'Infinity', '0x10'],
      false,
    ],
  ] as const)
    add(`numeric-${id}`, async ({ subject, assert }) => {
      for (const text of values)
        assert.equal(await subject.invoke('wa.business.numeric@1', { text }), valid);
    });
  for (let shard = 0; shard < 4; shard++)
    add(`numeric-generated-digits-and-corruptions-${shard}`, async ({ subject, assert }) => {
      for (const n of seedNumbers().slice(shard * 32, (shard + 1) * 32)) {
        assert.equal(await subject.invoke('wa.business.numeric@1', { text: String(n) }), true);
        assert.equal(await subject.invoke('wa.business.numeric@1', { text: `${n}x` }), false);
      }
    });
  for (const mediaType of ['image', 'video', 'audio', 'document', '', null])
    for (const file of [missing, null, false, 0, {}, 'file'])
      add(`attachment-${mediaType}-${JSON.stringify(file)}`, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.business.attachment@1', { data: { mediaType, file } }),
          file !== missing && file !== null && (mediaType === 'image' || mediaType === 'video'),
        );
      });
  add('attachment-no-attachment', async ({ subject, assert }) => {
    for (const data of [missing, null])
      assert.equal(await subject.invoke('wa.business.attachment@1', { data }), true);
  });
  for (const bid of [null, missing, -1, 0, 1, 100])
    add(`ceiling-${JSON.stringify(bid)}`, async ({ subject, assert }) => {
      for (const ceiling of [null, missing, -1, 0, 1, 100])
        assert.equal(
          await subject.invoke('wa.business.bid-ceiling@1', { bid, ceiling }),
          typeof bid === 'number' && typeof ceiling === 'number' && bid > ceiling,
        );
    });
  return { id: 'wa.expansion.catalog-v1', version: 1, tests };
}
export function orderSuite(api: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const add = (id: string, run: (ctx: Context) => Promise<void>) =>
    tests.push(api.contractTest(`wa.business.orders/${id}@1`, run));
  for (const status of orderStates)
    add(`status-${status}`, async ({ subject, assert }) => {
      for (const payment of [...paymentStates, null, 'unknown']) {
        const input = {
          reference_id: 'synthetic-ref',
          order: { status },
          payment: { status: payment },
        };
        assert.equal(
          await subject.invoke('wa.business.order-status@1', { json: JSON.stringify(input) }),
          {
            refId: 'synthetic-ref',
            status,
            paymentStatus: payment !== null && payment !== 'unknown' ? payment : missing,
            orderCreatorSurface: missing,
          },
        );
      }
    });
  for (const refId of [null, missing, '', 0, false, 'ref'])
    add(`reference-presence-${JSON.stringify(refId)}`, async ({ subject, assert }) => {
      const payload: Record<string, Value> = {
        order: { status: 'pending', order_creator_surface: 'biz_inbox' },
      };
      if (refId !== missing) payload.reference_id = refId;
      assert.equal(
        await subject.invoke('wa.business.order-status@1', { json: JSON.stringify(payload) }),
        refId === null || refId === missing
          ? null
          : { refId, status: 'pending', paymentStatus: missing, orderCreatorSurface: 'biz_inbox' },
      );
    });
  for (const json of [
    '{',
    'null',
    '[]',
    '{}',
    'false',
    '0',
    '"x"',
    '{"reference_id":"r","order":{"status":"future"}}',
    '{"reference_id":"r","order":{"status":"PENDING"}}',
  ])
    add(`malformed-${JSON.stringify(json)}`, async ({ subject, assert }) => {
      assert.equal(await subject.invoke('wa.business.order-status@1', { json }), null);
      assert.equal(
        await subject.invoke('wa.business.order-status@1', {
          json: '{"reference_id":"r","payment":{"status":"captured"}}',
        }),
        { refId: 'r', status: missing, paymentStatus: 'captured', orderCreatorSurface: missing },
      );
    });
  for (const status of [...orderStates, 'future'])
    add(`tracking-${status}`, async ({ subject, assert }) => {
      for (const tracking of [missing, null, false, 0, '', {}, { url: 'https://example.invalid' }])
        assert.equal(
          await subject.invoke('wa.business.tracking@1', { order: { status, tracking } }),
          tracking !== missing &&
            tracking !== null &&
            !['canceled', 'refunded', 'failed'].includes(status),
        );
    });
  for (const paymentStatus of [missing, null, '', 0, false, ...paymentStates, 'future'])
    add(`payment-raw-${JSON.stringify(paymentStatus)}`, async ({ subject, assert }) => {
      const payload: Record<string, Value> = { reference_id: 'r' };
      if (paymentStatus !== missing) payload.payment_status = paymentStatus;
      assert.equal(
        await subject.invoke('wa.business.payment-info@1', { json: JSON.stringify(payload) }),
        paymentStatus === null || paymentStatus === missing
          ? null
          : { refId: 'r', paymentMethod: missing, paymentStatus },
      );
    });
  add('payment-method-zero-false-null-presence', async ({ subject, assert }) => {
    for (const paymentMethod of [0, false, '', 'pix', {}, []])
      assert.equal(
        await subject.invoke('wa.business.payment-info@1', {
          json: JSON.stringify({ reference_id: 'r', payment_method: paymentMethod }),
        }),
        { refId: 'r', paymentMethod, paymentStatus: missing },
      );
  });
  return { id: 'wa.expansion.orders-v1', version: 1, tests };
}
export function broadcastSuite(api: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const fields = [
    'extendedTextMessage',
    'imageMessage',
    'videoMessage',
    'documentMessage',
    'audioMessage',
    'stickerMessage',
    'interactiveMessage',
    'productMessage',
  ];
  const secret = b(
    api,
    Array.from({ length: 32 }, (_, i) => i),
  );
  for (const field of fields)
    for (const context of [
      missing,
      null,
      {},
      { mentionedJid: ['synthetic@s.whatsapp.net'], ephemeralSharedSecret: b(api, [255]) },
    ])
      tests.push(
        api.contractTest(
          `wa.broadcast.secret/${field}-${JSON.stringify(context)}@1`,
          async ({ subject, assert }) => {
            const content: Record<string, Value> = { caption: 'synthetic', contextInfo: context };
            if (context === missing) delete content.contextInfo;
            const proto = { [field]: content, messageContextInfo: { sentinel: 7 } };
            const preserved =
              context && context !== missing ? (context as Record<string, Value>) : {};
            const result = await subject.invoke('wa.broadcast.secret@1', { proto, secret });
            assert.equal(result, {
              result: {
                proto: {
                  ...proto,
                  [field]: {
                    ...content,
                    contextInfo: { ...preserved, ephemeralSharedSecret: secret },
                  },
                },
                injected: true,
              },
              inputUnchanged: true,
            });
          },
        ),
      );
  for (const conversation of ['', 'hello', '🙂', 0, false])
    tests.push(
      api.contractTest(
        `wa.broadcast.secret/conversation-${JSON.stringify(conversation)}@1`,
        async ({ subject, assert }) => {
          assert.equal(
            await subject.invoke('wa.broadcast.secret@1', {
              proto: { conversation, marker: 1 },
              secret,
            }),
            {
              result: {
                proto: {
                  marker: 1,
                  extendedTextMessage: {
                    text: conversation,
                    contextInfo: { ephemeralSharedSecret: secret },
                  },
                },
                injected: true,
              },
              inputUnchanged: true,
            },
          );
        },
      ),
    );
  for (const proto of [
    {},
    { conversation: null },
    { locationMessage: { latitude: 0 } },
    { orderMessage: { orderId: 's' } },
  ] as Value[])
    tests.push(
      api.contractTest(
        `wa.broadcast.secret/unsupported-${JSON.stringify(proto)}@1`,
        async ({ subject, assert }) => {
          assert.equal(await subject.invoke('wa.broadcast.secret@1', { proto, secret }), {
            result: { proto, injected: false },
            inputUnchanged: true,
          });
        },
      ),
    );
  tests.push(
    api.contractTest(
      'wa.broadcast.secret/priority-and-replacement@1',
      async ({ subject, assert }) => {
        for (let i = 0; i < fields.length - 1; i++) {
          const first = fields[i]!,
            second = fields[i + 1]!;
          const proto: Record<string, Value> = { [first]: { marker: 1 }, [second]: { marker: 2 } };
          assert.equal(await subject.invoke('wa.broadcast.secret@1', { proto, secret }), {
            result: {
              proto: {
                ...proto,
                [first]: { marker: 1, contextInfo: { ephemeralSharedSecret: secret } },
              },
              injected: true,
            },
            inputUnchanged: true,
          });
        }
        const proto = {
          productMessage: {
            contextInfo: { ephemeralSharedSecret: b(api, [99]), mentionedJid: ['s'] },
          },
        };
        assert.equal(await subject.invoke('wa.broadcast.secret@1', { proto, secret }), {
          result: {
            proto: {
              productMessage: {
                contextInfo: { ephemeralSharedSecret: secret, mentionedJid: ['s'] },
              },
            },
            injected: true,
          },
          inputUnchanged: true,
        });
      },
    ),
  );
  return { id: 'wa.expansion.broadcast-v1', version: 1, tests };
}
export function baileysBusinessSuite(api: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const text = (s: string) => b(api, Array.from(new TextEncoder().encode(s)));
  const leaf = (tag: string, value: string): Value => ({ tag, attrs: {}, content: text(value) });
  for (const price of [0, 1, 1000, 2147483647, 9007199254740991])
    for (const hidden of [false, true])
      tests.push(
        api.contractTest(
          `library.baileys.business/product-${price}-${hidden}@1`,
          async ({ subject, assert }) => {
            const product = {
              name: 'Synthetic 🙂',
              description: '',
              images: [],
              price,
              currency: 'USD',
              isHidden: hidden,
            };
            assert.equal(
              await subject.invoke('library.baileys.product-node@1', { productId: 'p', product }),
              {
                tag: 'product',
                attrs: { is_hidden: String(hidden) },
                content: [
                  leaf('id', 'p'),
                  leaf('name', 'Synthetic 🙂'),
                  leaf('description', ''),
                  leaf('price', String(price)),
                  leaf('currency', 'USD'),
                ],
              },
            );
          },
        ),
      );
  tests.push(
    api.contractTest(
      'library.baileys.business/product-missing-versus-empty-and-origin@1',
      async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('library.baileys.product-node@1', { product: { images: [] } }),
          { tag: 'product', attrs: {}, content: [] },
        );
        assert.equal(
          await subject.invoke('library.baileys.product-node@1', {
            productId: '',
            product: { images: [], retailerId: '', originCountryCode: missing },
          }),
          {
            tag: 'product',
            attrs: { compliance_category: 'COUNTRY_ORIGIN_EXEMPT' },
            content: [leaf('id', ''), leaf('retailer_id', '')],
          },
        );
        assert.equal(
          await subject.invoke('library.baileys.product-node@1', {
            product: { images: [], originCountryCode: 'LB' },
          }),
          {
            tag: 'product',
            attrs: {},
            content: [
              { tag: 'compliance_info', attrs: {}, content: [leaf('country_code_origin', 'LB')] },
            ],
          },
        );
      },
    ),
  );
  for (const size of [0, 1, 2, 8, 32])
    tests.push(
      api.contractTest(`library.baileys.business/order-${size}@1`, async ({ subject, assert }) => {
        const products = Array.from({ length: size }, (_, index) => ({
          id: `p${index}`,
          name: `Item ${index}`,
          imageUrl: `https://example.invalid/${index}`,
          price: index * 1000,
          currency: 'USD',
          quantity: index + 1,
        }));
        const node: Value = {
          tag: 'iq',
          attrs: {},
          content: [
            {
              tag: 'order',
              attrs: {},
              content: [
                ...products.map((p) => ({
                  tag: 'product',
                  attrs: {},
                  content: [
                    leaf('id', p.id),
                    leaf('name', p.name),
                    { tag: 'image', attrs: {}, content: [leaf('url', p.imageUrl)] },
                    leaf('price', String(p.price)),
                    leaf('currency', p.currency),
                    leaf('quantity', String(p.quantity)),
                  ],
                })),
                {
                  tag: 'price',
                  attrs: {},
                  content: [leaf('total', '1234'), leaf('currency', 'USD')],
                },
              ],
            },
          ],
        };
        assert.equal(await subject.invoke('library.baileys.order-node@1', { node }), {
          products,
          price: { total: 1234, currency: 'USD' },
        });
      }),
    );
  tests.push(
    api.contractTest(
      'library.baileys.business/product-image-uploaded-urls@1',
      async ({ subject, assert }) => {
        const images = ['https://example.invalid/1', 'https://example.invalid/2'];
        assert.equal(
          await subject.invoke('library.baileys.product-node@1', {
            product: { images: images.map((url) => ({ url })) },
          }),
          {
            tag: 'product',
            attrs: {},
            content: [
              {
                tag: 'media',
                attrs: {},
                content: images.map((url) => ({
                  tag: 'image',
                  attrs: {},
                  content: [leaf('url', url)],
                })),
              },
            ],
          },
        );
      },
    ),
  );
  return { id: 'library.baileys.expansion.business-v1', version: 1, tests };
}
export function statusMentionSuite(api: API, enabled: boolean) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const ids = [
    ['abc', 'abc'],
    ['abc__part__1', 'abc'],
    ['abc__part__1__part__2', 'abc'],
    ['__part__1', '__part__1'],
    ['', ''],
    ['🙂__part__0', '🙂'],
  ] as const;
  for (const [id, normalized] of ids)
    tests.push(
      api.contractTest(
        `wa.status.mention/${enabled ? 'enabled' : 'disabled'}-${JSON.stringify(id)}@1`,
        async ({ subject, assert }) => {
          const baseMessage = { marker: 7 };
          const input = {
            baseMessage,
            messageProtobuf: {
              statusMentionMessage: { message: { protocolMessage: { key: { id } } } },
            },
            msgContext: {},
          };
          const expected: Value = enabled
            ? {
                msgData: {
                  marker: 7,
                  type: 'protocol',
                  subtype: 'status_mention_message',
                  kind: 'protocol',
                },
                contextInfo: {
                  stanzaId: normalized,
                  mentionedJid: [],
                  groupMentions: [],
                  statusAttributions: [],
                  experienceIds: [],
                  sourceExperienceIds: [],
                },
              }
            : {
                msgData: {
                  marker: 7,
                  type: 'unknown',
                  kind: 'unknown',
                  futureproofType: 'protocol',
                  futureproofSubtype: 'status_mention_message',
                },
                contextInfo: null,
              };
          assert.equal(await subject.invoke('wa.status.mention-parse@1', input), expected);
        },
      ),
    );
  tests.push(
    api.contractTest(
      `wa.status.mention/${enabled ? 'enabled' : 'disabled'}-absent-and-recovery@1`,
      async ({ subject, assert }) => {
        for (const messageProtobuf of [
          {},
          { statusMentionMessage: null },
          { statusMentionMessage: {} },
          { statusMentionMessage: { message: null } },
        ] as Value[])
          assert.equal(
            await subject.invoke('wa.status.mention-parse@1', {
              baseMessage: {},
              messageProtobuf,
              msgContext: {},
            }),
            missing,
          );
        // Native parser is reused after absent envelopes; no provider substitution occurs.
        assert.equal(await subject.invoke('wa.status.normalize-id@1', { id: 'r__part__3' }), 'r');
      },
    ),
  );
  return {
    id: `wa.expansion.status-mention-${enabled ? 'enabled' : 'disabled'}-v1`,
    version: 1,
    tests,
  };
}
export const statusMentionEnabledSuite = (api: API) => statusMentionSuite(api, true);
export const statusMentionDisabledSuite = (api: API) => statusMentionSuite(api, false);
export const suiteFactories = [
  channelsSuite,
  catalogSuite,
  orderSuite,
  broadcastSuite,
  baileysBusinessSuite,
  statusMentionEnabledSuite,
  statusMentionDisabledSuite,
];
