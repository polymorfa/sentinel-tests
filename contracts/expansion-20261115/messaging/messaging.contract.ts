// Messaging expansion 2026-11-15: message add-on crypto, poll votes and envelope policy.
// Trusted runner-side assertion source. Adapters receive operation IDs and inputs only;
// every expected value below is computed here from published primitives (RFC 2104/5869,
// FIPS 180-4, NIST SP 800-38D) or a cited source-characterization model.
// Source anchors: whatsapp-1054085650 pretty-printed cellar modules, see the metadata.
import { createCipheriv, createHash, createHmac } from 'node:crypto';

export type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
}
interface ContractTestCase {
  id: string;
  run(ctx: Context): Promise<void>;
}
export interface API {
  contractTest(id: string, run: (ctx: Context) => Promise<void>): ContractTestCase;
  bytes(value: Uint8Array): Value;
}

// ---------------------------------------------------------------------------------------
// Independent primitive oracles. They are qualified against published vectors in the
// public unit test; no target output or WhatsApp code contributes an expected value.
export const absent: Value = { $type: 'absent' };
export const utf8 = (text: string) => new Uint8Array(Buffer.from(text, 'utf8'));
export const concat = (...parts: Uint8Array[]) => new Uint8Array(Buffer.concat(parts));
export const hex = (text: string) =>
  Uint8Array.from(text.match(/../g) ?? [], (pair) => parseInt(pair, 16));
export const toHex = (data: Uint8Array) => Buffer.from(data).toString('hex');
export const sha256 = (data: Uint8Array) =>
  new Uint8Array(createHash('sha256').update(data).digest());
export const hmacSha256 = (key: Uint8Array, data: Uint8Array) =>
  new Uint8Array(createHmac('sha256', key).update(data).digest());
/** RFC 5869 with a null salt (HashLen zero bytes) and L=32, i.e. one expand block. */
export const hkdf32 = (ikm: Uint8Array, info: Uint8Array) =>
  hmacSha256(hmacSha256(new Uint8Array(32), ikm), concat(info, Uint8Array.of(1)));
/** WABinary.Binary.build writes every argument separately as UTF-8, so a lone surrogate
 * at a field boundary becomes U+FFFD in each field instead of joining across fields. */
export const useCaseInfo = (fields: string[]) => concat(...fields.map(utf8));
export function useCaseSecret(input: {
  messageSecret: Uint8Array;
  stanzaId: string;
  parentSender: string;
  modificationSender: string;
  label: string;
}) {
  return hkdf32(
    input.messageSecret,
    useCaseInfo([input.stanzaId, input.parentSender, input.modificationSender, input.label]),
  );
}
/** NIST SP 800-38D AES-256-GCM with a 128-bit tag appended, as WebCrypto returns it. */
export function gcmSeal(
  key: Uint8Array,
  iv: Uint8Array,
  plaintext: Uint8Array,
  aad: string | undefined,
) {
  const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
  if (aad !== undefined) cipher.setAAD(utf8(aad));
  return concat(cipher.update(plaintext), cipher.final(), cipher.getAuthTag());
}
/** Source-cited add-on kinds: WAWebAddonEncryption E() selects the label and _() the AAD. */
export const addonKinds = [
  { kind: 'reaction', member: 'ENC_REACTION', label: 'Enc Reaction', aad: false },
  { kind: 'poll-vote', member: 'POLL_VOTE', label: 'Poll Vote', aad: true },
  { kind: 'comment', member: 'ENC_COMMENT', label: 'Enc Comment', aad: false },
  { kind: 'event-response', member: 'EVENT_RESPONSE', label: 'Event Response', aad: true },
  { kind: 'event-edit', member: 'EVENT_EDIT_ENCRYPTED', label: 'Event Edit', aad: false },
  { kind: 'poll-edit', member: 'POLL_EDIT_ENCRYPTED', label: 'Poll Edit', aad: false },
  { kind: 'poll-add-option', member: 'POLL_ADD_OPTION', label: 'Poll Add Option', aad: false },
  { kind: 'message-edit', member: 'MESSAGE_EDIT', label: 'Message Edit', aad: false },
] as const;
/** WAUseCaseSecret UseCaseSecretModificationType members in definition order. */
export const useCaseMembers = [
  ['POLL_VOTE', 'Poll Vote'],
  ['ENC_REACTION', 'Enc Reaction'],
  ['ENC_COMMENT', 'Enc Comment'],
  ['REPORT_TOKEN', 'Report Token'],
  ['EVENT_RESPONSE', 'Event Response'],
  ['EVENT_EDIT_ENCRYPTED', 'Event Edit'],
  ['POLL_EDIT_ENCRYPTED', 'Poll Edit'],
  ['POLL_ADD_OPTION', 'Poll Add Option'],
  ['MESSAGE_EDIT', 'Message Edit'],
] as const;
export const addonAad = (aad: boolean, stanzaId: string, addonSender: string) =>
  aad ? `${stanzaId}\u0000${addonSender}` : undefined;

/** Deterministic xorshift32 stream; seeds are retained in metadata. */
export function stream(seed: number) {
  let x = seed >>> 0 || 1;
  const next = () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x;
  };
  return {
    next,
    int: (bound: number) => next() % bound,
    bytes: (length: number) => Uint8Array.from({ length }, () => next() & 255),
    pick: <T>(items: readonly T[]) => items[next() % items.length]!,
  };
}
// Synthetic identities: +999 is not an assigned E.164 country code. No account data.
export const pn = (n: number) => `99900${String(1000000 + n)}@s.whatsapp.net`;
export const lid = (n: number) => `${String(100000000000000 + n)}@lid`;
export const msgId = (r: ReturnType<typeof stream>) => '3EB0' + toHex(r.bytes(9)).toUpperCase();

// Minimal proto2 wire model for the two decrypted add-on payloads (field tags from
// WAWebProtobufsE2E.pb Message$PollVoteMessage and Message$EventResponseMessage).
export const varint = (value: bigint) => {
  let n = BigInt.asUintN(64, value);
  const out: number[] = [];
  do {
    const digit = Number(n & 127n);
    n >>= 7n;
    out.push(digit | (n ? 128 : 0));
  } while (n);
  return Uint8Array.from(out);
};
export const pollVoteWire = (hashes: Uint8Array[]) =>
  concat(...hashes.map((h) => concat(Uint8Array.of(0x0a), varint(BigInt(h.length)), h)));
export const eventResponseWire = (fields: {
  response?: number;
  timestampMs?: bigint;
  extraGuestCount?: number;
}) =>
  concat(
    ...(fields.response === undefined
      ? []
      : [Uint8Array.of(0x08), varint(BigInt(fields.response))]),
    ...(fields.timestampMs === undefined ? [] : [Uint8Array.of(0x10), varint(fields.timestampMs)]),
    ...(fields.extraGuestCount === undefined
      ? []
      : [Uint8Array.of(0x18), varint(BigInt(fields.extraGuestCount))]),
  );

const readPortableBytes = (value: unknown): Uint8Array | null => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (v.$type !== 'bytes' || typeof v.base64 !== 'string' || Object.keys(v).length !== 2)
    return null;
  return new Uint8Array(Buffer.from(v.base64, 'base64'));
};
const resultsOf = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && key in value
    ? (value as Record<string, Value>)[key]!
    : value;

// ---------------------------------------------------------------------------------------
export const messagingProvenance = {
  sourceRevision: 'whatsapp-1054085650',
  sourceForm: 'cellar pretty-printed modules; raw served bytes are pinned separately',
  anchors: {
    useCaseSecret: 'WAUseCaseSecret: enum lines 7-17, createUseCaseSecret lines 18-21',
    hkdf: 'WACryptoHkdf expand lines 9-24, extractAndExpand lines 25-29; WACryptoHmac extractSha256 null salt = 32 zero bytes',
    gcm: 'WACryptoAesGcm gcmEncrypt/gcmDecrypt lines 7-45; string AAD via WABinary.writeString',
    addonRules:
      'WAWebAddonEncryption _() AAD lines 18-26, C()/b() encrypt lines 58-88, v()/S() decrypt lines 89-106, R()/L() LID/PN/original fallback lines 107-168, E() labels lines 169-212',
    pollHash:
      'WAWebPollOptionHashUtils getHashBufferForString lines 10-12 (TextEncoder UTF-8, no normalization)',
    pollMap: 'WAWebPollsCreateOptionLocalIdMap lines 9-51; WAWebPollsProtobufConversion lines 7-37',
    voteReplacement:
      'WAWebDBPollsUpsertVotes lines 10-27: stored vote kept only when stored.senderTimestampMs > incoming',
    unpad: 'WACryptoPkcs7 unpadPkcs7 lines 17-22; caller WAWebHandleMsgProcess line 83',
    pad: 'WACryptoPkcs7 writeRandomPadMax16 lines 10-13 (caller WAAsMessageTransport line 42); the E2E send path WAWebSendMsgCommonApi line 33 uses the same body in WAWebSignalCommonUtils lines 10-16, whose closure is not admitted',
    ephemeral: 'WAWebEphemeralIsDurationAllowed lines 2-10',
    stanzaPlatform: 'WAGetPlatformFromStanzaId lines 4-16',
    receiptAck:
      'WAWebHandleMsgReceiptParser lines 8-30 (static reading, executor blocked on cr:8712); WAParsableXmlNode attrEnumOrNullIfUnknown lines 67-69; WAHasProperty',
    constants: 'WAWebAck lines 2-31; WAMapMixinNameToReceiptType lines 3-12',
  },
  publishedPrimitives: [
    'https://www.rfc-editor.org/rfc/rfc2104',
    'https://www.rfc-editor.org/rfc/rfc5869',
    'https://csrc.nist.gov/pubs/fips/180-4/upd1/final',
    'https://csrc.nist.gov/pubs/sp/800/38/d/final',
    'https://protobuf.dev/programming-guides/encoding/',
    'https://tc39.es/ecma262/#sec-stringtobigint',
  ],
} as const;

