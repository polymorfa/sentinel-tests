// Versioned authored assertions. Adapters receive operation/input only.
export type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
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
const absent: Value = { $type: 'absent' };
const clone = <T>(value: T): T => structuredClone(value);
const uvarint = (number: number): number[] => {
  let n = BigInt(number);
  const result: number[] = [];
  do {
    const next = Number(n % 128n);
    n /= 128n;
    result.push(next + (n ? 128 : 0));
  } while (n);
  return result;
};
export const historyScope = {
  version: 1,
  sourceRevision: '1054085650',
  libraryCommit: '81345beb67ca3fb0eb79a2c20cd4ac24da517929',
  operations: {
    config: ['wa.history.config.encode@1', 'wa.history.config.decode@1'],
    original: [
      'wa.history.primary-more@1',
      'wa.history.notification.parse@1',
      'wa.history.notification.generate@1',
      'wa.history.omitted-config@1',
    ],
    library: [
      'library.baileys.history.process@1',
      'library.baileys.history.extract@1',
      'library.baileys.history.replay@1',
    ],
  },
  gaps: [
    'Original factories require separately admitted provider/bootstrap/variant/runtime closure; no source or library has executed merely because these assertions exist.',
    'Queue persistence, chunk ordering/deduplication, progress, restart/reconnect and worker application require actual storage and readiness; library conversion does not establish them.',
    'Config field products below are input domains, not server gate assignments. Remaining raw gate domains are unknown.',
    'Network download, media authentication, account/server acceptance, general recursion and arbitrary schedules remain unqualified.',
  ],
} as const;
export function historyConfigSuite({ contractTest, bytes }: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const b = (input: number[]) => bytes(Uint8Array.from(input));
  const vector = (id: string, fields: Record<string, Value>, wire: number[]) => {
    tests.push(
      contractTest(`wa.history.config.encode/${id}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke('wa.history.config.encode@1', { fields }), b(wire));
      }),
    );
    tests.push(
      contractTest(`wa.history.config.decode/${id}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke('wa.history.config.decode@1', { wire: b(wire) }), fields);
      }),
    );
  };
  vector('absent', {}, []);
  // Independent protobuf tag/value arithmetic. All native uint32 boundaries, not target outputs.
  for (const [key, tag] of [
    ['fullSyncDaysLimit', 1],
    ['fullSyncSizeMbLimit', 2],
    ['storageQuotaMb', 3],
    ['recentSyncDaysLimit', 5],
    ['thumbnailSyncDaysLimit', 19],
    ['initialSyncMaxMessagesPerChat', 20],
  ] as const) {
    const values = [
      0, 1, 127, 128, 255, 256, 16383, 16384, 65535, 65536, 2147483647, 2147483648, 4294967295,
    ];
    for (const kind of ['encode', 'decode'] as const)
      tests.push(
        contractTest(
          `wa.history.config.${kind}/${key}-boundaries@1`,
          async ({ subject, assert }) => {
            for (const value of values) {
              const fields = { [key]: value },
                wire = b([...uvarint(tag * 8), ...uvarint(value)]);
              assert.equal(
                await subject.invoke(
                  `wa.history.config.${kind}@1`,
                  kind === 'encode' ? { fields } : { wire },
                ),
                kind === 'encode' ? wire : fields,
              );
            }
          },
        ),
      );
  }
  // Four capability fields have 3^4 explicitly enumerated presence assignments.
  // 81 probes per direction fit by sharding each first-field value into its own test (27 calls).
  const bools = [
    ['inlineInitialPayloadInE2EeMsg', 4],
    ['onDemandReady', 16],
    ['completeOnDemandReady', 18],
    ['supportInlineContacts', 24],
  ] as const;
  for (let first = 0; first < 3; first++)
    for (const kind of ['encode', 'decode'] as const)
      tests.push(
        contractTest(
          `wa.history.config.${kind}/capability-presence-shard-${first}@1`,
          async ({ subject, assert }) => {
            for (let rest = 0; rest < 27; rest++) {
              const assignments = [first, rest % 3, Math.floor(rest / 3) % 3, Math.floor(rest / 9)],
                fields: Record<string, Value> = {},
                wire: number[] = [];
              bools.forEach(([key, tag], index) => {
                const state = assignments[index]!;
                if (state) {
                  fields[key] = state === 2;
                  wire.push(...uvarint(tag * 8), state - 1);
                }
              });
              const encoded = b(wire);
              assert.equal(
                await subject.invoke(
                  `wa.history.config.${kind}@1`,
                  kind === 'encode' ? { fields } : { wire: encoded },
                ),
                kind === 'encode' ? encoded : fields,
              );
            }
          },
        ),
      );
  for (const values of [[], [''], ['alpha'], ['λ', '😀'], ['a', 'a', 'b'], ['b', 'a']]) {
    const wire = values.flatMap((value) => {
      const utf8 = Array.from(new TextEncoder().encode(value));
      return [...uvarint(23 * 8 + 2), ...uvarint(utf8.length), ...utf8];
    });
    // Absent repeated field projects to [] in the dedicated adapter profile.
    const key = `channels-${tests.length}`;
    tests.push(
      contractTest(`wa.history.config.encode/${key}@1`, async ({ subject, assert }) =>
        assert.equal(
          await subject.invoke('wa.history.config.encode@1', {
            fields: { supportedBotChannelFbids: values },
          }),
          b(wire),
        ),
      ),
    );
    tests.push(
      contractTest(`wa.history.config.decode/${key}@1`, async ({ subject, assert }) =>
        assert.equal(
          await subject.invoke('wa.history.config.decode@1', { wire: b(wire) }),
          values.length ? { supportedBotChannelFbids: values } : {},
        ),
      ),
    );
  }
  for (const wire of [
    [8, 1, 8, 2],
    [8, 2, 8, 0],
  ])
    tests.push(
      contractTest(
        `wa.history.config.decode/last-scalar-${wire[3]}@1`,
        async ({ subject, assert }) =>
          assert.equal(await subject.invoke('wa.history.config.decode@1', { wire: b(wire) }), {
            fullSyncDaysLimit: wire[3]!,
          }),
      ),
    );
  return { id: 'wa.history.config-v1', version: 1, tests };
}
export function historyOriginalSuite({ contractTest, bytes }: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  for (const [state, expected] of [
    [0, true],
    [1, false],
    [2, false],
    [3, true],
    [4, true],
    [5, true],
  ] as const)
    tests.push(
      contractTest(`wa.history.primary-more/state-${state}@1`, async ({ subject, assert }) =>
        assert.equal(await subject.invoke('wa.history.primary-more@1', { state }), {
          value: expected,
        }),
      ),
    );
  const base = { id: 'synthetic-history', author: 'synthetic', retained: 0 };
  const notification = {
    directPath: '/synthetic',
    fileEncSha256: bytes(Uint8Array.of(0, 255)),
    fileSha256: bytes(Uint8Array.of(128)),
    mediaKey: bytes(Uint8Array.of(1, 2)),
    syncType: 0,
    chunkOrder: 0,
  };
  // Exhaust all 3 contexts x 4 protocol types x 3 payload-presence choices.
  for (const context of ['relay', 'history', 'other'])
    for (const type of [5, 0, 1, null])
      tests.push(
        contractTest(
          `wa.history.notification/context-${context}-type-${type}@1`,
          async ({ subject, assert }) => {
            for (const presence of ['missing', 'null', 'present']) {
              const protocolMessage: Record<string, Value> = { type };
              if (presence !== 'missing')
                protocolMessage.historySyncNotification = presence === 'null' ? null : notification;
              const output = await subject.invoke('wa.history.notification.parse@1', {
                baseMessage: base,
                messageProtobuf: { protocolMessage },
                msgContext: context,
              });
              assert.equal(
                output,
                context === 'relay' && type === 5 && presence === 'present'
                  ? {
                      matched: true,
                      baseRetained: true,
                      subtype: 'history_sync_notification',
                      progress: 0,
                      notificationRetained: true,
                      downloadOptions: {
                        directPath: '/synthetic',
                        encFilehash: 'AP8=',
                        filehash: 'gA==',
                        mediaKey: 'AQI=',
                        type: 'md-msg-hist',
                        downloadOrigin: 11,
                      },
                    }
                  : { matched: false },
              );
            }
          },
        ),
      );
  for (const progress of [0, 1, 50, 99, 100, 101, -1])
    tests.push(
      contractTest(
        `wa.history.notification/progress-${progress}@1`,
        async ({ subject, assert }) => {
          const output = (await subject.invoke('wa.history.notification.parse@1', {
            baseMessage: base,
            messageProtobuf: {
              protocolMessage: { type: 5, historySyncNotification: { ...notification, progress } },
            },
            msgContext: 'relay',
          })) as Record<string, Value>;
          assert.equal(output.progress, progress);
        },
      ),
    );
  tests.push(
    contractTest(
      'wa.history.notification/generate-explicitly-unsupported@1',
      async ({ subject, assert }) =>
        assert.equal(await subject.invoke('wa.history.notification.generate@1', { message: {} }), {
          rejected: true,
          name: 'Error',
          message: 'generateProtocolHistorySyncNotificationMessageProto: Not supported',
        }),
    ),
  );
  return { id: 'wa.history.original-boundaries-v1', version: 1, tests };
}
const message = (
  id: string,
  fromMe: boolean,
  timestamp: number,
  patch: Record<string, Value> = {},
): Value => ({
  key: { id, fromMe, remoteJid: '1@s.whatsapp.net' },
  messageTimestamp: timestamp,
  ...patch,
});
const contact = (
  id: string,
  name: Value = absent,
  username: Value = absent,
  lid: Value = absent,
  phoneNumber: Value = absent,
): Value => ({ id, name, username, lid, phoneNumber });
const result = (syncType: Value, patch: Record<string, Value> = {}): Value => ({
  chats: [],
  contacts: [],
  messages: [],
  lidPnMappings: [],
  pastParticipants: absent,
  syncType,
  progress: absent,
  ...patch,
});
export function historyLibrarySuite({ contractTest }: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const add = (id: string, item: Value, expected: Value) =>
    tests.push(
      contractTest(`library.baileys.history/${id}@1`, async ({ subject, assert }) =>
        assert.equal(await subject.invoke('library.baileys.history.process@1', { item }), expected),
      ),
    );
  for (const syncType of [0, 1, 2, 3, 4, 5, 6])
    add(`empty-type-${syncType}`, { syncType, conversations: [], pushnames: [] }, result(syncType));
  for (const syncType of [0, 2, 3, 6]) {
    const first = message('first', false, 200),
      second = message('second', false, 100),
      outgoing = message('outgoing', true, 300);
    add(
      `conversion-type-${syncType}`,
      {
        syncType,
        conversations: [
          {
            id: '1@s.whatsapp.net',
            messages: [{ message: first }, { message: second }, { message: outgoing }],
          },
        ],
      },
      result(syncType, {
        contacts: [contact('1@s.whatsapp.net')],
        chats: [
          { id: '1@s.whatsapp.net', messages: [{ message: first }], lastMessageRecvTimestamp: 200 },
        ],
        messages: [first, second, outgoing],
      }),
    );
  }
  const names: { patch: Record<string, Value>; name: Value; username?: Value }[] = [
    { patch: { displayName: 'D', name: 'N', username: 'U' }, name: 'D', username: 'U' },
    { patch: { displayName: '', name: 'N', username: 'U' }, name: 'N', username: 'U' },
    { patch: { name: '', username: 'U' }, name: 'U', username: 'U' },
    { patch: { displayName: '', name: '', username: '' }, name: absent },
    { patch: { displayName: null, name: null, username: null }, name: absent },
  ];
  names.forEach(({ patch, name, username }, index) =>
    add(
      `name-precedence-${index}`,
      { syncType: 0, conversations: [{ id: '1@s.whatsapp.net', ...patch }] },
      result(0, {
        chats: [{ id: '1@s.whatsapp.net', ...patch }],
        contacts: [contact('1@s.whatsapp.net', name, username)],
      }),
    ),
  );
  for (const [id, patch, mapping] of [
    ['10@lid', { pnJid: '20@s.whatsapp.net' }, { lid: '10@lid', pn: '20@s.whatsapp.net' }],
    ['20@s.whatsapp.net', { lidJid: '10@lid' }, { lid: '10@lid', pn: '20@s.whatsapp.net' }],
    ['1@g.us', { pnJid: '20@s.whatsapp.net', lidJid: '10@lid' }, null],
  ] as [string, Record<string, Value>, Value][])
    add(
      `mapping-${id}`,
      { syncType: 3, conversations: [{ id, ...patch }] },
      result(3, {
        chats: [{ id, ...patch }],
        contacts: [contact(id, absent, absent, patch.lidJid ?? absent, patch.pnJid ?? absent)],
        lidPnMappings: mapping ? [mapping] : [],
      }),
    );
  for (const fromMe of [false, true])
    for (const userJid of ['20@s.whatsapp.net', '30@lid', '40@g.us']) {
      const m = message('receipt', fromMe, 42, { userReceipt: [{ userJid }] });
      add(
        `receipt-${fromMe}-${userJid}`,
        { syncType: 6, conversations: [{ id: '10@lid', messages: [{ message: m }] }] },
        result(6, {
          chats: [
            {
              id: '10@lid',
              messages: [{ message: m }],
              ...(!fromMe ? { lastMessageRecvTimestamp: 42 } : {}),
            },
          ],
          contacts: [contact('10@lid')],
          messages: [m],
          lidPnMappings:
            fromMe && userJid.endsWith('@s.whatsapp.net') ? [{ lid: '10@lid', pn: userJid }] : [],
        }),
      );
    }
  for (const initial of [0, 10, null]) {
    const m = message('incoming', false, 42);
    add(
      `timestamp-existing-${initial}`,
      {
        syncType: 0,
        conversations: [
          { id: '1@s.whatsapp.net', lastMessageRecvTimestamp: initial, messages: [{ message: m }] },
        ],
      },
      result(0, {
        contacts: [contact('1@s.whatsapp.net')],
        messages: [m],
        chats: [
          {
            id: '1@s.whatsapp.net',
            lastMessageRecvTimestamp: initial || 42,
            messages: [{ message: m }],
          },
        ],
      }),
    );
  }
  for (const type of [128, 129])
    for (const participant of [false, true]) {
      const m = message('business', true, 1, {
        key: {
          id: 'business',
          fromMe: true,
          remoteJid: '1@s.whatsapp.net',
          ...(participant ? { participant: '2@s.whatsapp.net' } : {}),
        },
        messageStubType: type,
        messageStubParameters: ['Verified'],
      });
      add(
        `business-${type}-participant-${participant}`,
        { syncType: 0, conversations: [{ id: '1@s.whatsapp.net', messages: [{ message: m }] }] },
        result(0, {
          chats: [{ id: '1@s.whatsapp.net', messages: [{ message: m }] }],
          messages: [m],
          contacts: [
            contact('1@s.whatsapp.net'),
            { id: participant ? '2@s.whatsapp.net' : '1@s.whatsapp.net', verifiedName: 'Verified' },
          ],
        }),
      );
    }
  add(
    'pushnames-order-duplicates-empty',
    {
      syncType: 4,
      pushnames: [
        { id: 'a', pushname: '' },
        { id: 'a', pushname: 'A' },
        { id: 'b', pushname: 'B' },
      ],
    },
    result(4, {
      contacts: [
        { id: 'a', notify: '' },
        { id: 'a', notify: 'A' },
        { id: 'b', notify: 'B' },
      ],
    }),
  );
  add(
    'explicit-mapping-filter-and-no-dedup',
    {
      syncType: 5,
      phoneNumberToLidMappings: [
        { lidJid: 'a', pnJid: 'b' },
        { lidJid: 'a', pnJid: 'b' },
        { lidJid: '', pnJid: 'b' },
        { lidJid: 'c' },
      ],
    },
    result(5, {
      lidPnMappings: [
        { lid: 'a', pn: 'b' },
        { lid: 'a', pn: 'b' },
      ],
    }),
  );
  for (const progress of [null, 0, 1, 99, 100, 101])
    add(
      `progress-${progress}`,
      { syncType: 5, progress, pastParticipants: [] },
      result(5, { progress, pastParticipants: [] }),
    );
  // Every permutation of three timestamped messages, preserving duplicates rather than sorting.
  const permutations = [
    [0, 1, 2],
    [0, 2, 1],
    [1, 0, 2],
    [1, 2, 0],
    [2, 0, 1],
    [2, 1, 0],
  ];
  tests.push(
    contractTest(
      'library.baileys.history/all-three-message-orders@1',
      async ({ subject, assert }) => {
        for (const order of permutations) {
          const messages = order.map((n) => message(String(n), false, (n + 1) * 10));
          assert.equal(
            await subject.invoke('library.baileys.history.process@1', {
              item: {
                syncType: 0,
                conversations: [
                  { id: '1@s.whatsapp.net', messages: messages.map((m) => ({ message: m })) },
                ],
              },
            }),
            result(0, {
              contacts: [contact('1@s.whatsapp.net')],
              messages,
              chats: [
                {
                  id: '1@s.whatsapp.net',
                  messages: [{ message: messages[0]! }],
                  lastMessageRecvTimestamp: (order[0]! + 1) * 10,
                },
              ],
            }),
          );
        }
      },
    ),
  );
  tests.push(
    contractTest(
      'library.baileys.history/replay-same-mutated-vs-fresh-input@1',
      async ({ subject, assert }) => {
        const a = message('a', false, 20),
          b = message('b', false, 10);
        const item: Value = {
          syncType: 0,
          conversations: [{ id: '1@s.whatsapp.net', messages: [{ message: a }, { message: b }] }],
        };
        assert.equal(
          await subject.invoke('library.baileys.history.replay@1', { item: clone(item) }),
          {
            messageCounts: [2, 1, 2],
            firstIds: ['a', 'a', 'a'],
            sameChatObject: true,
            sameMessageObject: true,
          },
        );
      },
    ),
  );
  for (const wrapped of ['direct', 'ephemeral', 'viewOnce', 'missing'])
    tests.push(
      contractTest(`library.baileys.history/extract-${wrapped}@1`, async ({ subject, assert }) => {
        const notification: Value = { chunkOrder: 0, progress: 0 },
          inner: Value = { protocolMessage: { historySyncNotification: notification } };
        const message: Value =
          wrapped === 'direct'
            ? inner
            : wrapped === 'ephemeral'
              ? { ephemeralMessage: { message: inner } }
              : wrapped === 'viewOnce'
                ? { viewOnceMessage: { message: inner } }
                : {};
        assert.equal(
          await subject.invoke('library.baileys.history.extract@1', { message }),
          wrapped === 'missing' ? absent : notification,
        );
      }),
    );
  // Seeded traces retain repeated IDs, non-monotonic times and both directions.
  // Lengths straddle empty/singleton, small and byte-count boundaries; these are probes,
  // not claims about arbitrary collections or transport chunks.
  for (const length of [0, 1, 2, 3, 31, 32, 255, 256])
    tests.push(
      contractTest(
        `library.baileys.history/generated-length-${length}-seed-4853594e@1`,
        async ({ subject, assert }) => {
          let seed = 0x4853594e;
          const messages: Value[] = [],
            incoming: number[] = [];
          for (let i = 0; i < length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            const fromMe = !!(seed & 0x100),
              timestamp = (seed % 1000000) + 1;
            messages.push(message(String(i % 3), fromMe, timestamp));
            if (!fromMe) incoming.push(timestamp);
          }
          const chat: Record<string, Value> = { id: '1@s.whatsapp.net' };
          if (messages.length) chat.messages = [{ message: messages[0]! }];
          if (incoming.length) chat.lastMessageRecvTimestamp = incoming[0]!;
          assert.equal(
            await subject.invoke('library.baileys.history.process@1', {
              item: {
                syncType: 3,
                conversations: [
                  { id: '1@s.whatsapp.net', messages: messages.map((m) => ({ message: m })) },
                ],
              },
            }),
            result(3, { chats: [chat], contacts: [contact('1@s.whatsapp.net')], messages }),
          );
        },
      ),
    );
  return { id: 'library.baileys.history-application-v1', version: 1, tests };
}

/** Synthetic context assignments are fixed before native initialization, never observed backend assignments. */
export const historyDateContexts = [false, true].flatMap((windows) =>
  [false, true].flatMap((extended) =>
    [false, true].flatMap((companion) =>
      [0, 1, 90].map((days) => ({ windows, extended, companion, days })),
    ),
  ),
);
export function historyDateSuite(
  { contractTest }: API,
  context: (typeof historyDateContexts)[number],
) {
  const key = `${Number(context.windows)}${Number(context.extended)}${Number(context.companion)}-${context.days}`;
  const expected = !context.windows
    ? 90 * 86400
    : context.extended && context.companion
      ? context.days * 86400
      : 365 * 86400;
  return {
    id: `wa.history.date-${key}-v1`,
    version: 1,
    tests: [
      contractTest(`wa.history.date/context-${key}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke('wa.history.date-boundary@1', {}), expected);
        assert.equal(await subject.invoke('wa.history.date-boundary@1', {}), expected);
      }),
    ],
  };
}

export const historyOmissionContexts = [215, 216, -1].flatMap((schemaVersion) =>
  [false, true].map((force) => ({ schemaVersion, force })),
);
/** Source-characterization of advertised capability mutation under fixed synthetic provider contexts. */
export function historyOmissionSuite(
  { contractTest }: API,
  context: (typeof historyOmissionContexts)[number],
) {
  const key = `${context.schemaVersion}-${Number(context.force)}`;
  return {
    id: `wa.history.omission-${key}-v1`,
    version: 1,
    tests: [
      contractTest(`wa.history.omission/schema-force-${key}@1`, async ({ subject, assert }) => {
        for (const original of ['missing', false, true] as const) {
          const fields: Record<string, Value> = { onDemandReady: false };
          if (original !== 'missing') fields.supportOmittedConversationMetadata = original;
          const expected = { ...fields };
          if (context.schemaVersion === -1 || context.force || context.schemaVersion >= 216)
            expected.supportOmittedConversationMetadata = true;
          assert.equal(await subject.invoke('wa.history.omitted-config@1', { fields }), expected);
        }
      }),
    ],
  };
}