export const addonCryptoScope = {
  id: 'wa.message.addon-crypto-v1',
  version: 1,
  operations: [
    'wa.message.use-case-labels@1',
    'wa.message.use-case-secret@1',
    'wa.message.addon-seal@1',
    'wa.message.addon-open@1',
    'wa.message.poll-vote.open@1',
    'wa.message.event-response.open@1',
  ],
  seeds: { secret: 0x6d5ec7e1, seal: 0x5ea1ed01, open: 0x09e70a11, pollOpen: 0x9011e0e5 },
  properties: [
    'The nine use-case labels match the pinned WAUseCaseSecret enum members in order.',
    'Use-case secrets equal HKDF-SHA256(messageSecret, null salt, UTF-8 per field of stanzaId|parent|modifier|label, 32).',
    'The info encoding is unframed: moving characters across a field boundary keeps the key; sender order and label bytes change it.',
    'Seal/open equal AES-256-GCM with a 128-bit tag; poll votes and event responses bind AAD stanzaId NUL addonSender, other kinds have none.',
    'Every tag/ciphertext bit flip, proper prefix, extension, wrong label, wrong ID, swapped sender, IV change and secret bit flip is rejected.',
    'A valid open succeeds after rejected inputs in the same session.',
    'Semantic poll-vote/event-response open returns decoded fields with absent, explicit zero and int64 values kept distinct.',
  ],
  gaps: [
    'Original WAWebAddonEncryption and decryptAddOn LID/PN fallback are not executed: 412-module closure with eight unadmitted data modules.',
    'Message secret generation, reporting tokens and gated sender-reporting versions are outside these operations.',
    'No server delivery, recipient rendering, account eligibility or cryptographic security proof.',
  ],
} as const;

export function messagingAddonCryptoSuite({ contractTest, bytes }: API) {
  const tests: ContractTestCase[] = [];
  const id = (name: string) => `wa.message.addon-crypto-v1/${name}@1`;
  type SecretCase = {
    messageSecret: Uint8Array;
    stanzaId: string;
    parentSender: string;
    modificationSender: string;
    label: string;
  };
  const secretInput = (c: SecretCase): Value => ({
    messageSecret: bytes(c.messageSecret),
    stanzaId: c.stanzaId,
    parentSender: c.parentSender,
    modificationSender: c.modificationSender,
    label: c.label,
  });
  const derived = (c: SecretCase): Value => ({
    status: 'derived',
    secret: bytes(useCaseSecret(c)),
  });
  const secretTest = (name: string, cases: SecretCase[], expected = cases.map(derived)) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.use-case-secret@1', {
          cases: cases.map(secretInput),
        });
        assert.equal(resultsOf(actual, 'results'), expected);
      }),
    );
  type SealCase = SecretCase & { iv: Uint8Array; aad: string | undefined; plaintext: Uint8Array };
  const sealInput = (c: SealCase): Value => ({
    ...(secretInput(c) as Record<string, Value>),
    iv: bytes(c.iv),
    aad: c.aad === undefined ? absent : c.aad,
    plaintext: bytes(c.plaintext),
  });
  const sealed = (c: SealCase) => gcmSeal(useCaseSecret(c), c.iv, c.plaintext, c.aad);
  const sealTest = (name: string, cases: SealCase[], expected?: Value[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.addon-seal@1', {
          cases: cases.map(sealInput),
        });
        assert.equal(
          resultsOf(actual, 'results'),
          expected ?? cases.map((c): Value => ({ status: 'sealed', ciphertext: bytes(sealed(c)) })),
        );
      }),
    );
  type OpenCase = SecretCase & { iv: Uint8Array; aad: string | undefined; ciphertext: Uint8Array };
  const openInput = (c: OpenCase): Value => ({
    ...(secretInput(c) as Record<string, Value>),
    iv: bytes(c.iv),
    aad: c.aad === undefined ? absent : c.aad,
    ciphertext: bytes(c.ciphertext),
  });
  const opened = (plaintext: Uint8Array): Value => ({
    status: 'opened',
    plaintext: bytes(plaintext),
  });
  const rejected: Value = { status: 'rejected' };
  const openTest = (name: string, cases: { input: OpenCase; expected: Value }[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.addon-open@1', {
          cases: cases.map((c) => openInput(c.input)),
        });
        assert.equal(
          resultsOf(actual, 'results'),
          cases.map((c) => c.expected),
        );
      }),
    );

  // Labels: exact source enum (detects added/renamed use cases in a future revision).
  tests.push(
    contractTest(id('labels/exact-members'), async ({ subject, assert }) => {
      const actual = await subject.invoke('wa.message.use-case-labels@1', {});
      assert.equal(
        resultsOf(actual, 'labels'),
        useCaseMembers.map(([name, value]) => ({ name, value })),
      );
    }),
  );

  // Use-case secret derivation.
  const fixedSecret = hex('000102030405060708090a0b0c0d0e0f101112131415161718191a1b1c1d1e1f');
  for (const [member, label] of useCaseMembers) {
    const r = stream(0x6d5ec7e1 ^ member.length);
    secretTest(`secret/label-known-answer/${member.toLowerCase().replaceAll('_', '-')}`, [
      {
        messageSecret: fixedSecret,
        stanzaId: '3EB0A1B2C3D4E5F60718',
        parentSender: pn(1),
        modificationSender: pn(2),
        label,
      },
      {
        messageSecret: r.bytes(32),
        stanzaId: msgId(r),
        parentSender: lid(r.int(1000)),
        modificationSender: lid(r.int(1000) + 1000),
        label,
      },
      {
        messageSecret: r.bytes(32),
        stanzaId: msgId(r),
        parentSender: pn(r.int(1000)),
        modificationSender: lid(r.int(1000)),
        label,
      },
    ]);
  }
  for (let shard = 0; shard < 8; shard++) {
    const r = stream(0x6d5ec7e1 + shard);
    secretTest(
      `secret/generated-shard-${shard}`,
      Array.from({ length: 32 }, () => ({
        messageSecret: r.bytes(32),
        stanzaId: r.int(4) === 0 ? String(r.next()) : msgId(r),
        parentSender: r.int(2) ? pn(r.int(100000)) : lid(r.int(100000)),
        modificationSender: r.int(2) ? pn(r.int(100000)) : lid(r.int(100000)),
        label: r.pick(useCaseMembers)[1],
      })),
    );
  }
  secretTest(
    'secret/ikm-length-boundaries',
    [0, 1, 16, 31, 32, 33, 64, 255].map((length) => ({
      messageSecret: stream(length + 7).bytes(length),
      stanzaId: '3EB0000000000000000001',
      parentSender: pn(3),
      modificationSender: pn(4),
      label: 'Poll Vote',
    })),
  );
  {
    const a = {
      messageSecret: fixedSecret,
      stanzaId: '3EB0AB',
      parentSender: 'C' + pn(5),
      modificationSender: pn(6),
      label: 'Poll Vote',
    };
    const b = { ...a, stanzaId: '3EB0ABC', parentSender: pn(5) };
    if (toHex(useCaseSecret(a)) !== toHex(useCaseSecret(b))) throw Error('oracle-framing-model');
    secretTest('secret/info-concatenation-is-unframed', [a, b]);
  }
  secretTest('secret/sender-order-sensitive', [
    {
      messageSecret: fixedSecret,
      stanzaId: '3EB0FF',
      parentSender: pn(7),
      modificationSender: pn(8),
      label: 'Enc Reaction',
    },
    {
      messageSecret: fixedSecret,
      stanzaId: '3EB0FF',
      parentSender: pn(8),
      modificationSender: pn(7),
      label: 'Enc Reaction',
    },
    {
      messageSecret: fixedSecret,
      stanzaId: '3EB0FF',
      parentSender: pn(7),
      modificationSender: pn(7),
      label: 'Enc Reaction',
    },
  ]);
  secretTest(
    'secret/utf8-multibyte-fields',
    [
      ['é', 'ß@s.whatsapp.net'],
      ['€uro', '中文@lid'],
      ['😀', '𐍈@lid'],
      ['\u0000', '\u007f\u0080'],
    ].map(([stanzaId, sender]) => ({
      messageSecret: fixedSecret,
      stanzaId: stanzaId!,
      parentSender: sender!,
      modificationSender: pn(9),
      label: 'Enc Comment',
    })),
  );
  secretTest('secret/split-surrogate-per-field', [
    {
      messageSecret: fixedSecret,
      stanzaId: '3EB0\uD83D',
      parentSender: '\uDE00' + pn(10),
      modificationSender: pn(11),
      label: 'Message Edit',
    },
    {
      messageSecret: fixedSecret,
      stanzaId: '3EB0😀',
      parentSender: pn(10),
      modificationSender: pn(11),
      label: 'Message Edit',
    },
  ]);
  secretTest('secret/empty-fields', [
    {
      messageSecret: fixedSecret,
      stanzaId: '',
      parentSender: '',
      modificationSender: '',
      label: '',
    },
    {
      messageSecret: new Uint8Array(0),
      stanzaId: '',
      parentSender: '',
      modificationSender: '',
      label: '',
    },
  ]);
  secretTest(
    'secret/label-is-exact-bytes',
    ['Poll Vote', 'poll vote', 'Poll Vote ', 'Poll  Vote', 'PollVote', 'POLL_VOTE'].map(
      (label) => ({
        messageSecret: fixedSecret,
        stanzaId: '3EB0123',
        parentSender: pn(12),
        modificationSender: pn(13),
        label,
      }),
    ),
  );
  secretTest(
    'secret/secret-bit-sensitivity-256',
    Array.from({ length: 256 }, (_, bit) => {
      const s = fixedSecret.slice();
      s[bit >> 3]! ^= 1 << (bit & 7);
      return {
        messageSecret: s,
        stanzaId: '3EB0BEEF',
        parentSender: lid(14),
        modificationSender: lid(15),
        label: 'Event Response',
      };
    }),
  );

  // Seal: each source-defined add-on kind with its AAD rule.
  const baseSeal = (kind: (typeof addonKinds)[number], plaintext: Uint8Array): SealCase => {
    const stanzaId = '3EB0C0FFEE00112233';
    const modificationSender = lid(21);
    return {
      messageSecret: fixedSecret,
      stanzaId,
      parentSender: lid(20),
      modificationSender,
      label: kind.label,
      iv: hex('000102030405060708090a0b'),
      aad: addonAad(kind.aad, stanzaId, modificationSender),
      plaintext,
    };
  };
  const votePlain = pollVoteWire([sha256(utf8('Yes')), sha256(utf8('Maybe'))]);
  for (const kind of addonKinds)
    sealTest(`seal/kind-known-answer/${kind.kind}`, [
      baseSeal(kind, votePlain),
      baseSeal(kind, utf8('synthetic add-on body')),
    ]);
  {
    const k = addonKinds[1];
    const ivs = [1, 8, 12, 16, 60].map((n) => stream(n).bytes(n));
    sealTest(
      'seal/iv-lengths',
      [...ivs, new Uint8Array(0)].map((iv) => ({ ...baseSeal(k, votePlain), iv })),
      [
        ...ivs.map((iv): Value => ({
          status: 'sealed',
          ciphertext: bytes(sealed({ ...baseSeal(k, votePlain), iv })),
        })),
        rejected,
      ],
    );
    sealTest(
      'seal/plaintext-lengths',
      [0, 1, 15, 16, 17, 64, 255, 1024].map((n) => baseSeal(k, stream(n + 99).bytes(n))),
    );
    const noAad = { ...baseSeal(addonKinds[0], votePlain), aad: undefined };
    const emptyAad = { ...noAad, aad: '' };
    if (toHex(sealed(noAad)) !== toHex(sealed(emptyAad))) throw Error('oracle-empty-aad-model');
    sealTest('seal/empty-aad-equals-absent', [noAad, emptyAad]);
    const wide = { ...baseSeal(k, votePlain), modificationSender: '中文😀@lid' };
    sealTest('seal/aad-utf8-sender', [
      { ...wide, aad: addonAad(true, wide.stanzaId, wide.modificationSender) },
    ]);
    sealTest('seal/deterministic-repeat', [baseSeal(k, votePlain), baseSeal(k, votePlain)]);
  }
  for (let shard = 0; shard < 4; shard++) {
    const r = stream(0x5ea1ed01 + shard);
    sealTest(
      `seal/generated-shard-${shard}`,
      Array.from({ length: 24 }, () => {
        const kind = r.pick(addonKinds);
        const stanzaId = msgId(r);
        const modificationSender = r.int(2) ? pn(r.int(9999)) : lid(r.int(9999));
        return {
          messageSecret: r.bytes(32),
          stanzaId,
          parentSender: r.int(2) ? pn(r.int(9999)) : lid(r.int(9999)),
          modificationSender,
          label: kind.label,
          iv: r.bytes(12),
          aad: addonAad(kind.aad, stanzaId, modificationSender),
          plaintext: r.bytes(r.int(200)),
        };
      }),
    );
  }

  // Open: decryption, binding and negative controls.
  const toOpen = (c: SealCase, ciphertext = sealed(c)): OpenCase => ({
    messageSecret: c.messageSecret,
    stanzaId: c.stanzaId,
    parentSender: c.parentSender,
    modificationSender: c.modificationSender,
    label: c.label,
    iv: c.iv,
    aad: c.aad,
    ciphertext,
  });
  const vote = baseSeal(addonKinds[1], votePlain);
  const voteCt = sealed(vote);
  openTest(
    'open/known-answer-all-kinds',
    addonKinds.map((k) => {
      const c = baseSeal(k, utf8('kind ' + k.kind));
      return { input: toOpen(c), expected: opened(c.plaintext) };
    }),
  );
  openTest(
    'open/tag-bitflips-128',
    Array.from({ length: 128 }, (_, bit) => {
      const ct = voteCt.slice();
      ct[ct.length - 16 + (bit >> 3)]! ^= 1 << (bit & 7);
      return { input: toOpen(vote, ct), expected: rejected };
    }),
  );
  {
    const short = baseSeal(addonKinds[1], hex('0a02abcd'));
    const shortCt = sealed(short);
    openTest(
      'open/ciphertext-bitflips',
      Array.from({ length: 32 }, (_, bit) => {
        const ct = shortCt.slice();
        ct[bit >> 3]! ^= 1 << (bit & 7);
        return { input: toOpen(short, ct), expected: rejected };
      }),
    );
    openTest('open/every-proper-prefix-and-extension', [
      ...Array.from({ length: shortCt.length }, (_, n) => ({
        input: toOpen(short, shortCt.slice(0, n)),
        expected: rejected,
      })),
      { input: toOpen(short, concat(shortCt, Uint8Array.of(0))), expected: rejected },
      { input: toOpen(short, shortCt), expected: opened(short.plaintext) },
    ]);
  }
  openTest('open/aad-binding', [
    { input: toOpen(vote), expected: opened(votePlain) },
    { input: { ...toOpen(vote), aad: undefined }, expected: rejected },
    { input: { ...toOpen(vote), aad: `${vote.stanzaId}\u0000${lid(22)}` }, expected: rejected },
    {
      input: { ...toOpen(vote), aad: `3EB0OTHER\u0000${vote.modificationSender}` },
      expected: rejected,
    },
    {
      input: { ...toOpen(vote), aad: `${vote.stanzaId}${vote.modificationSender}` },
      expected: rejected,
    },
    {
      input: { ...toOpen(vote), aad: `${vote.stanzaId}:${vote.modificationSender}` },
      expected: rejected,
    },
    {
      input: { ...toOpen(vote), aad: `${vote.modificationSender}\u0000${vote.stanzaId}` },
      expected: rejected,
    },
  ]);
  {
    const reaction = baseSeal(addonKinds[0], utf8('👍'));
    openTest('open/no-aad-kind-rejects-added-aad', [
      { input: toOpen(reaction), expected: opened(reaction.plaintext) },
      {
        input: {
          ...toOpen(reaction),
          aad: `${reaction.stanzaId}\u0000${reaction.modificationSender}`,
        },
        expected: rejected,
      },
      { input: { ...toOpen(reaction), aad: '' }, expected: opened(reaction.plaintext) },
    ]);
  }
  openTest('open/cross-message-replay', [
    { input: { ...toOpen(vote), stanzaId: '3EB0C0FFEE00112234' }, expected: rejected },
    {
      input: {
        ...toOpen(vote),
        stanzaId: '3EB0C0FFEE00112234',
        aad: `3EB0C0FFEE00112234\u0000${vote.modificationSender}`,
      },
      expected: rejected,
    },
    { input: toOpen(vote), expected: opened(votePlain) },
  ]);
  openTest(
    'open/cross-label-matrix',
    addonKinds.flatMap((sealKind) => {
      const c = baseSeal(sealKind, utf8('label ' + sealKind.kind));
      const ct = sealed(c);
      return addonKinds.map((openKind) => ({
        input: { ...toOpen(c, ct), label: openKind.label },
        expected: openKind.kind === sealKind.kind ? opened(c.plaintext) : rejected,
      }));
    }),
  );
  openTest('open/swapped-or-substituted-senders', [
    {
      input: {
        ...toOpen(vote),
        parentSender: vote.modificationSender,
        modificationSender: vote.parentSender,
      },
      expected: rejected,
    },
    { input: { ...toOpen(vote), parentSender: lid(99) }, expected: rejected },
    { input: { ...toOpen(vote), parentSender: pn(20) }, expected: rejected },
    { input: toOpen(vote), expected: opened(votePlain) },
  ]);
  openTest(
    'open/secret-bitflips-256',
    Array.from({ length: 256 }, (_, bit) => {
      const s = fixedSecret.slice();
      s[bit >> 3]! ^= 1 << (bit & 7);
      return { input: { ...toOpen(vote), messageSecret: s }, expected: rejected };
    }),
  );
  openTest('open/iv-variants', [
    { input: { ...toOpen(vote), iv: hex('000102030405060708090a0c') }, expected: rejected },
    { input: { ...toOpen(vote), iv: hex('000102030405060708090a') }, expected: rejected },
    { input: { ...toOpen(vote), iv: hex('000102030405060708090a0b00') }, expected: rejected },
    { input: { ...toOpen(vote), iv: new Uint8Array(0) }, expected: rejected },
    { input: toOpen(vote), expected: opened(votePlain) },
  ]);
  tests.push(
    contractTest(id('open/recovery-after-rejections'), async ({ subject, assert }) => {
      const bad = await subject.invoke('wa.message.addon-open@1', {
        cases: [openInput({ ...toOpen(vote), messageSecret: new Uint8Array(32) })],
      });
      assert.equal(resultsOf(bad, 'results'), [rejected]);
      const good = await subject.invoke('wa.message.addon-open@1', {
        cases: [openInput(toOpen(vote))],
      });
      assert.equal(resultsOf(good, 'results'), [opened(votePlain)]);
    }),
  );
  for (let shard = 0; shard < 4; shard++) {
    const r = stream(0x09e70a11 + shard);
    openTest(
      `open/generated-shard-${shard}`,
      Array.from({ length: 24 }, () => {
        const kind = r.pick(addonKinds);
        const stanzaId = msgId(r);
        const modificationSender = r.int(2) ? pn(r.int(9999)) : lid(r.int(9999));
        const c: SealCase = {
          messageSecret: r.bytes(32),
          stanzaId,
          parentSender: r.int(2) ? pn(r.int(9999)) : lid(r.int(9999)),
          modificationSender,
          label: kind.label,
          iv: r.bytes(12),
          aad: addonAad(kind.aad, stanzaId, modificationSender),
          plaintext: r.bytes(r.int(120)),
        };
        const ct = sealed(c);
        if (r.int(2)) return { input: toOpen(c, ct), expected: opened(c.plaintext) };
        const bad = ct.slice();
        bad[r.int(bad.length)]! ^= 1 << r.int(8);
        return { input: toOpen(c, bad), expected: rejected };
      }),
    );
  }

  // Semantic poll-vote/event-response open (library-native APIs).
  type VoteOpen = {
    messageSecret: Uint8Array;
    pollMsgId: string;
    pollCreatorJid: string;
    voterJid: string;
    encPayload: Uint8Array;
    encIv: Uint8Array;
  };
  const sealVote = (
    o: Omit<VoteOpen, 'encPayload'>,
    plaintext: Uint8Array,
    label = 'Poll Vote',
    withAad = true,
  ): VoteOpen => ({
    ...o,
    encPayload: gcmSeal(
      useCaseSecret({
        messageSecret: o.messageSecret,
        stanzaId: o.pollMsgId,
        parentSender: o.pollCreatorJid,
        modificationSender: o.voterJid,
        label,
      }),
      o.encIv,
      plaintext,
      withAad ? `${o.pollMsgId}\u0000${o.voterJid}` : undefined,
    ),
  });
  const voteInput = (v: VoteOpen): Value => ({
    messageSecret: bytes(v.messageSecret),
    pollMsgId: v.pollMsgId,
    pollCreatorJid: v.pollCreatorJid,
    voterJid: v.voterJid,
    encPayload: bytes(v.encPayload),
    encIv: bytes(v.encIv),
  });
  const voteOpened = (hashes: Uint8Array[]): Value => ({
    status: 'opened',
    selectedOptions: hashes.map(bytes),
  });
  const voteTest = (name: string, cases: { input: VoteOpen; expected: Value }[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.poll-vote.open@1', {
          cases: cases.map((c) => voteInput(c.input)),
        });
        assert.equal(
          resultsOf(actual, 'results'),
          cases.map((c) => c.expected),
        );
      }),
    );
  const voteBase = {
    messageSecret: fixedSecret,
    pollMsgId: '3EB0P0LL000000000001',
    pollCreatorJid: pn(30),
    voterJid: pn(31),
    encIv: hex('a0a1a2a3a4a5a6a7a8a9aaab'),
  };
  const yes = sha256(utf8('Yes')),
    no = sha256(utf8('No')),
    maybe = sha256(utf8('Maybe'));
  voteTest('poll-vote-open/known-answer', [
    { input: sealVote(voteBase, pollVoteWire([yes, maybe])), expected: voteOpened([yes, maybe]) },
  ]);
  voteTest('poll-vote-open/empty-vote', [
    { input: sealVote(voteBase, new Uint8Array(0)), expected: voteOpened([]) },
  ]);
  voteTest('poll-vote-open/order-and-duplicates-preserved', [
    {
      input: sealVote(voteBase, pollVoteWire([no, yes, no])),
      expected: voteOpened([no, yes, no]),
    },
  ]);
  {
    const many = Array.from({ length: 32 }, (_, i) => sha256(utf8('option ' + i)));
    voteTest('poll-vote-open/thirty-two-options', [
      { input: sealVote(voteBase, pollVoteWire(many)), expected: voteOpened(many) },
    ]);
  }
  {
    const good = sealVote(voteBase, pollVoteWire([yes]));
    voteTest('poll-vote-open/binding-rejections', [
      { input: { ...good, voterJid: pn(32) }, expected: rejected },
      { input: { ...good, pollCreatorJid: pn(32) }, expected: rejected },
      { input: { ...good, pollMsgId: '3EB0P0LL000000000002' }, expected: rejected },
      {
        input: { ...good, pollCreatorJid: good.voterJid, voterJid: good.pollCreatorJid },
        expected: rejected,
      },
      { input: { ...good, messageSecret: new Uint8Array(32) }, expected: rejected },
      { input: good, expected: voteOpened([yes]) },
    ]);
    const tampered = good.encPayload.slice();
    tampered[tampered.length - 1]! ^= 0x80;
    voteTest('poll-vote-open/tag-tamper', [
      { input: { ...good, encPayload: tampered }, expected: rejected },
      { input: { ...good, encPayload: good.encPayload.slice(0, -1) }, expected: rejected },
      { input: good, expected: voteOpened([yes]) },
    ]);
  }
  voteTest('poll-vote-open/aad-required', [
    {
      input: sealVote(voteBase, pollVoteWire([yes]), 'Poll Vote', false),
      expected: rejected,
    },
  ]);
  voteTest('poll-vote-open/unknown-field-skipped', [
    {
      input: sealVote(voteBase, concat(pollVoteWire([yes]), hex('1005'), pollVoteWire([no]))),
      expected: voteOpened([yes, no]),
    },
  ]);
  voteTest('poll-vote-open/non-32-byte-option-preserved', [
    {
      input: sealVote(voteBase, pollVoteWire([hex('0102030405'), new Uint8Array(0)])),
      expected: voteOpened([hex('0102030405'), new Uint8Array(0)]),
    },
  ]);
  voteTest('poll-vote-open/lid-identities', [
    {
      input: sealVote(
        { ...voteBase, pollCreatorJid: lid(30), voterJid: lid(31) },
        pollVoteWire([no]),
      ),
      expected: voteOpened([no]),
    },
    {
      input: sealVote(
        { ...voteBase, pollCreatorJid: lid(30), voterJid: pn(31) },
        pollVoteWire([no]),
      ),
      expected: voteOpened([no]),
    },
  ]);
  voteTest('poll-vote-open/label-separation', [
    {
      input: sealVote(voteBase, pollVoteWire([yes]), 'Event Response'),
      expected: rejected,
    },
  ]);
  for (let shard = 0; shard < 2; shard++) {
    const r = stream(0x9011e0e5 + shard);
    voteTest(
      `poll-vote-open/generated-shard-${shard}`,
      Array.from({ length: 24 }, () => {
        const hashes = Array.from({ length: r.int(6) }, () => sha256(r.bytes(r.int(20))));
        const v = sealVote(
          {
            messageSecret: r.bytes(32),
            pollMsgId: msgId(r),
            pollCreatorJid: r.int(2) ? pn(r.int(9999)) : lid(r.int(9999)),
            voterJid: r.int(2) ? pn(r.int(9999)) : lid(r.int(9999)),
            encIv: r.bytes(12),
          },
          pollVoteWire(hashes),
        );
        return { input: v, expected: voteOpened(hashes) };
      }),
    );
  }

  type EventOpen = {
    messageSecret: Uint8Array;
    eventMsgId: string;
    eventCreatorJid: string;
    responderJid: string;
    encPayload: Uint8Array;
    encIv: Uint8Array;
  };
  const eventBase = {
    messageSecret: fixedSecret,
    eventMsgId: '3EB0EVE0000000000001',
    eventCreatorJid: pn(40),
    responderJid: lid(41),
    encIv: hex('b0b1b2b3b4b5b6b7b8b9babb'),
  };
  const sealEvent = (
    o: Omit<EventOpen, 'encPayload'>,
    plaintext: Uint8Array,
    label = 'Event Response',
  ): EventOpen => ({
    ...o,
    encPayload: gcmSeal(
      useCaseSecret({
        messageSecret: o.messageSecret,
        stanzaId: o.eventMsgId,
        parentSender: o.eventCreatorJid,
        modificationSender: o.responderJid,
        label,
      }),
      o.encIv,
      plaintext,
      `${o.eventMsgId}\u0000${o.responderJid}`,
    ),
  });
  const eventInput = (v: EventOpen): Value => ({
    messageSecret: bytes(v.messageSecret),
    eventMsgId: v.eventMsgId,
    eventCreatorJid: v.eventCreatorJid,
    responderJid: v.responderJid,
    encPayload: bytes(v.encPayload),
    encIv: bytes(v.encIv),
  });
  const eventOpened = (f: {
    response?: number;
    timestampMs?: bigint;
    extraGuestCount?: number;
  }): Value => ({
    status: 'opened',
    response: f.response === undefined ? absent : f.response,
    timestampMs:
      f.timestampMs === undefined ? absent : { $type: 'int64', decimal: String(f.timestampMs) },
    extraGuestCount: f.extraGuestCount === undefined ? absent : f.extraGuestCount,
  });
  const eventTest = (name: string, cases: { input: EventOpen; expected: Value }[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.event-response.open@1', {
          cases: cases.map((c) => eventInput(c.input)),
        });
        assert.equal(
          resultsOf(actual, 'results'),
          cases.map((c) => c.expected),
        );
      }),
    );
  const ev = (f: Parameters<typeof eventResponseWire>[0]) => ({
    input: sealEvent(eventBase, eventResponseWire(f)),
    expected: eventOpened(f),
  });
  eventTest(
    'event-response-open/each-response-value',
    [0, 1, 2, 3].map((response) => ev({ response, timestampMs: 1700000000000n })),
  );
  eventTest('event-response-open/presence-absent-versus-zero', [
    ev({}),
    ev({ response: 0 }),
    ev({ timestampMs: 0n }),
    ev({ extraGuestCount: 0 }),
    ev({ response: 1 }),
  ]);
  eventTest(
    'event-response-open/int64-timestamps',
    [1700000000000n, 9007199254740993n, 9223372036854775807n, -1n].map((timestampMs) =>
      ev({ response: 1, timestampMs }),
    ),
  );
  eventTest(
    'event-response-open/int32-guest-count',
    [5, 2147483647, -1, -2147483648].map((extraGuestCount) => ev({ response: 1, extraGuestCount })),
  );
  {
    const good = sealEvent(eventBase, eventResponseWire({ response: 2 }));
    eventTest('event-response-open/binding-rejections', [
      { input: { ...good, responderJid: lid(42) }, expected: rejected },
      { input: { ...good, eventCreatorJid: pn(41) }, expected: rejected },
      { input: { ...good, eventMsgId: '3EB0EVE0000000000002' }, expected: rejected },
      { input: { ...good, encIv: hex('b0b1b2b3b4b5b6b7b8b9babc') }, expected: rejected },
      { input: good, expected: eventOpened({ response: 2 }) },
    ]);
  }
  eventTest('event-response-open/label-separation', [
    {
      input: sealEvent(eventBase, eventResponseWire({ response: 1 }), 'Poll Vote'),
      expected: rejected,
    },
  ]);
  return { id: addonCryptoScope.id, version: addonCryptoScope.version, tests };
}

// ---------------------------------------------------------------------------------------
export const pollVotesScope = {
  id: 'wa.message.poll-votes-v1',
  version: 1,
  operations: [
    'wa.message.poll-option-hash@1',
    'wa.message.poll-vote.encode-selection@1',
    'wa.message.poll-vote.resolve@1',
    'wa.message.poll-vote.tally@1',
  ],
  seeds: { hash: 0x4a5e0001, tally: 'exhaustive' },
  finiteDomains: {
    encodeSubsets: 'all 16 subsets of 4 options and all 6 orders of 3',
    tallyModel:
      '3 options, 2 voters, selections {}, {0}, {1}, {0,2}, senderTimestampMs {1,2}; all 16 + 256 + 4096 arrival sequences of length 1..3',
  },
  properties: [
    'Option hashes equal SHA-256 of UTF-8 names with no Unicode normalization, trimming or case folding.',
    'Encoded selections keep order and duplicates; an empty selection encodes as null, not an empty list.',
    'Resolution maps hashes to local IDs; duplicate names resolve to the last option; unknown hashes reject unless allowed, and the unresolved list is absent when empty.',
    'Tally applies the source replacement rule: an arriving vote never replaces a stored vote with a strictly greater senderTimestampMs; an empty vote retracts.',
  ],
  gaps: [
    'Tally voter order is not asserted; WA aggregation is model/DB code and is not executed (175-module closure with unadmitted data).',
    'Poll creation, add-option hashing (generatePollOptionHash), result snapshots and selectable-count limits remain untested.',
    'Original voteFromProtobuf echo fields other than senderTimestampMs are adapter-supplied constants.',
  ],
} as const;

export function messagingPollVotesSuite({ contractTest, bytes }: API) {
  const tests: ContractTestCase[] = [];
  const id = (name: string) => `wa.message.poll-votes-v1/${name}@1`;
  const h = (name: string) => sha256(utf8(name));
  const hashTest = (name: string, names: string[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.poll-option-hash@1', { names });
        assert.equal(
          resultsOf(actual, 'hashes'),
          names.map((n) => bytes(h(n))),
        );
      }),
    );
  tests.push(
    contractTest(id('hash/published-fips-180-vectors'), async ({ subject, assert }) => {
      const actual = await subject.invoke('wa.message.poll-option-hash@1', { names: ['abc', ''] });
      assert.equal(resultsOf(actual, 'hashes'), [
        bytes(hex('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')),
        bytes(hex('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')),
      ]);
    }),
  );
  hashTest('hash/known-names', [
    'Yes',
    'No',
    'Maybe',
    '🍕 Pizza',
    '中文选项',
    'עברית',
    'a'.repeat(100),
  ]);
  hashTest('hash/no-unicode-normalization', ['é', 'é', 'Å', 'Å', 'ﬁ', 'fi']);
  hashTest('hash/whitespace-and-case-significant', ['Yes', 'Yes ', ' Yes', 'yes', 'YES', 'Y es']);
  hashTest('hash/lone-surrogate-replacement', ['\uD800', '\uDFFF', 'a\uD83D', '�']);
  hashTest('hash/long-name-16k', ['x'.repeat(16384), '😀'.repeat(4096)]);
  hashTest('hash/order-and-duplicates', ['B', 'A', 'B', 'A', 'A']);
  for (let shard = 0; shard < 4; shard++) {
    const r = stream(0x4a5e0001 + shard);
    hashTest(
      `hash/generated-shard-${shard}`,
      Array.from({ length: 64 }, () =>
        String.fromCodePoint(
          ...Array.from({ length: r.int(24) }, () => {
            const c = r.int(4) === 0 ? 0x80 + r.int(0x10ff00) : 0x20 + r.int(0x5f);
            return c >= 0xd800 && c < 0xe000 ? 0x41 : c;
          }),
        ),
      ),
    );
  }

  type Option = { name: string; localId: number };
  const opts = (names: string[], ids?: number[]): Option[] =>
    names.map((name, i) => ({ name, localId: ids ? ids[i]! : i }));
  const four = opts(['Red', 'Green', 'Blue', 'Black']);
  const encodeTest = (
    name: string,
    cases: { options: Option[]; selectedLocalIds: number[]; expected: Value }[],
  ) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.poll-vote.encode-selection@1', {
          cases: cases.map((c) => ({ options: c.options, selectedLocalIds: c.selectedLocalIds })),
        });
        assert.equal(
          resultsOf(actual, 'results'),
          cases.map((c) => c.expected),
        );
      }),
    );
  /** WA map: hash -> last localId per name; localId -> hash of its own name. */
  const encoded = (options: Option[], ids: number[]): Value => {
    const byId = new Map(options.map((o) => [o.localId, o.name]));
    if (ids.some((i) => !byId.has(i))) return { status: 'rejected' };
    return {
      status: 'encoded',
      selectedOptions: ids.length ? ids.map((i) => bytes(h(byId.get(i)!))) : null,
    };
  };
  const enc = (options: Option[], selectedLocalIds: number[]) => ({
    options,
    selectedLocalIds,
    expected: encoded(options, selectedLocalIds),
  });
  encodeTest('encode-selection/single', [enc(four, [2])]);
  encodeTest('encode-selection/order-preserved', [enc(four, [3, 0, 2]), enc(four, [0, 2, 3])]);
  encodeTest('encode-selection/empty-is-null', [enc(four, [])]);
  encodeTest('encode-selection/unknown-local-id-rejected', [
    enc(four, [4]),
    enc(four, [-1]),
    enc(four, [0, 9]),
  ]);
  encodeTest('encode-selection/duplicate-local-id', [enc(four, [1, 1])]);
  encodeTest(
    'encode-selection/all-16-subsets',
    Array.from({ length: 16 }, (_, mask) =>
      enc(
        four,
        [0, 1, 2, 3].filter((i) => mask & (1 << i)),
      ),
    ),
  );
  encodeTest(
    'encode-selection/all-6-orders',
    [
      [0, 1, 2],
      [0, 2, 1],
      [1, 0, 2],
      [1, 2, 0],
      [2, 0, 1],
      [2, 1, 0],
    ].map((ids) => enc(four, ids)),
  );
  encodeTest('encode-selection/duplicate-names-share-hash', [
    enc(opts(['Same', 'Same', 'Other']), [0]),
    enc(opts(['Same', 'Same', 'Other']), [1]),
  ]);
  encodeTest('encode-selection/non-contiguous-local-ids', [
    enc(opts(['A', 'B', 'C'], [5, 9, 100]), [100, 5]),
  ]);

  const resolveTest = (
    name: string,
    cases: {
      options: Option[];
      selectedOptions: Uint8Array[];
      allowUnresolved: boolean;
      senderTimestampMs: number;
      expected: Value;
    }[],
  ) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.poll-vote.resolve@1', {
          cases: cases.map((c) => ({
            options: c.options,
            selectedOptions: c.selectedOptions.map(bytes),
            allowUnresolved: c.allowUnresolved,
            senderTimestampMs: c.senderTimestampMs,
          })),
        });
        assert.equal(
          resultsOf(actual, 'results'),
          cases.map((c) => c.expected),
        );
      }),
    );
  const resolved = (
    options: Option[],
    selected: Uint8Array[],
    allowUnresolved: boolean,
    senderTimestampMs = 1700000000000,
  ) => {
    const byHash = new Map<string, number>();
    for (const o of options) byHash.set(toHex(h(o.name)), o.localId);
    const known = selected.filter((s) => byHash.has(toHex(s)));
    const unknown = selected.filter((s) => !byHash.has(toHex(s)));
    const expected: Value =
      unknown.length && !allowUnresolved
        ? { status: 'rejected' }
        : {
            status: 'resolved',
            selectedOptionLocalIds: known.map((s) => byHash.get(toHex(s))!),
            unresolvedOptionHashes: unknown.length ? unknown.map(bytes) : absent,
            senderTimestampMs,
          };
    return { options, selectedOptions: selected, allowUnresolved, senderTimestampMs, expected };
  };
  const [red, green, blue, black] = ['Red', 'Green', 'Blue', 'Black'].map(h) as [
    Uint8Array,
    Uint8Array,
    Uint8Array,
    Uint8Array,
  ];
  const stranger = h('Purple');
  resolveTest('resolve/known-hashes', [resolved(four, [blue, red], false)]);
  resolveTest('resolve/strict-unknown-rejected', [
    resolved(four, [stranger], false),
    resolved(four, [red, stranger], false),
  ]);
  resolveTest('resolve/allowed-unknown-split', [
    resolved(four, [stranger, green, h('Gold')], true),
  ]);
  resolveTest('resolve/unresolved-field-absent-when-all-known', [
    resolved(four, [green, black], true),
    resolved(four, [green, black], false),
  ]);
  resolveTest('resolve/duplicate-names-resolve-to-last', [
    resolved(opts(['Same', 'Other', 'Same']), [h('Same'), h('Other')], false),
  ]);
  resolveTest('resolve/empty-selection', [resolved(four, [], false), resolved(four, [], true)]);
  resolveTest(
    'resolve/all-16-subsets',
    Array.from({ length: 16 }, (_, mask) =>
      resolved(
        four,
        [red, green, blue, black].filter((_, i) => mask & (1 << i)),
        false,
      ),
    ),
  );
  resolveTest('resolve/non-32-byte-hash-unknown', [
    resolved(four, [red.slice(0, 31)], true),
    resolved(four, [concat(red, Uint8Array.of(0))], true),
    resolved(four, [new Uint8Array(0)], false),
  ]);
  resolveTest('resolve/sender-timestamp-echo-domain', [
    resolved(four, [red], false, 0),
    resolved(four, [red], false, Number.MAX_SAFE_INTEGER),
    resolved(four, [red], false, -1),
  ]);
  resolveTest('resolve/all-unknown-allowed', [resolved(four, [stranger, h('Gold')], true)]);
  tests.push(
    contractTest(id('roundtrip/encode-then-resolve-all-subsets'), async ({ subject, assert }) => {
      const subsets = Array.from({ length: 16 }, (_, mask) =>
        [0, 1, 2, 3].filter((i) => mask & (1 << i)),
      );
      const encodedActual = await subject.invoke('wa.message.poll-vote.encode-selection@1', {
        cases: subsets.map((selectedLocalIds) => ({ options: four, selectedLocalIds })),
      });
      const results = resultsOf(encodedActual, 'results');
      assert.equal(
        results,
        subsets.map((ids) => encoded(four, ids)),
      );
      const selections = (Array.isArray(results) ? results : []).map((r): Value => {
        const s = resultsOf(r, 'selectedOptions');
        return Array.isArray(s) ? s : [];
      });
      const back = await subject.invoke('wa.message.poll-vote.resolve@1', {
        cases: selections.map((selectedOptions) => ({
          options: four,
          selectedOptions,
          allowUnresolved: false,
          senderTimestampMs: 1,
        })),
      });
      assert.equal(
        resultsOf(back, 'results'),
        subsets.map((ids): Value => ({
          status: 'resolved',
          selectedOptionLocalIds: ids,
          unresolvedOptionHashes: absent,
          senderTimestampMs: 1,
        })),
      );
    }),
  );

  // Tally state model.
  type Update = { voter: string; selection: number[]; senderTimestampMs: number };
  const tallyOptions = ['Alpha', 'Beta', 'Gamma'];
  const voters = [pn(50), lid(51)];
  const selections = [[], [0], [1], [0, 2]];
  const choices: Update[] = voters.flatMap((voter) =>
    selections.flatMap((selection) =>
      [1, 2].map((senderTimestampMs) => ({ voter, selection, senderTimestampMs })),
    ),
  );
  const tallyModel = (options: string[], updates: Update[]): Value => {
    const latest = new Map<string, Update>();
    for (const u of updates) {
      const stored = latest.get(u.voter);
      if (stored && stored.senderTimestampMs > u.senderTimestampMs) continue;
      latest.set(u.voter, u);
    }
    const byHash = new Map<string, number>();
    options.forEach((name, i) => byHash.set(toHex(h(name)), i));
    const groups = options.map((name) => ({ name, voters: [] as string[] }));
    for (const [voter, u] of latest)
      for (const i of u.selection) groups[byHash.get(toHex(h(options[i]!)))!]!.voters.push(voter);
    return groups.map((g) => ({ name: g.name, voters: g.voters.sort() }));
  };
  const scenarioInput = (options: string[], updates: Update[]): Value => ({
    options,
    updates: updates.map((u) => ({
      voter: u.voter,
      selectedOptions: u.selection.map((i) => bytes(h(options[i]!))),
      senderTimestampMs: u.senderTimestampMs,
    })),
  });
  const normalizeTally = (value: Value): Value => {
    const results = resultsOf(value, 'results');
    if (!Array.isArray(results)) return value;
    return results.map((r) => {
      const groups = resultsOf(r, 'groups');
      if (!Array.isArray(groups)) return r;
      return groups.map((g) => {
        if (!g || typeof g !== 'object' || Array.isArray(g)) return g;
        const v = (g as Record<string, Value>).voters;
        return Array.isArray(v) && v.every((x) => typeof x === 'string')
          ? { ...(g as Record<string, Value>), voters: [...(v as string[])].sort() }
          : g;
      });
    });
  };
  const tallyTest = (name: string, scenarios: { options: string[]; updates: Update[] }[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.poll-vote.tally@1', {
          scenarios: scenarios.map((s) => scenarioInput(s.options, s.updates)),
        });
        assert.equal(
          normalizeTally(actual),
          scenarios.map((s) => tallyModel(s.options, s.updates)),
        );
      }),
    );
  const [v1, v2] = voters as [string, string];
  tallyTest('tally/out-of-order-older-vote-ignored', [
    {
      options: tallyOptions,
      updates: [
        { voter: v1, selection: [1], senderTimestampMs: 20 },
        { voter: v1, selection: [0], senderTimestampMs: 10 },
      ],
    },
  ]);
  tallyTest('tally/retraction-then-late-older-vote', [
    {
      options: tallyOptions,
      updates: [
        { voter: v1, selection: [0], senderTimestampMs: 10 },
        { voter: v1, selection: [], senderTimestampMs: 30 },
        { voter: v1, selection: [2], senderTimestampMs: 20 },
      ],
    },
  ]);
  tallyTest('tally/equal-timestamp-later-arrival-wins', [
    {
      options: tallyOptions,
      updates: [
        { voter: v1, selection: [0], senderTimestampMs: 10 },
        { voter: v1, selection: [1], senderTimestampMs: 10 },
      ],
    },
  ]);
  tallyTest('tally/independent-voters', [
    {
      options: tallyOptions,
      updates: [
        { voter: v1, selection: [0, 2], senderTimestampMs: 5 },
        { voter: v2, selection: [2], senderTimestampMs: 1 },
      ],
    },
  ]);
  tallyTest('tally/duplicate-option-names-resolve-to-last', [
    {
      options: ['Same', 'Other', 'Same'],
      updates: [{ voter: v1, selection: [0], senderTimestampMs: 1 }],
    },
  ]);
  tallyTest(
    'tally/exhaustive-length-1',
    choices.map((c) => ({ options: tallyOptions, updates: [c] })),
  );
  tallyTest(
    'tally/exhaustive-length-2',
    choices.flatMap((a) => choices.map((b) => ({ options: tallyOptions, updates: [a, b] }))),
  );
  const triples = choices.flatMap((a) =>
    choices.flatMap((b) => choices.map((c) => ({ options: tallyOptions, updates: [a, b, c] }))),
  );
  for (let shard = 0; shard < 32; shard++)
    tallyTest(
      `tally/exhaustive-length-3-shard-${shard}`,
      triples.slice(shard * 128, shard * 128 + 128),
    );
  return { id: pollVotesScope.id, version: pollVotesScope.version, tests };
}

// ---------------------------------------------------------------------------------------
export const envelopePolicyScope = {
  id: 'wa.message.envelope-policy-v1',
  version: 1,
  operations: [
    'wa.message.unpad@1',
    'wa.message.pad-max16@1',
    'wa.message.ephemeral-duration-allowed@1',
    'wa.message.stanza-id-platform@1',
    'wa.message.receipt-ack@1',
    'wa.message.envelope-constants@1',
    'wa.message.mixin-receipt-type@1',
  ],
  seeds: { unpad: 0x0ad0ad, pad: 0x9ad16 },
  finiteDomains: {
    unpadLastByte:
      'all 256 final-byte values over a fixed 32-byte background and all 256 one-byte inputs',
    stanzaPlatformBits: 'all 32 values of bits 17..21 on two backgrounds',
    receiptTypes: 'nine source enum keys plus absent, empty, case, retry-family and prototype keys',
  },
  properties: [
    'Unpad removes exactly the final byte value: zero removes nothing, a value above the length rejects, empty rejects and pad bytes are not checked.',
    'Pad appends n copies of n with 1 <= n <= 16 and round-trips through unpad.',
    'Only 0 and the three listed durations are allowed; negatives, neighbours, NaN and infinities are not; negative zero is allowed.',
    'Stanza IDs starting 3EB0 are web; otherwise StringToBigInt bits 17..21 select web/mobile/unknown and parse failures report error.',
    'Receipt types map to source ACK levels; absent and unknown types are RECEIVED; inherited keys are unknown; lid feature-incapable errors downgrade to SENT.',
    'Wire constants equal the pinned ACK, edit-attribute and receipt-type tables.',
  ],
  gaps: [
    'Receipt parser execution is blocked: WADeprecatedWapParser closure misses cr:8712; expectations are a static source reading.',
    'Participant-list receipt aggregation, retry receipt handling and dispatch selection are outside receipt-ack.',
    'Random padding distribution is not asserted; only its range and form.',
    'Stanza platform classification is analytics-facing source behavior, not message routing.',
  ],
} as const;

export function messagingEnvelopePolicySuite({ contractTest, bytes }: API) {
  const tests: ContractTestCase[] = [];
  const id = (name: string) => `wa.message.envelope-policy-v1/${name}@1`;
  const rejected: Value = { status: 'rejected' };
  const unpadModel = (p: Uint8Array): Value => {
    if (p.length === 0) return rejected;
    const n = p[p.length - 1]!;
    return n > p.length
      ? rejected
      : { status: 'unpadded', message: bytes(p.slice(0, p.length - n)) };
  };
  const unpadTest = (name: string, inputs: Uint8Array[]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.unpad@1', {
          cases: inputs.map((plaintext) => ({ plaintext: bytes(plaintext) })),
        });
        assert.equal(resultsOf(actual, 'results'), inputs.map(unpadModel));
      }),
    );
  const background = stream(0x0ad0ad).bytes(32);
  unpadTest(
    'unpad/exhaustive-final-byte-32',
    Array.from({ length: 256 }, (_, b) => {
      const p = background.slice();
      p[31] = b;
      return p;
    }),
  );
  unpadTest(
    'unpad/exhaustive-one-byte-inputs',
    Array.from({ length: 256 }, (_, b) => Uint8Array.of(b)),
  );
  unpadTest(
    'unpad/full-padding-lengths-1-20',
    Array.from({ length: 20 }, (_, i) => new Uint8Array(i + 1).fill(i + 1)),
  );
  unpadTest('unpad/empty-rejected', [new Uint8Array(0)]);
  unpadTest('unpad/pad-bytes-not-checked', [
    hex('0102030409090903'),
    hex('aabb02'),
    hex('00000000000004'),
    hex('ff10101010101010101010101010101010'),
  ]);
  unpadTest('unpad/zero-final-byte-identity', [hex('00'), hex('0a0b0c00'), new Uint8Array(17)]);
  unpadTest('unpad/max-pad-255', [
    concat(stream(7).bytes(45), new Uint8Array(255).fill(255)),
    new Uint8Array(254).fill(255),
  ]);
  tests.push(
    contractTest(id('pad/range-and-form-64-lengths'), async ({ subject, assert }) => {
      const r = stream(0x9ad16);
      const messages = Array.from({ length: 64 }, (_, n) => r.bytes(n));
      const actual = resultsOf(
        await subject.invoke('wa.message.pad-max16@1', { messages: messages.map(bytes) }),
        'padded',
      );
      const flags = messages.map((m, i) => {
        const p = Array.isArray(actual) ? readPortableBytes(actual[i]) : null;
        if (!p || p.length < m.length + 1 || p.length > m.length + 16) return false;
        const n = p[p.length - 1]!;
        return (
          n >= 1 &&
          n <= 16 &&
          p.length === m.length + n &&
          toHex(p.slice(0, m.length)) === toHex(m) &&
          p.slice(m.length).every((x) => x === n)
        );
      });
      assert.equal(Array.isArray(actual) ? actual.length : -1, 64);
      assert.equal(
        flags,
        messages.map(() => true),
      );
    }),
  );
  tests.push(
    contractTest(id('pad/roundtrip-through-unpad'), async ({ subject, assert }) => {
      const r = stream(0x9ad17);
      const messages = [
        new Uint8Array(0),
        ...Array.from({ length: 31 }, () => r.bytes(r.int(300))),
      ];
      const padded = resultsOf(
        await subject.invoke('wa.message.pad-max16@1', { messages: messages.map(bytes) }),
        'padded',
      );
      const back = await subject.invoke('wa.message.unpad@1', {
        cases: (Array.isArray(padded) ? padded : []).map((plaintext) => ({ plaintext })),
      });
      assert.equal(
        resultsOf(back, 'results'),
        messages.map((m): Value => ({ status: 'unpadded', message: bytes(m) })),
      );
    }),
  );
  tests.push(
    contractTest(id('pad/large-message-4096'), async ({ subject, assert }) => {
      const m = stream(0x9ad18).bytes(4096);
      const actual = resultsOf(
        await subject.invoke('wa.message.pad-max16@1', { messages: [bytes(m)] }),
        'padded',
      );
      const p = Array.isArray(actual) ? readPortableBytes(actual[0]) : null;
      const n = p ? p[p.length - 1]! : 0;
      assert.equal(
        !!p && n >= 1 && n <= 16 && p.length === 4096 + n && toHex(p.slice(0, 4096)) === toHex(m),
        true,
      );
    }),
  );

  const float = (value: string): Value => ({ $type: 'float64', value });
  const ephemeralTest = (name: string, cases: [Value, boolean][]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.ephemeral-duration-allowed@1', {
          durations: cases.map((c) => c[0]),
        });
        assert.equal(
          resultsOf(actual, 'allowed'),
          cases.map((c) => c[1]),
        );
      }),
    );
  ephemeralTest('ephemeral/listed-durations', [
    [86400, true],
    [604800, true],
    [7776000, true],
  ]);
  ephemeralTest('ephemeral/zero-disables', [[0, true]]);
  ephemeralTest('ephemeral/negatives', [
    [-1, false],
    [-86400, false],
    [-Number.MAX_SAFE_INTEGER, false],
  ]);
  ephemeralTest(
    'ephemeral/neighbours',
    [86400, 604800, 7776000].flatMap((d): [Value, boolean][] => [
      [d - 1, false],
      [d + 1, false],
    ]),
  );
  ephemeralTest('ephemeral/common-unlisted', [
    [1, false],
    [3600, false],
    [43200, false],
    [2592000, false],
    [31536000, false],
    [Number.MAX_SAFE_INTEGER, false],
  ]);
  ephemeralTest('ephemeral/fractional', [
    [86400.5, false],
    [0.5, false],
    [-0.5, false],
  ]);
  ephemeralTest('ephemeral/tagged-floats', [
    [float('-0'), true],
    [float('nan'), false],
    [float('infinity'), false],
    [float('-infinity'), false],
  ]);

  const platformTest = (name: string, cases: [string, string][]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.stanza-id-platform@1', {
          ids: cases.map((c) => c[0]),
        });
        assert.equal(
          resultsOf(actual, 'platforms'),
          cases.map((c) => c[1]),
        );
      }),
    );
  platformTest('stanza-platform/web-prefix', [
    ['3EB0A1B2C3D4E5F60718293A', 'web'],
    ['3EB0', 'web'],
    ['3EB0-not-hex', 'web'],
    ['3eb0a1b2c3d4e5f6071829', 'error'],
  ]);
  platformTest(
    'stanza-platform/all-32-bit-patterns',
    [12345n, (1n << 40n) + 131071n].flatMap((bg) =>
      Array.from({ length: 32 }, (_, v): [string, string] => [
        String(bg + (BigInt(v) << 17n)),
        v === 0 ? 'web' : v === 1 ? 'mobile' : 'unknown',
      ]),
    ),
  );
  platformTest('stanza-platform/radix-prefixes', [
    ['0x20000', 'mobile'],
    ['0X0', 'web'],
    ['0b100000000000000000', 'mobile'],
    ['0o400000', 'mobile'],
    ['0x40000', 'unknown'],
  ]);
  platformTest('stanza-platform/mobile-hex-ids-fail-parse', [
    ['3A1B2C3D4E5F60718293', 'error'],
    ['A1B2C3D4E5F6071829', 'error'],
    ['3F0000', 'error'],
  ]);
  platformTest('stanza-platform/whitespace-and-empty', [
    ['', 'web'],
    ['   ', 'web'],
    [' 131072\n', 'mobile'],
    ['\t262144 ', 'unknown'],
  ]);
  platformTest('stanza-platform/signs-and-negatives', [
    ['-131072', 'unknown'],
    ['-0', 'web'],
    ['+131072', 'mobile'],
    ['-0x20000', 'error'],
  ]);
  platformTest('stanza-platform/non-integer-forms', [
    ['1e5', 'error'],
    ['131072.0', 'error'],
    ['131072n', 'error'],
    ['1_31072', 'error'],
  ]);
  platformTest('stanza-platform/wide-integers', [
    [String((1n << 64n) + (1n << 17n)), 'mobile'],
    [String((1n << 200n) + (2n << 17n)), 'unknown'],
  ]);

  const ackTest = (name: string, cases: [Value, Value, Value][]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.receipt-ack@1', {
          receipts: cases.map(([type, error]) => ({ type, error })),
        });
        assert.equal(
          resultsOf(actual, 'acks'),
          cases.map((c) => c[2]),
        );
      }),
    );
  ackTest('receipt-ack/source-enum-types', [
    ['delivery', absent, 'RECEIVED'],
    ['read', absent, 'READ'],
    ['played', absent, 'PLAYED'],
    ['inactive', absent, 'INACTIVE'],
    ['server-error', absent, 'CONTENT_GONE'],
    ['sender', absent, 'RECEIVED'],
    ['read-self', absent, 'READ'],
    ['played-self', absent, 'PLAYED'],
    ['peer_msg', absent, 'PEER'],
  ]);
  ackTest('receipt-ack/absent-type', [[absent, absent, 'RECEIVED']]);
  ackTest('receipt-ack/unknown-and-case', [
    ['', absent, 'RECEIVED'],
    ['READ', absent, 'RECEIVED'],
    ['Read', absent, 'RECEIVED'],
    ['delivered', absent, 'RECEIVED'],
    ['view', absent, 'RECEIVED'],
  ]);
  ackTest('receipt-ack/retry-family-not-special-here', [
    ['retry', absent, 'RECEIVED'],
    ['enc_rekey_retry', absent, 'RECEIVED'],
    ['hist_sync', absent, 'RECEIVED'],
    ['server-error-retry', absent, 'RECEIVED'],
  ]);
  ackTest('receipt-ack/inherited-keys-unknown', [
    ['toString', absent, 'RECEIVED'],
    ['constructor', absent, 'RECEIVED'],
    ['__proto__', absent, 'RECEIVED'],
    ['hasOwnProperty', absent, 'RECEIVED'],
    ['valueOf', absent, 'RECEIVED'],
  ]);
  ackTest('receipt-ack/lid-feature-incapable-downgrade', [
    [absent, { reason: 'lid', type: 'feature-incapable' }, 'SENT'],
    ['read', { reason: 'lid', type: 'feature-incapable' }, 'SENT'],
    ['inactive', { reason: 'lid', type: 'feature-incapable' }, 'SENT'],
  ]);
  ackTest('receipt-ack/other-errors-keep-ack', [
    ['read', { reason: 'lid', type: 'other' }, 'READ'],
    ['read', { reason: 'pn', type: 'feature-incapable' }, 'READ'],
    ['played', { reason: 'LID', type: 'feature-incapable' }, 'PLAYED'],
  ]);

  tests.push(
    contractTest(id('constants/ack-levels'), async ({ subject, assert }) => {
      const actual = await subject.invoke('wa.message.envelope-constants@1', {});
      assert.equal(resultsOf(actual, 'ack'), {
        INACTIVE: -6,
        CONTENT_UNUPLOADABLE: -5,
        CONTENT_TOO_BIG: -4,
        CONTENT_GONE: -3,
        EXPIRED: -2,
        FAILED: -1,
        CLOCK: 0,
        SENT: 1,
        RECEIVED: 2,
        READ: 3,
        PLAYED: 4,
        PEER: 5,
      });
    }),
  );
  tests.push(
    contractTest(id('constants/edit-attributes'), async ({ subject, assert }) => {
      const actual = await subject.invoke('wa.message.envelope-constants@1', {});
      assert.equal(resultsOf(actual, 'editAttribute'), {
        NONE: -1,
        MESSAGE_EDIT: 1,
        PIN_IN_CHAT: 2,
        NEWSLETTER_MSG_EDIT: 3,
        SENDER_REVOKE: 7,
        ADMIN_REVOKE: 8,
      });
    }),
  );
  tests.push(
    contractTest(id('constants/receipt-types'), async ({ subject, assert }) => {
      const actual = await subject.invoke('wa.message.envelope-constants@1', {});
      assert.equal(resultsOf(actual, 'receiptType'), {
        SENDER: 'sender',
        DELIVERY: 'delivery',
        READ: 'read',
        PLAYED: 'played',
        INACTIVE: 'inactive',
        READ_SELF: 'read-self',
        PLAYED_SELF: 'played-self',
      });
    }),
  );
  const mixinTest = (name: string, cases: [string, Value][]) =>
    tests.push(
      contractTest(id(name), async ({ subject, assert }) => {
        const actual = await subject.invoke('wa.message.mixin-receipt-type@1', {
          names: cases.map((c) => c[0]),
        });
        assert.equal(
          resultsOf(actual, 'types'),
          cases.map((c) => c[1]),
        );
      }),
    );
  mixinTest('mixin/known-names', [
    ['SenderType', 'sender'],
    ['ReadType', 'read'],
    ['InactiveType', 'inactive'],
    ['ReadSelfType', 'read-self'],
  ]);
  mixinTest('mixin/unknown-names', [
    ['PlayedType', absent],
    ['readType', absent],
    ['', absent],
  ]);
  mixinTest('mixin/inherited-keys', [
    ['toString', { nonString: 'function' }],
    ['constructor', { nonString: 'function' }],
    ['__proto__', { nonString: 'object' }],
    ['hasOwnProperty', { nonString: 'function' }],
  ]);
  return { id: envelopePolicyScope.id, version: envelopePolicyScope.version, tests };
}

export const messagingSuites = [
  { scope: addonCryptoScope, create: messagingAddonCryptoSuite },
  { scope: pollVotesScope, create: messagingPollVotesSuite },
  { scope: envelopePolicyScope, create: messagingEnvelopePolicySuite },
] as const;
