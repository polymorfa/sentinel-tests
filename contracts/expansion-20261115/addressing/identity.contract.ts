// Identity, contacts, privacy and presence contracts (expansion-20261115/addressing).
// Import-free authored assertions. Expected values come from hand-written known answers and from
// an authored model of the cited WhatsApp Web source lines; no target output is used as an oracle.
// The model was written by reading source text only; it never evaluates archived source.
// Every row labelled "source-characterization" describes the cited WhatsApp Web policy, not a
// protocol requirement that every library must share. Inputs are synthetic patterned decimals,
// never accounts or phone numbers of real people.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
}
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
type Row = { [key: string]: Value };
const ABSENT: Value = { $type: 'absent' };
const opt = (v: unknown): Value => (v === undefined ? ABSENT : (v as Value));

export const addressingOperations = {
  widParse: 'wa.identity.wid-parse@1',
  widCanonical: 'wa.identity.wid-canonical@1',
  userNormalize: 'wa.identity.user-normalize@1',
  sameAccount: 'wa.identity.same-account@1',
  classify: 'wa.identity.classify@1',
  jidEncode: 'wa.identity.jid-encode@1',
  jidValidate: 'wa.identity.jid-validate@1',
  widIntern: 'wa.identity.wid-intern@1',
  logString: 'wa.identity.log-string@1',
  logRedact: 'wa.identity.log-redact@1',
  msgKeyParse: 'wa.identity.msg-key-parse@1',
  chatstateParse: 'wa.chatstate.parse@1',
  chatstateBuild: 'wa.chatstate.build@1',
  presenceParse: 'wa.presence.parse@1',
  presenceBuild: 'wa.presence.build@1',
} as const;

export const addressingScope = {
  suites: ['wa.identity.wid-v1', 'wa.identity.presence-chatstate-v1'],
  sourceRevision: 'whatsapp-1054085650',
  sources: [
    'WAWebWidValidator.js:1-114 (validateAndGetParts, Domains)',
    'WAWebWid.js:13-262 (constructor, toString, toJid, predicates, isSameAccountAndAddressingMode, $1 log masking)',
    'WAWebWidFactory.js:1-102 (createWid cache, hosted path, createUserWidOrThrow, createDeviceWidFromUserAndDevice, asUserWidOrThrow)',
    'WAWebWidStore.js:1-9 (plain-object cache, delete)',
    'WAJids.js:3-475 (grammar constants, interpretAndValidateJid, extractFromJid, sanitizeJidForLogging, maybeSanitizeLogLineText)',
    'WAWebParseMsgKeyString.js:1-18',
    'WASmaxChatstateServerNotificationRPC.js:1-122 and WAHandleChatStateProtocol.js:1-8',
    'WASmaxChatstateClientNotificationRPC.js:1-61',
    'WASmaxPresenceServerUpdateRPC.js:1-128',
    'WASmaxPresenceAvailabilityRPC.js:1-25 and WASmaxPresenceSubscribeRPC.js:1-44',
    'WASmaxParseUtils.js:13-211, WASmaxParseJid.js:1-52, WASmaxMixins.js:1-96, WASmaxAttrs.js:1-10',
    'WAWap.js:70-96 (makeWapNode), 365-399 (JID), 427-429 (INT)',
  ],
  gaps: [
    'Inputs are bounded single-line strings; line terminators, astral code points beyond the fuzz alphabet and unbounded lengths are excluded',
    'Library-specific policy differences remain visible failed cells; source-characterization rows are not normative for libraries',
    'No phone-number to LID mapping, contact database, privacy-setting persistence, block-list RPC, presence subscription delivery or server acceptance is exercised',
    'Log masking expectations follow the 1054085650 knob formula; earlier revisions use a different gate formula and are expected to differ for some synthetic assignments',
    'Synthetic gate assignments are injected inputs, not observed server rollout or account authorization',
    'WAWap.JID conversion of malformed outgoing identifiers is characterized, not endorsed',
    'Finite exhaustive device-string and assignment domains are not proofs about all strings, callers or schedules',
  ],
} as const;

// ---------------------------------------------------------------------------------------------
// Authored model of WAWebWidValidator / WAWebWid / WAWebWidFactory (WAWebWidValidator.js:1-114).
const G = '(?!10)[1-9][0-9]{4,19}',
  F20 = '[1-9][0-9]{0,19}',
  P15 = '[1-9][0-9]{0,14}';
const widRe = {
  broadcast: new RegExp('^(' + F20 + '$|^status$|^location$|^chat$)', 'i'),
  call: /^([0-9a-f]{18,32})$/i,
  pn: new RegExp('^(0$|^' + G + ')([.]0)?(?:[:]([0-9]{1,2}))?$'),
  group: new RegExp('^(' + G + '[-][1-9][0-9]{9}$|^' + F20 + ')$'),
  lid: new RegExp('^(' + P15 + ')([.]0)?(?:[:]([0-9]{1,2}))?$'),
  msgr: new RegExp('^(' + F20 + ')(?:[:]([1-9][0-9]{0,2}))?$'),
  newsletter: new RegExp('^(' + F20 + ')$'),
  bot: new RegExp('^(' + F20 + ')(?::(0))?$'),
  hosted: new RegExp('^(' + G + ')(?=:99$)'),
  hostedLid: new RegExp('^(' + P15 + ')(?=:99$)'),
};
const widDomains = [
  'broadcast',
  'call',
  'c.us',
  'g.us',
  'lid',
  'msgr',
  's.whatsapp.net',
  'newsletter',
  'bot',
];
type Parts = { serverPart: string; userPart?: string; devicePart?: string };
export function widParts(t: string): Parts | null {
  const n = t.match(/(.*)@(.*)/);
  if (n && n[2] === 'hosted') {
    const a = n[1]!.match(widRe.hosted);
    return a ? { serverPart: 'hosted', userPart: a[1]!, devicePart: '99' } : null;
  }
  if (n && n[2] === 'hosted.lid') {
    const a = n[1]!.match(widRe.hostedLid);
    return a ? { serverPart: 'hosted.lid', userPart: a[1]!, devicePart: '99' } : null;
  }
  if (!n) return t === 'call' || t === 's.whatsapp.net' ? { serverPart: t } : null;
  const domain = n[2]!;
  if (!widDomains.includes(domain)) return null;
  const re =
    domain === 'broadcast'
      ? widRe.broadcast
      : domain === 'call'
        ? widRe.call
        : domain === 'c.us' || domain === 's.whatsapp.net'
          ? widRe.pn
          : domain === 'g.us'
            ? widRe.group
            : domain === 'lid'
              ? widRe.lid
              : domain === 'msgr'
                ? widRe.msgr
                : domain === 'newsletter'
                  ? widRe.newsletter
                  : widRe.bot;
  const m = n[1]!.match(re);
  if (!m) return null;
  if (domain === 'c.us' || domain === 's.whatsapp.net' || domain === 'lid')
    return { serverPart: domain, userPart: m[1]!, devicePart: m[3] };
  if (domain === 'msgr') return { serverPart: 'lid', userPart: m[1]!, devicePart: m[2] };
  if (domain === 'bot') return { serverPart: 'bot', userPart: m[1]!, devicePart: m[2] };
  return { serverPart: domain, userPart: m[1]! };
}
export interface WidModel {
  user: string;
  server: string | undefined;
  device: number | null | undefined;
  serialized: string;
}
function constructWid(t: string): WidModel | null {
  if (t === 'call') return { user: 'call', server: undefined, device: null, serialized: 'call' };
  const parts = widParts(t);
  if (!parts) return null;
  const lowered = parts.serverPart.toLowerCase();
  const server = lowered === 's.whatsapp.net' ? 'c.us' : lowered;
  if (parts.userPart == null) return null;
  let device: number | undefined;
  if (parts.devicePart != null) {
    if (!['c.us', 'lid', 'hosted', 'hosted.lid', 'bot'].includes(server)) return null;
    const f = parseInt(parts.devicePart, 10);
    if (f) device = f;
  }
  const w: WidModel = {
    user: parts.userPart,
    server,
    device,
    serialized: parts.userPart + (device ? ':' + device : '') + '@' + server,
  };
  if (widIsHosted(w) && w.device !== 99) return null;
  return w;
}
const staticHosted = (t: string) => ['hosted', 'hosted.lid'].includes(t.split('@')[1] as string);
/** createWid without the cache: null means the original throws. */
export function createWid(t: string): WidModel | null {
  if (staticHosted(t)) {
    if (!(t.endsWith('@hosted') || t.endsWith('@hosted.lid'))) return null;
    return constructWid(t);
  }
  return constructWid(t.replace('@s.whatsapp.net', '@c.us'));
}
export const widIsHosted = (w: WidModel) =>
  w.server === 'hosted' || w.server === 'hosted.lid' || w.device === 99;
const widIsUser = (w: WidModel) =>
  ['c.us', 'lid', 'bot', 'hosted', 'hosted.lid'].includes(w.server as string);
const pnBotRe = /^1313555\d{4}$|^131655500\d{2}$/;
export function widFacets(w: WidModel): Row {
  const pnBot = w.server === 'c.us' && pnBotRe.test(w.user) && (w.device == null || w.device === 0);
  const fbidBot = w.server === 'bot' && (w.device == null || w.device === 0);
  return {
    user: widIsUser(w),
    lid: w.server === 'lid',
    hostedLid: w.server === 'hosted.lid',
    group: w.server === 'g.us',
    broadcast: w.server === 'broadcast',
    status: w.user.toLowerCase() === 'status' && w.server === 'broadcast',
    newsletter: w.server === 'newsletter',
    bot: pnBot || fbidBot,
    hosted: widIsHosted(w),
    psa: w.user === '0' && w.server === 'c.us',
    companion: w.device != null && w.device !== 0,
    groupCall: w.server === 'call',
  };
}
export const widJidServer = (w: WidModel) => (w.server === 'c.us' ? 's.whatsapp.net' : w.server);
export const widToJid = (w: WidModel) =>
  w.server === 'c.us'
    ? w.user + (w.device != null && w.device !== 0 ? ':' + w.device : '') + '@s.whatsapp.net'
    : w.serialized;
const widFormatFull = (w: WidModel) => w.user + '.0:' + (w.device || 0) + '@' + (w.server ?? '');
function createUserWid(user: string, server: string | undefined): WidModel | null {
  const n =
    user.endsWith('@c.us') ||
    user.endsWith('@s.whatsapp.net') ||
    user.endsWith('@lid') ||
    user.endsWith('@bot')
      ? user
      : user +
        '@' +
        (server == null || server === 'hosted' ? 'c.us' : server === 'hosted.lid' ? 'lid' : server);
  const w = createWid(n);
  return w && (w.device == null || w.device === 0) ? w : null;
}
export function asUserWid(w: WidModel): WidModel | null {
  if (!widIsUser(w)) return null;
  return w.device == null || w.device === 0 ? w : createUserWid(w.user, w.server);
}
export function sameAccount(a: WidModel, b: WidModel): boolean {
  if (a.device === 99 || b.device === 99) {
    const mapped =
      a.server === 'hosted'
        ? b.server === 'c.us'
        : a.server === 'hosted.lid'
          ? b.server === 'lid'
          : a.server === 'c.us'
            ? b.server === 'hosted'
            : a.server === 'lid'
              ? b.server === 'hosted.lid'
              : false;
    if (mapped) return a.user === b.user;
  }
  return a.server === b.server && a.user === b.user;
}
export function encodeWid(user: string, server: string, device: number | undefined) {
  if (device === undefined) return createUserWid(user, server);
  if (device === 99) {
    const t = user + ':99@' + (server.includes('lid') ? 'hosted.lid' : 'hosted');
    return createWid(t);
  }
  const w = createWid(user + ':' + device + '@' + server);
  return w && widIsUser(w) ? w : null;
}
/** WAWebWid.$1 / toString({forLog:true}) at 1054085650 with synthetic gate inputs. */
export function widLogString(
  w: WidModel,
  g: { gkx9092: boolean; gkx26258: boolean; jk7009: boolean },
) {
  const full = g.jk7009 ? g.gkx9092 : !g.gkx26258;
  let user = w.user;
  if (!full) {
    const split = w.user.split('-');
    user =
      w.server === 'g.us' && split.length === 2
        ? split[0]!.slice(-4) + '-' + split[1]
        : w.user.slice(-4);
  }
  return user + (w.device != null && w.device !== 0 ? ':' + w.device : '') + '@' + (w.server ?? '');
}

// ---------------------------------------------------------------------------------------------
// Authored model of WAJids grammar (WAJids.js:3, regex constants and Be/Oe/rt/ot).
const J = {
  group: /^([1-9][0-9]{0,19}|(?!10)[1-9][0-9]{4,19}-[1-9][0-9]{9})@g.us$/,
  interop: /^([1-9][0-9]{0,2}-[1-9][0-9]{0,14}(:[0])?)@interop$/,
  msgrDevice: /^([1-9][0-9]{0,19}(:[1-9][0-9]{0,2})?)@msgr$/,
  msgrUser: /^([1-9][0-9]{0,19})@msgr$/,
  msgrZero: /^([1-9][0-9]{0,19})(:0)?@msgr$/,
  newsletter: /^([1-9][0-9]{0,19})@newsletter$/,
  phoneDevice: /^(0|((?!10)[1-9][0-9]{4,19}(\.[0-9]{1,2})?(:[0-9]{1,2})))@s.whatsapp.net$/,
  phoneUser: /^(0|((?!10)[1-9][0-9]{4,19})(\.[0-9]{1,2})?)@s.whatsapp.net$/,
  lidUser: /^([1-9][0-9]{0,14})@lid$/,
  lidDevice: /^([1-9][0-9]{0,14}(:[0-9]{1,2})?)@lid$/,
  broadcast: /^(status|location|[1-9][0-9]{0,19})@broadcast$/,
  call: /^([0-9a-fA-F]{18,32})@call$/,
  hosted: /^(((?!10)[1-9][0-9]{4,19})):99@hosted$/,
  hostedLid: /^([1-9][0-9]{0,14}):99@hosted.lid$/,
  bot: /^[1-9][0-9]{0,19}(:0)?@bot$/,
};
export function jidType(e: string): { type: string; jid?: string } {
  if (e === 'call') return { type: 'call', jid: 'call' };
  if (e === 'status@broadcast') return { type: 'status', jid: e };
  if (J.phoneUser.test(e)) return { type: 'phoneUser', jid: e };
  if (J.interop.test(e)) return { type: 'interopUser', jid: e };
  if (J.msgrUser.test(e)) return { type: 'msgrUser', jid: e };
  if (J.msgrZero.test(e)) return { type: 'msgrUser', jid: e.slice(0, e.indexOf(':')) + '@msgr' };
  const order: [RegExp, string][] = [
    [J.phoneDevice, 'phoneDevice'],
    [J.interop, 'interopDevice'],
    [J.msgrDevice, 'msgrDevice'],
    [J.group, 'group'],
    [J.broadcast, 'broadcast'],
    [J.call, 'call'],
    [J.lidUser, 'lidUser'],
    [J.lidDevice, 'lidDevice'],
    [J.newsletter, 'newsletter'],
    [J.hosted, 'hosted'],
    [J.hostedLid, 'hostedLid'],
    [J.bot, 'bot'],
  ];
  for (const [re, type] of order) if (re.test(e)) return { type, jid: e };
  return { type: 'unknown' };
}
export const validateUserJid = (e: string): string | null =>
  J.phoneUser.test(e) ||
  J.interop.test(e) ||
  J.msgrUser.test(e) ||
  J.lidUser.test(e) ||
  J.bot.test(e)
    ? e
    : J.msgrZero.test(e)
      ? e.slice(0, e.indexOf(':')) + '@msgr'
      : null;
export const validateLidUserJid = (e: string) => (J.lidUser.test(e) ? e : null);
export const validateGroupJid = (e: string) => (J.group.test(e) ? e : null);
export function sanitizeJid(m: string) {
  const t = jidType(m);
  if (t.type === 'unknown') return m;
  if (t.type === 'status') return t.jid!;
  return t.jid!.replace(/^([^@]*)([^@][^@][^@][^@])@(.*)$/, '...$2@$3');
}
export const redactLine = (line: string) =>
  line.includes('@')
    ? line.replace(/([0-9a-zA-Z-:]+)@(g\.us|call|s\.whatsapp\.net|broadcast|msgr|lid)/g, (m) =>
        sanitizeJid(m),
      )
    : line;
export function parseMsgKey(t: string): Row | null {
  if (t === '') return null;
  const n = t.split('_');
  let participant: string | undefined;
  if (n.length === 4) {
    if (n[3] !== 'out' && n[3] !== 'in') participant = n[3];
  } else if (n.length === 5) participant = n[4];
  return {
    fromMe: n[0] === 'true',
    remote: opt(n[1]),
    id: opt(n[2]),
    participant: opt(participant),
  };
}

// ---------------------------------------------------------------------------------------------
// Authored binary-node grammar for incoming frames: raw BINARY_8 strings, JID_PAIR, AD_JID and
// LIST_8 only. Same independent byte grammar as contracts/critical-wire-jid.contract.ts.
export type AttrIn =
  { s: string } | { pair: [string | null, string] } | { ad: [number, number, string] };
export interface NodeIn {
  tag: string;
  attrs: [string, AttrIn][];
  content: null | NodeIn[] | Uint8Array;
}
const utf8 = (s: string) => new TextEncoder().encode(s);
function rawString(s: string): number[] {
  const b = utf8(s);
  if (b.length > 255) throw Error('authored-raw-string-bound');
  return [0xfc, b.length, ...b];
}
function encodeNode(n: NodeIn): number[] {
  const size = 1 + 2 * n.attrs.length + (n.content == null ? 0 : 1);
  const out = [0xf8, size, ...rawString(n.tag)];
  for (const [k, v] of n.attrs) {
    out.push(...rawString(k));
    if ('s' in v) out.push(...rawString(v.s));
    else if ('pair' in v)
      out.push(
        0xfa,
        ...(v.pair[0] === null ? [0x00] : rawString(v.pair[0])),
        ...rawString(v.pair[1]),
      );
    else out.push(0xf7, v.ad[0], v.ad[1], ...rawString(v.ad[2]));
  }
  if (n.content instanceof Uint8Array) out.push(0xfc, n.content.length, ...n.content);
  else if (n.content) {
    out.push(0xf8, n.content.length);
    for (const c of n.content) out.push(...encodeNode(c));
  }
  return out;
}
export const frameOf = (n: NodeIn) => Uint8Array.from([0x00, ...encodeNode(n)]);
const adServer: Record<number, string> = {
  0: 's.whatsapp.net',
  1: 'lid',
  128: 'hosted',
  129: 'hosted.lid',
};
export const attrText = (v: AttrIn) =>
  's' in v
    ? v.s
    : 'pair' in v
      ? v.pair[0] === null
        ? v.pair[1]
        : v.pair[0] + '@' + v.pair[1]
      : v.ad[2] + (v.ad[1] ? ':' + v.ad[1] : '') + '@' + (adServer[v.ad[0]] ?? 'lid');
const attrOf = (n: NodeIn, k: string) => {
  const hit = n.attrs.find((a) => a[0] === k);
  return hit ? attrText(hit[1]) : undefined;
};
/** WASmaxParseUtils.optionalChild: exactly-one child selection with the given tag. */
function oneChild(n: NodeIn, tag: string): NodeIn | 'none' | 'fail' {
  if (n.content instanceof Uint8Array) return 'fail';
  if (n.content == null) return 'none';
  const hits = n.content.filter((c) => c.tag === tag);
  return hits.length > 1 ? 'fail' : hits.length ? hits[0]! : 'none';
}
const enumDenyErrorNone: Record<string, string> = { deny: 'deny', error: 'error', none: 'none' };
const inheritedEnum = (v: string): Value | undefined => {
  if (Object.hasOwn(enumDenyErrorNone, v)) return enumDenyErrorNone[v]!;
  // A fresh plain object reproduces the source's {deny,error,none} literal lookup.
  const inherited = ({} as Record<string, unknown>)[v];
  return inherited == null ? undefined : { nonString: typeof inherited };
};
export function parseChatstate(n: NodeIn): Row | null {
  if (n.tag !== 'chatstate') return null;
  const test = oneChild(n, 'test');
  const internalTest =
    test === 'fail' || test === 'none' ? null : { config: opt(attrOf(test, 'config')) };
  const from = attrOf(n, 'from'),
    participant = attrOf(n, 'participant');
  let source: Row | null = null;
  const userFrom = from === undefined ? null : validateUserJid(from);
  const lidParticipant = participant === undefined ? null : validateLidUserJid(participant);
  if (userFrom && lidParticipant)
    source = { source: 'FromBot', from: userFrom, participant: lidParticipant };
  else if (userFrom) source = { source: 'FromUser', from: userFrom, participant: ABSENT };
  else {
    const g = from === undefined ? null : validateGroupJid(from);
    const p = participant === undefined ? null : validateUserJid(participant);
    if (g && p) source = { source: 'FromGroup', from: g, participant: p };
  }
  if (!source) return null;
  const composing = oneChild(n, 'composing');
  let state: Row | null = null;
  if (composing !== 'fail' && composing !== 'none') {
    const media = attrOf(composing, 'media');
    if (media === undefined || media === 'audio')
      state = {
        state: 'Composing',
        media: opt(media),
        status: media ? 'recording_audio' : 'typing',
      };
  }
  if (!state) {
    const paused = oneChild(n, 'paused');
    if (paused !== 'fail' && paused !== 'none')
      state = { state: 'Paused', media: ABSENT, status: 'idle' };
  }
  return state ? { ...source, ...state, internalTest } : null;
}
export function parsePresence(n: NodeIn): Row | null {
  if (n.tag !== 'presence') return null;
  const from = attrOf(n, 'from'),
    type = attrOf(n, 'type'),
    last = attrOf(n, 'last'),
    count = attrOf(n, 'count');
  const group = from === undefined ? null : validateGroupJid(from);
  const lid = from === undefined ? null : validateLidUserJid(from);
  if (group && count !== undefined) {
    const c = parseInt(count, 10);
    if (!Number.isNaN(c) && c >= 1 && c <= 1024)
      return { kind: 'GroupAvailable', from: group, count: c, type: ABSENT, last: ABSENT };
  }
  if (group && type === 'unavailable')
    return { kind: 'GroupUnavailable', from: group, count: ABSENT, type, last: ABSENT };
  if (lid && type === 'unavailable') {
    if (last === undefined)
      return { kind: 'LastSeenWithOtherValue', from: lid, count: ABSENT, type, last: ABSENT };
    const e = inheritedEnum(last);
    if (e !== undefined)
      return { kind: 'LastSeenWithOtherValue', from: lid, count: ABSENT, type, last: e };
    return { kind: 'UserUnavailable', from: lid, count: ABSENT, type, last };
  }
  if (lid && (type === undefined || type === 'available'))
    return { kind: 'Available', from: lid, count: ABSENT, type: opt(type), last: opt(last) };
  return null;
}
/** WAWap.JID text conversion (WAWap.js:365-387) for outgoing attributes; null means it throws. */
export function outgoingJidText(e: string): string | null {
  if (e === 's.whatsapp.net' || e === 'g.us' || e === 'call') return e;
  const [first, i] = e.split('@') as [string, string | undefined];
  let a = first,
    s: number | null = null;
  if (
    ['s.whatsapp.net', 'msgr', 'interop', 'lid', 'hosted', 'hosted.lid'].includes(i as string) &&
    a.indexOf(':') !== -1
  ) {
    const parts = a.split(':');
    a = parts[0]!;
    s = parseInt(parts[1]!, 10);
  }
  if (i === 'interop') {
    const [g, h] = a.split('-');
    return parseInt(g!, 10) + '-' + h + ':' + (s ?? 0) + '@interop';
  }
  if (i === 'msgr') return a + ':' + (s ?? 0) + '@msgr';
  let suffix = 's.whatsapp.net';
  if (i === 'lid') suffix = 'lid';
  else if (i === 'hosted') {
    if (s !== 99) return null;
    suffix = 'hosted';
  } else if (i === 'hosted.lid') {
    if (s !== 99) return null;
    suffix = 'hosted.lid';
  }
  return s != null && s !== 0 ? a + ':' + s + '@' + suffix : a + '@' + i;
}
type NodeOut = { tag: string; attrs: Value[]; content: Value };
export function chatstateRequest(to: string, args: Row): NodeOut | null {
  const jid = outgoingJidText(to);
  if (jid === null) return null;
  const attrs = [['to', jid, 'jid']];
  if (args.composing && typeof args.composing === 'object') {
    const audio = (args.composing as Row).audio === true;
    return {
      tag: 'chatstate',
      attrs,
      content: [
        { tag: 'composing', attrs: audio ? [['media', 'audio', 'string']] : [], content: null },
      ],
    };
  }
  if (args.paused === true)
    return { tag: 'chatstate', attrs, content: [{ tag: 'paused', attrs: [], content: null }] };
  return null;
}
export function presenceRequest(r: Row, bytes: (b: Uint8Array) => Value): NodeOut | null {
  if (r.kind === 'availability') {
    const attrs: Value[] = [];
    if (typeof r.type === 'string') attrs.push(['type', r.type, 'string']);
    if (typeof r.name === 'string') attrs.push(['name', r.name, 'string']);
    return { tag: 'presence', attrs, content: null };
  }
  const to = outgoingJidText(r.to as string);
  if (to === null) return null;
  const attrs: Value[] = [
    ['type', 'subscribe', 'string'],
    ['to', to, 'jid'],
  ];
  if (typeof r.name === 'string') attrs.push(['name', r.name, 'string']);
  if (typeof r.context === 'string') {
    const context = outgoingJidText(r.context);
    if (context === null) return null;
    attrs.push(['context', context, 'jid']);
  }
  let content: Value = null;
  if (r.tctoken && typeof r.tctoken === 'object') {
    const t = r.tctoken as Row;
    const token = Uint8Array.from(t.token as number[]);
    content = [
      {
        tag: 'tctoken',
        attrs: typeof t.t === 'number' ? [['t', String(t.t), 'string']] : [],
        content: bytes(token),
      },
    ];
  }
  return { tag: 'presence', attrs, content };
}

// ---------------------------------------------------------------------------------------------
// Deterministic generators (xorshift32, fixed seeds) and finite domains.
function xorshift(seed: number) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13;
    x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5;
    x >>>= 0;
    return x;
  };
}
export function fuzzStrings(seed: number, count: number, alphabet: string, maxLength: number) {
  const next = xorshift(seed),
    out: string[] = [];
  for (let i = 0; i < count; i++) {
    const length = next() % (maxLength + 1);
    let s = '';
    for (let j = 0; j < length; j++) s += alphabet[next() % alphabet.length];
    out.push(s);
  }
  return out;
}
const digitsOf = (length: number, first: string) =>
  length === 0 ? '' : first + '0123456789012345678901234567'.slice(1, length);
export const deviceStrings = [
  '',
  ...Array.from({ length: 10 }, (_, i) => ':' + i),
  ...Array.from({ length: 100 }, (_, i) => ':' + String(i).padStart(2, '0')),
  ':100',
  ':255',
  ':999',
  ':a',
  ': 1',
  ':-1',
  ':+1',
  '::1',
];
export const identityCorpus = [
  '12345@s.whatsapp.net',
  '12345@c.us',
  '12345:7@s.whatsapp.net',
  '12345:0@s.whatsapp.net',
  '12345:07@s.whatsapp.net',
  '12345:99@s.whatsapp.net',
  '12345.0:3@s.whatsapp.net',
  '0@s.whatsapp.net',
  '12345@lid',
  '12345:5@lid',
  '999999999999999@lid',
  '12345:99@hosted',
  '12345:99@hosted.lid',
  '12345-1600000000@g.us',
  '120363000000000000@g.us',
  '1700000000@broadcast',
  'status@broadcast',
  'STATUS@broadcast',
  'location@broadcast',
  '120363000000000001@newsletter',
  '1@bot',
  '1:0@bot',
  '13135550002@s.whatsapp.net',
  '13135550002:5@s.whatsapp.net',
  '0123456789abcdef01@call',
  'call',
  '123@msgr',
  '123:5@msgr',
];
export const rejectedCorpus = [
  '10123@s.whatsapp.net',
  '1234@s.whatsapp.net',
  '123456789012345678901@s.whatsapp.net',
  '01234@s.whatsapp.net',
  '12345:100@s.whatsapp.net',
  '12345.1:2@s.whatsapp.net',
  '12345@S.WHATSAPP.NET',
  '12345@C.US',
  '12345@example.invalid',
  '@s.whatsapp.net',
  '12345',
  '',
  's.whatsapp.net',
  '12345:5@hosted',
  '12345@hosted',
  '1234567890123456:99@hosted.lid',
  '12345-1600000000:1@g.us',
  '1:1@newsletter',
  '1:1@bot',
  '1234567890123456@lid',
  'a@12345@s.whatsapp.net',
  ' 12345@s.whatsapp.net',
  '12345@s.whatsapp.net ',
  '123:0@msgr',
  '12345:99@hosted@x',
  '0:1@s.whatsapp.net',
];
export const gateAssignments = Array.from({ length: 8 }, (_, i) => ({
  gkx9092: Boolean(i & 4),
  gkx26258: Boolean(i & 2),
  jk7009: Boolean(i & 1),
}));

// ---------------------------------------------------------------------------------------------
// Model evaluator: the complete expected observation value for one operation input. Exported for
// mutation controls only; real adapters never receive it.
export type Mutation =
  | 'none'
  | 'pn-lid-digit-equivalence'
  | 'keep-cus-server'
  | 'keep-zero-device'
  | 'lenient-validation'
  | 'hosted-not-normalized'
  | 'cache-off'
  | 'mask-always'
  | 'redact-all-domains'
  | 'presence-accepts-pn'
  | 'chatstate-media-any'
  | 'presence-order-swapped'
  | 'outgoing-keeps-zero-device'
  | 'msgkey-direction-participant';
const ok = (value: Value) => ({ status: 'ok', value });
const rejected = { status: 'operation-error', value: null };
export function evaluate(operation: string, input: Row, mutation: Mutation = 'none'): Value {
  const mk = (t: string) => {
    let w = createWid(t);
    if (!w && mutation === 'lenient-validation' && t.includes('@')) {
      const [user, server] = [t.slice(0, t.lastIndexOf('@')), t.slice(t.lastIndexOf('@') + 1)];
      const [u, d] = user.split(':');
      const device = d ? parseInt(d, 10) || undefined : undefined;
      w = { user: u!, server, device, serialized: t };
    }
    if (w && mutation === 'keep-cus-server' && t.endsWith('@c.us'))
      w = { ...w, server: 'c.us-alias' };
    if (w && mutation === 'keep-zero-device' && /:0+@/.test(t)) w = { ...w, device: 0 };
    return w;
  };
  const jidsIn = (input.jids ?? []) as string[];
  if (operation === addressingOperations.widParse)
    return {
      results: jidsIn.map((t) => {
        const w = mk(t);
        return w
          ? ok({ user: w.user, server: opt(widJidServer(w)), device: opt(w.device) })
          : rejected;
      }),
    };
  if (operation === addressingOperations.widCanonical)
    return {
      results: jidsIn.map((t) => {
        const w = mk(t);
        return w
          ? ok({ jid: widToJid(w), serialized: w.serialized, full: widFormatFull(w) })
          : rejected;
      }),
    };
  if (operation === addressingOperations.userNormalize)
    return {
      results: jidsIn.map((t) => {
        const w = mk(t);
        if (w && mutation === 'hosted-not-normalized' && widIsHosted(w))
          return ok(w.user + '@' + w.server);
        const u = w && asUserWid(w);
        return u ? ok(widToJid(u)) : rejected;
      }),
    };
  if (operation === addressingOperations.classify)
    return {
      results: jidsIn.map((t) => {
        const w = mk(t);
        return w ? ok(widFacets(w)) : rejected;
      }),
    };
  if (operation === addressingOperations.sameAccount)
    return {
      results: (input.pairs as [string, string][]).map(([x, y]) => {
        const a = mk(x),
          b = mk(y);
        if (!a || !b) return rejected;
        if (mutation === 'pn-lid-digit-equivalence') return ok(a.user === b.user);
        return ok(sameAccount(a, b));
      }),
    };
  if (operation === addressingOperations.jidEncode)
    return {
      results: (input.parts as Row[]).map((p) => {
        const device = typeof p.device === 'number' ? p.device : undefined;
        if (mutation === 'keep-zero-device' && device === 0)
          return ok(p.user + ':0@' + (p.server === 'c.us' ? 's.whatsapp.net' : p.server));
        const w = encodeWid(p.user as string, p.server as string, device);
        return w ? ok(widToJid(w)) : rejected;
      }),
    };
  if (operation === addressingOperations.jidValidate)
    return {
      results: jidsIn.map((t) => {
        const r = jidType(t);
        return ok({ type: r.type, jid: opt(r.jid) });
      }),
    };
  if (operation === addressingOperations.widIntern) {
    const cache = new Map<string, number>(),
      objects: { key: string; serialized: string | null }[] = [];
    const steps = input.steps as Row[];
    const results = steps.map((step, index) => {
      if (step.op === 'clear') {
        cache.clear();
        objects.push({ key: 'clear:' + index, serialized: null });
        return ok({ kind: 'cleared' });
      }
      const t = step.jid as string;
      const inherited = ['constructor', 'toString', 'hasOwnProperty', '__proto__'].includes(t);
      if (inherited) {
        const firstSame = objects.findIndex((o) => o.key === 'inherited:' + t);
        objects.push({ key: 'inherited:' + t, serialized: null });
        return ok({ kind: 'non-wid', sameAs: firstSame, equalsFirst: -1 });
      }
      let key: string | null = null;
      if (staticHosted(t)) {
        if (cache.has(t)) key = 'wid:' + cache.get(t);
        else {
          const w = createWid(t);
          if (!w) {
            objects.push({ key: 'error:' + index, serialized: null });
            return rejected;
          }
          if (mutation !== 'cache-off') cache.set(t, index);
          key = 'wid:' + index;
        }
      } else {
        const a = t.replace('@s.whatsapp.net', '@c.us');
        if (cache.has(t)) key = 'wid:' + cache.get(t);
        else if (cache.has(a)) key = 'wid:' + cache.get(a);
        else {
          const w = createWid(t);
          if (!w) {
            objects.push({ key: 'error:' + index, serialized: null });
            return rejected;
          }
          if (mutation !== 'cache-off') cache.set(a, index);
          key = 'wid:' + index;
        }
      }
      const serialized = createWid(t)!.serialized;
      const sameAs = objects.findIndex((o) => o.key === key);
      const equalsFirst = objects.findIndex((o) => o.serialized === serialized);
      objects.push({ key, serialized });
      return ok({ kind: 'wid', serialized, sameAs, equalsFirst });
    });
    return { results };
  }
  if (operation === addressingOperations.logString) {
    const g = input.syntheticGateAssignment as {
      gkx9092: boolean;
      gkx26258: boolean;
      jk7009: boolean;
    };
    return {
      results: jidsIn.map((t) => {
        const w = mk(t);
        if (!w) return rejected;
        return ok(
          widLogString(
            w,
            mutation === 'mask-always' ? { gkx9092: false, gkx26258: true, jk7009: false } : g,
          ),
        );
      }),
    };
  }
  if (operation === addressingOperations.logRedact)
    return {
      results: (input.lines as string[]).map((line) => {
        if (mutation === 'redact-all-domains')
          return ok(line.replace(/([0-9a-zA-Z-:.]+)@([a-z.]+)/g, (m) => sanitizeJid(m)));
        return ok(redactLine(line));
      }),
    };
  if (operation === addressingOperations.msgKeyParse)
    return {
      results: (input.keys as string[]).map((k) => {
        const r = parseMsgKey(k);
        if (r && mutation === 'msgkey-direction-participant') {
          const n = k.split('_');
          if (n.length === 4) r.participant = n[3]!;
        }
        return r ? ok(r) : rejected;
      }),
    };
  throw Error('model-operation:' + operation);
}
export function evaluateNodes(
  operation: string,
  nodes: NodeIn[],
  mutation: Mutation = 'none',
): Value {
  if (operation === addressingOperations.chatstateParse)
    return {
      results: nodes.map((n) => {
        let r = parseChatstate(n);
        if (!r && mutation === 'chatstate-media-any') {
          const c = oneChild(n, 'composing');
          if (c !== 'fail' && c !== 'none') {
            const stripped = { ...c, attrs: c.attrs.filter((a) => a[0] !== 'media') };
            r = parseChatstate({ ...n, content: [stripped] });
          }
        }
        return r ? ok(r) : rejected;
      }),
    };
  if (operation === addressingOperations.presenceParse)
    return {
      results: nodes.map((n) => {
        let candidate = n;
        if (mutation === 'presence-accepts-pn') {
          const from = attrOf(n, 'from');
          const pn = from && /^([1-9][0-9]*)@s\.whatsapp\.net$/.exec(from);
          if (pn)
            candidate = {
              ...n,
              attrs: n.attrs.map((a) =>
                a[0] === 'from' ? (['from', { s: pn[1] + '@lid' }] as [string, AttrIn]) : a,
              ),
            };
        }
        let r = parsePresence(candidate);
        if (r && mutation === 'presence-order-swapped' && r.kind === 'LastSeenWithOtherValue')
          r = { ...r, kind: 'UserUnavailable' };
        return r ? ok(r) : rejected;
      }),
    };
  throw Error('model-node-operation:' + operation);
}

// ---------------------------------------------------------------------------------------------
type Suite = {
  id: string;
  version: number;
  tests: { id: string; run(ctx: Context): Promise<void> }[];
};
const batches = <T>(items: T[], size = 256) => {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
};
const slug = (server: string) => server.replace(/\./g, '-');

export function addressingWidSuite({ contractTest }: API): Suite {
  const tests: Suite['tests'] = [];
  const add = (id: string, run: (ctx: Context) => Promise<void>) =>
    tests.push(contractTest('wa.identity/' + id + '@1', run));
  const modelCase = (id: string, operation: string, input: Row) =>
    add(id, async (ctx) =>
      ctx.assert.equal(await ctx.subject.invoke(operation, input), evaluate(operation, input)),
    );
  const literal = (id: string, operation: string, input: Row, expected: Value[]) =>
    add(id, async (ctx) =>
      ctx.assert.equal(await ctx.subject.invoke(operation, input), { results: expected }),
    );
  const P = (user: string, server: string, device: Value = ABSENT) => ok({ user, server, device });

  // Literal known answers (hand-computed from WAWebWidValidator/WAWebWid lines; not model output).
  literal('parse-pn-user', addressingOperations.widParse, { jids: ['12345@s.whatsapp.net'] }, [
    P('12345', 's.whatsapp.net'),
  ]);
  literal(
    'source-characterization-parse-cus-alias',
    addressingOperations.widParse,
    { jids: ['12345@c.us'] },
    [P('12345', 's.whatsapp.net')],
  );
  literal('parse-pn-device', addressingOperations.widParse, { jids: ['12345:7@s.whatsapp.net'] }, [
    P('12345', 's.whatsapp.net', 7),
  ]);
  literal(
    'source-characterization-parse-zero-device-elided',
    addressingOperations.widParse,
    {
      jids: ['12345:0@s.whatsapp.net', '12345:00@s.whatsapp.net', '12345:0@lid'],
    },
    [P('12345', 's.whatsapp.net'), P('12345', 's.whatsapp.net'), P('12345', 'lid')],
  );
  literal(
    'source-characterization-parse-leading-zero-device',
    addressingOperations.widParse,
    {
      jids: ['12345:07@s.whatsapp.net', '12345:09@lid'],
    },
    [P('12345', 's.whatsapp.net', 7), P('12345', 'lid', 9)],
  );
  literal(
    'source-characterization-parse-agent-zero-dropped',
    addressingOperations.widParse,
    {
      jids: ['12345.0:3@s.whatsapp.net', '12345.0@lid'],
    },
    [P('12345', 's.whatsapp.net', 3), P('12345', 'lid')],
  );
  literal('parse-psa', addressingOperations.widParse, { jids: ['0@s.whatsapp.net', '0@c.us'] }, [
    P('0', 's.whatsapp.net'),
    P('0', 's.whatsapp.net'),
  ]);
  literal(
    'parse-lid',
    addressingOperations.widParse,
    {
      jids: ['12345@lid', '12345:5@lid', '999999999999999@lid', '1@lid'],
    },
    [P('12345', 'lid'), P('12345', 'lid', 5), P('999999999999999', 'lid'), P('1', 'lid')],
  );
  literal(
    'parse-hosted',
    addressingOperations.widParse,
    {
      jids: ['12345:99@hosted', '12345:99@hosted.lid', '1:99@hosted.lid'],
    },
    [P('12345', 'hosted', 99), P('12345', 'hosted.lid', 99), P('1', 'hosted.lid', 99)],
  );
  literal(
    'source-characterization-parse-pn-device-99',
    addressingOperations.widParse,
    {
      jids: ['12345:99@s.whatsapp.net'],
    },
    [P('12345', 's.whatsapp.net', 99)],
  );
  literal(
    'parse-group',
    addressingOperations.widParse,
    {
      jids: ['12345-1600000000@g.us', '120363000000000000@g.us', '1@g.us'],
    },
    [P('12345-1600000000', 'g.us'), P('120363000000000000', 'g.us'), P('1', 'g.us')],
  );
  literal(
    'parse-broadcast-and-status',
    addressingOperations.widParse,
    {
      jids: ['1700000000@broadcast', 'status@broadcast', 'location@broadcast', 'chat@broadcast'],
    },
    [
      P('1700000000', 'broadcast'),
      P('status', 'broadcast'),
      P('location', 'broadcast'),
      P('chat', 'broadcast'),
    ],
  );
  literal(
    'source-characterization-parse-status-case-insensitive',
    addressingOperations.widParse,
    {
      jids: ['STATUS@broadcast', 'Status@broadcast', 'LOCATION@broadcast'],
    },
    [P('STATUS', 'broadcast'), P('Status', 'broadcast'), P('LOCATION', 'broadcast')],
  );
  literal(
    'parse-newsletter',
    addressingOperations.widParse,
    { jids: ['120363000000000001@newsletter'] },
    [P('120363000000000001', 'newsletter')],
  );
  literal('parse-bot', addressingOperations.widParse, { jids: ['1@bot', '1:0@bot'] }, [
    P('1', 'bot'),
    P('1', 'bot'),
  ]);
  literal(
    'source-characterization-parse-call',
    addressingOperations.widParse,
    {
      jids: ['call', '0123456789abcdef01@call', '0123456789ABCDEF01@call'],
    },
    [
      ok({ user: 'call', server: ABSENT, device: null }),
      P('0123456789abcdef01', 'call'),
      P('0123456789ABCDEF01', 'call'),
    ],
  );
  literal(
    'source-characterization-parse-msgr-mapped-to-lid',
    addressingOperations.widParse,
    {
      jids: ['123@msgr', '123:5@msgr'],
    },
    [P('123', 'lid'), P('123', 'lid', 5)],
  );
  literal(
    'source-characterization-reject-invalid',
    addressingOperations.widParse,
    { jids: rejectedCorpus },
    rejectedCorpus.map(() => rejected),
  );
  // Canonical serializations (WAWebWid.js toString/toJid/formatFull).
  literal(
    'canonical-forms',
    addressingOperations.widCanonical,
    {
      jids: [
        '12345@c.us',
        '12345:7@s.whatsapp.net',
        '12345@lid',
        '12345:99@hosted',
        '12345-1600000000@g.us',
      ],
    },
    [
      ok({ jid: '12345@s.whatsapp.net', serialized: '12345@c.us', full: '12345.0:0@c.us' }),
      ok({ jid: '12345:7@s.whatsapp.net', serialized: '12345:7@c.us', full: '12345.0:7@c.us' }),
      ok({ jid: '12345@lid', serialized: '12345@lid', full: '12345.0:0@lid' }),
      ok({ jid: '12345:99@hosted', serialized: '12345:99@hosted', full: '12345.0:99@hosted' }),
      ok({
        jid: '12345-1600000000@g.us',
        serialized: '12345-1600000000@g.us',
        full: '12345-1600000000.0:0@g.us',
      }),
    ],
  );
  literal(
    'source-characterization-canonical-call',
    addressingOperations.widCanonical,
    { jids: ['call'] },
    [ok({ jid: 'call', serialized: 'call', full: 'call.0:0@' })],
  );
  // User normalization.
  literal(
    'normalize-device-and-alias',
    addressingOperations.userNormalize,
    {
      jids: ['12345:7@s.whatsapp.net', '12345@c.us', '12345:5@lid', '1:0@bot', '0@s.whatsapp.net'],
    },
    [
      ok('12345@s.whatsapp.net'),
      ok('12345@s.whatsapp.net'),
      ok('12345@lid'),
      ok('1@bot'),
      ok('0@s.whatsapp.net'),
    ],
  );
  literal(
    'source-characterization-normalize-hosted-to-base-domain',
    addressingOperations.userNormalize,
    {
      jids: ['12345:99@hosted', '12345:99@hosted.lid', '12345:99@s.whatsapp.net'],
    },
    [ok('12345@s.whatsapp.net'), ok('12345@lid'), ok('12345@s.whatsapp.net')],
  );
  literal(
    'source-characterization-normalize-rejects-non-user',
    addressingOperations.userNormalize,
    {
      jids: [
        '12345-1600000000@g.us',
        'status@broadcast',
        '120363000000000001@newsletter',
        'call',
        '0123456789abcdef01@call',
      ],
    },
    [rejected, rejected, rejected, rejected, rejected],
  );
  // Same-account relation: PN and LID namespaces are disjoint even when the digits coincide.
  literal(
    'same-account-pn-lid-digits-not-equivalent',
    addressingOperations.sameAccount,
    {
      pairs: [
        ['12345@s.whatsapp.net', '12345@lid'],
        ['12345@lid', '12345@s.whatsapp.net'],
        ['12345:3@s.whatsapp.net', '12345:3@lid'],
      ],
      syntheticGateAssignment: { gkx9092: false, gkx26258: false, jk7009: false },
    },
    [ok(false), ok(false), ok(false)],
  );
  literal(
    'same-account-device-insensitive',
    addressingOperations.sameAccount,
    {
      pairs: [
        ['12345:1@s.whatsapp.net', '12345:2@s.whatsapp.net'],
        ['12345@s.whatsapp.net', '12345:9@s.whatsapp.net'],
        ['12345@c.us', '12345@s.whatsapp.net'],
        ['12345:1@lid', '12345@lid'],
      ],
      syntheticGateAssignment: { gkx9092: false, gkx26258: false, jk7009: false },
    },
    [ok(true), ok(true), ok(true), ok(true)],
  );
  literal(
    'same-account-cross-family-false',
    addressingOperations.sameAccount,
    {
      pairs: [
        ['12345@g.us', '12345@s.whatsapp.net'],
        ['12345@newsletter', '12345@lid'],
        ['12345@s.whatsapp.net', '12346@s.whatsapp.net'],
        ['1@bot', '1@lid'],
      ],
      syntheticGateAssignment: { gkx9092: false, gkx26258: false, jk7009: false },
    },
    [ok(false), ok(false), ok(false), ok(false)],
  );
  for (const g of gateAssignments)
    literal(
      `source-characterization-same-account-hosted-assignment-${Number(g.gkx9092)}${Number(g.gkx26258)}${Number(g.jk7009)}`,
      addressingOperations.sameAccount,
      {
        pairs: [
          ['12345:99@hosted', '12345@s.whatsapp.net'],
          ['12345@s.whatsapp.net', '12345:99@hosted'],
          ['12345:99@hosted.lid', '12345@lid'],
          ['12345:99@hosted', '12345@lid'],
          ['12345:99@hosted.lid', '12345@s.whatsapp.net'],
          ['12345:99@hosted', '12346@s.whatsapp.net'],
          ['12345:99@s.whatsapp.net', '12345:99@hosted'],
        ],
        syntheticGateAssignment: g,
      },
      [ok(true), ok(true), ok(true), ok(false), ok(false), ok(false), ok(true)],
    );
  // Facets.
  const facets = (over: Row) =>
    ok({
      user: false,
      lid: false,
      hostedLid: false,
      group: false,
      broadcast: false,
      status: false,
      newsletter: false,
      bot: false,
      hosted: false,
      psa: false,
      companion: false,
      groupCall: false,
      ...over,
    });
  literal(
    'classify-families',
    addressingOperations.classify,
    {
      jids: [
        '12345@s.whatsapp.net',
        '12345:7@s.whatsapp.net',
        '12345@lid',
        '12345:99@hosted',
        '12345:99@hosted.lid',
        '12345-1600000000@g.us',
        '1700000000@broadcast',
        'status@broadcast',
        '120363000000000001@newsletter',
        '1@bot',
        '0@s.whatsapp.net',
        '0123456789abcdef01@call',
      ],
    },
    [
      facets({ user: true }),
      facets({ user: true, companion: true }),
      facets({ user: true, lid: true }),
      facets({ user: true, hosted: true, companion: true }),
      facets({ user: true, hosted: true, hostedLid: true, companion: true }),
      facets({ group: true }),
      facets({ broadcast: true }),
      facets({ broadcast: true, status: true }),
      facets({ newsletter: true }),
      facets({ user: true, bot: true }),
      facets({ user: true, psa: true }),
      facets({ groupCall: true }),
    ],
  );
  literal(
    'source-characterization-classify-pn-bot-range',
    addressingOperations.classify,
    {
      jids: [
        '13135550002@s.whatsapp.net',
        '13135550002@c.us',
        '13135550002:5@s.whatsapp.net',
        '13165550099@s.whatsapp.net',
        '13135550002@lid',
      ],
    },
    [
      facets({ user: true, bot: true }),
      facets({ user: true, bot: true }),
      facets({ user: true, companion: true }),
      facets({ user: true, bot: true }),
      facets({ user: true, lid: true }),
    ],
  );
  literal(
    'source-characterization-classify-pn-device-99-hosted',
    addressingOperations.classify,
    {
      jids: ['12345:99@s.whatsapp.net', '12345:99@lid'],
    },
    [
      facets({ user: true, hosted: true, companion: true }),
      facets({ user: true, lid: true, hosted: true, companion: true }),
    ],
  );
  // Encoding user/server/device into a JID.
  literal(
    'encode-basic',
    addressingOperations.jidEncode,
    {
      parts: [
        { user: '12345', server: 's.whatsapp.net' },
        { user: '12345', server: 's.whatsapp.net', device: 3 },
        { user: '12345', server: 'lid', device: 3 },
        { user: '12345', server: 'c.us' },
        { user: '12345', server: 's.whatsapp.net', device: 0 },
      ],
    },
    [
      ok('12345@s.whatsapp.net'),
      ok('12345:3@s.whatsapp.net'),
      ok('12345:3@lid'),
      ok('12345@s.whatsapp.net'),
      ok('12345@s.whatsapp.net'),
    ],
  );
  literal(
    'source-characterization-encode-device-99-routes-hosted',
    addressingOperations.jidEncode,
    {
      parts: [
        { user: '12345', server: 's.whatsapp.net', device: 99 },
        { user: '12345', server: 'lid', device: 99 },
        { user: '12345', server: 'hosted' },
        { user: '12345', server: 'hosted.lid' },
      ],
    },
    [ok('12345:99@hosted'), ok('12345:99@hosted.lid'), ok('12345@s.whatsapp.net'), ok('12345@lid')],
  );
  literal(
    'source-characterization-encode-rejects',
    addressingOperations.jidEncode,
    {
      parts: [
        { user: '12345', server: 'g.us', device: 1 },
        { user: '12345', server: 's.whatsapp.net', device: 100 },
        { user: '1234', server: 's.whatsapp.net' },
        { user: '12345', server: 'newsletter', device: 2 },
      ],
    },
    [rejected, rejected, rejected, rejected],
  );
  // WAJids typed grammar: a second, distinct validator in the same client.
  const T = (type: string, jid?: string) => ok({ type, jid: jid === undefined ? ABSENT : jid });
  literal(
    'jid-validate-families',
    addressingOperations.jidValidate,
    {
      jids: [
        '12345@s.whatsapp.net',
        '12345:7@s.whatsapp.net',
        '12345@lid',
        '12345:7@lid',
        '12345:99@hosted',
        '12345:99@hosted.lid',
        '12345-1600000000@g.us',
        '1700000000@broadcast',
        'status@broadcast',
        '120363000000000001@newsletter',
        '1@bot',
        'call',
        '0123456789abcdef01@call',
        '1@msgr',
        '1:0@msgr',
        '1:5@msgr',
        '1-2@interop',
        '12345@c.us',
      ],
    },
    [
      T('phoneUser', '12345@s.whatsapp.net'),
      T('phoneDevice', '12345:7@s.whatsapp.net'),
      T('lidUser', '12345@lid'),
      T('lidDevice', '12345:7@lid'),
      T('hosted', '12345:99@hosted'),
      T('hostedLid', '12345:99@hosted.lid'),
      T('group', '12345-1600000000@g.us'),
      T('broadcast', '1700000000@broadcast'),
      T('status', 'status@broadcast'),
      T('newsletter', '120363000000000001@newsletter'),
      T('bot', '1@bot'),
      T('call', 'call'),
      T('call', '0123456789abcdef01@call'),
      T('msgrUser', '1@msgr'),
      T('msgrUser', '1@msgr'),
      T('msgrDevice', '1:5@msgr'),
      T('interopUser', '1-2@interop'),
      T('unknown'),
    ],
  );
  literal(
    'source-characterization-jid-validate-disagrees-with-wid',
    addressingOperations.jidValidate,
    {
      jids: [
        '12345.5@s.whatsapp.net',
        '12345@sXwhatsappYnet',
        '1@gXus',
        'STATUS@broadcast',
        '1-2:0@interop',
      ],
    },
    [
      T('phoneUser', '12345.5@s.whatsapp.net'),
      T('phoneUser', '12345@sXwhatsappYnet'),
      T('group', '1@gXus'),
      T('unknown'),
      T('interopUser', '1-2:0@interop'),
    ],
  );
  // Wid interning lifetime through the WAWebWidStore plain-object cache.
  const W = (serialized: string, sameAs: number, equalsFirst: number) =>
    ok({ kind: 'wid', serialized, sameAs, equalsFirst });
  literal(
    'intern-alias-shares-object',
    addressingOperations.widIntern,
    {
      steps: [
        { op: 'create', jid: '12345@s.whatsapp.net' },
        { op: 'create', jid: '12345@c.us' },
        { op: 'create', jid: '12345@s.whatsapp.net' },
      ],
    },
    [W('12345@c.us', -1, -1), W('12345@c.us', 0, 0), W('12345@c.us', 0, 0)],
  );
  literal(
    'source-characterization-intern-equal-not-identical',
    addressingOperations.widIntern,
    {
      steps: [
        { op: 'create', jid: '12345:0@c.us' },
        { op: 'create', jid: '12345@c.us' },
        { op: 'create', jid: '12345:00@s.whatsapp.net' },
      ],
    },
    [W('12345@c.us', -1, -1), W('12345@c.us', -1, 0), W('12345@c.us', -1, 0)],
  );
  literal(
    'intern-clear-replaces-object',
    addressingOperations.widIntern,
    {
      steps: [
        { op: 'create', jid: '12345@lid' },
        { op: 'clear' },
        { op: 'create', jid: '12345@lid' },
        { op: 'create', jid: '12345@lid' },
      ],
    },
    [W('12345@lid', -1, -1), ok({ kind: 'cleared' }), W('12345@lid', -1, 0), W('12345@lid', 2, 0)],
  );
  literal(
    'intern-rejection-not-cached',
    addressingOperations.widIntern,
    {
      steps: [
        { op: 'create', jid: '1234@s.whatsapp.net' },
        { op: 'create', jid: '1234@s.whatsapp.net' },
        { op: 'create', jid: '12345:99@hosted' },
        { op: 'create', jid: '12345:99@hosted' },
      ],
    },
    [rejected, rejected, W('12345:99@hosted', -1, -1), W('12345:99@hosted', 2, 2)],
  );
  literal(
    'source-characterization-intern-inherited-cache-keys',
    addressingOperations.widIntern,
    {
      steps: [
        { op: 'create', jid: 'constructor' },
        { op: 'create', jid: 'toString' },
        { op: 'create', jid: 'constructor' },
      ],
    },
    [
      ok({ kind: 'non-wid', sameAs: -1, equalsFirst: -1 }),
      ok({ kind: 'non-wid', sameAs: -1, equalsFirst: -1 }),
      ok({ kind: 'non-wid', sameAs: 0, equalsFirst: -1 }),
    ],
  );
  // Log masking (WAWebWid.$1, 1054085650 knob formula) under each synthetic assignment.
  const logJids = [
    '12345678@s.whatsapp.net',
    '12345678:7@s.whatsapp.net',
    '1234567@lid',
    '1234567890-1600000000@g.us',
    '12@lid',
    'call',
  ];
  for (const g of gateAssignments) {
    const full = g.jk7009 ? g.gkx9092 : !g.gkx26258;
    literal(
      `source-characterization-log-string-assignment-${Number(g.gkx9092)}${Number(g.gkx26258)}${Number(g.jk7009)}`,
      addressingOperations.logString,
      { jids: logJids, syntheticGateAssignment: g },
      full
        ? [
            ok('12345678@c.us'),
            ok('12345678:7@c.us'),
            ok('1234567@lid'),
            ok('1234567890-1600000000@g.us'),
            ok('12@lid'),
            ok('call@'),
          ]
        : [
            ok('5678@c.us'),
            ok('5678:7@c.us'),
            ok('4567@lid'),
            ok('7890-1600000000@g.us'),
            ok('12@lid'),
            ok('call@'),
          ],
    );
  }
  // Log redaction (WAJids.maybeSanitizeLogLineText).
  literal(
    'redact-log-lines',
    addressingOperations.logRedact,
    {
      lines: [
        'send to 12345678@s.whatsapp.net done',
        'lid 1234567:2@lid and group 1234567890-1600000000@g.us',
        'status@broadcast stays',
        'no identifiers here',
        'short 123@lid',
      ],
    },
    [
      ok('send to ...5678@s.whatsapp.net done'),
      ok('lid ...67:2@lid and group ...0000@g.us'),
      ok('status@broadcast stays'),
      ok('no identifiers here'),
      ok('short 123@lid'),
    ],
  );
  literal(
    'source-characterization-redaction-gaps',
    addressingOperations.logRedact,
    {
      lines: [
        'agent 12345678.0:3@s.whatsapp.net',
        'hosted 12345678:99@hosted',
        'newsletter 120363000000000001@newsletter',
        'bot 1234567@bot',
        'msgr 12345678:0@msgr',
      ],
    },
    [
      ok('agent 12345678.0:3@s.whatsapp.net'),
      ok('hosted 12345678:99@hosted'),
      ok('newsletter 120363000000000001@newsletter'),
      ok('bot 1234567@bot'),
      ok('msgr ...5678@msgr'),
    ],
  );
  // Message-key strings (WAWebParseMsgKeyString).
  const K = (fromMe: boolean, remote: Value, id: Value, participant: Value = ABSENT) =>
    ok({ fromMe, remote, id, participant });
  literal(
    'msg-key-parse',
    addressingOperations.msgKeyParse,
    {
      keys: [
        'true_12345@s.whatsapp.net_ABCDEF0123456789',
        'false_120363000000000000@g.us_ABCDEF0123456789_12345@lid',
        'false_12345@lid_ABCDEF0123456789_out',
        'false_12345@lid_ABCDEF0123456789_in',
        'true_12345@lid_ABCDEF0123456789_out_12346@lid',
      ],
    },
    [
      K(true, '12345@s.whatsapp.net', 'ABCDEF0123456789'),
      K(false, '120363000000000000@g.us', 'ABCDEF0123456789', '12345@lid'),
      K(false, '12345@lid', 'ABCDEF0123456789'),
      K(false, '12345@lid', 'ABCDEF0123456789'),
      K(true, '12345@lid', 'ABCDEF0123456789', '12346@lid'),
    ],
  );
  literal(
    'source-characterization-msg-key-loose-forms',
    addressingOperations.msgKeyParse,
    {
      keys: [
        '',
        'TRUE_12345@lid_ID',
        'true_12345@lid',
        'x',
        'true_a_b_c_d_e',
        'true_12345_1:2@s.whatsapp.net_ID',
      ],
    },
    [
      rejected,
      K(false, '12345@lid', 'ID'),
      K(true, '12345@lid', ABSENT),
      K(false, ABSENT, ABSENT),
      K(true, 'a', 'b'),
      K(true, '12345', '1:2@s.whatsapp.net', 'ID'),
    ],
  );

  // Generated exhaustive and boundary domains (expectations from the authored model).
  const deviceServers: [string, string][] = [
    ['s.whatsapp.net', '12345'],
    ['c.us', '12345'],
    ['lid', '12345'],
    ['bot', '1'],
    ['msgr', '123'],
    ['hosted', '12345'],
    ['hosted.lid', '12345'],
    ['g.us', '12345'],
    ['newsletter', '12345'],
    ['broadcast', '12345'],
  ];
  for (const [server, user] of deviceServers) {
    const jids = deviceStrings.map((d) => user + d + '@' + server);
    modelCase(`generated-device-domain-parse-${slug(server)}`, addressingOperations.widParse, {
      jids,
    });
    modelCase(
      `generated-device-domain-validate-${slug(server)}`,
      addressingOperations.jidValidate,
      {
        jids,
      },
    );
  }
  const lengthServers = ['s.whatsapp.net', 'lid', 'g.us', 'broadcast', 'newsletter', 'bot', 'msgr'];
  for (const server of lengthServers) {
    const jids: string[] = [];
    for (let length = 0; length <= 22; length++)
      for (const first of ['0', '1', '2', '9']) jids.push(digitsOf(length, first) + '@' + server);
    jids.push(
      '10' + '000' + '@' + server,
      '10' + '0000000' + '@' + server,
      '11' + '000' + '@' + server,
    );
    modelCase(`generated-user-length-parse-${slug(server)}`, addressingOperations.widParse, {
      jids,
    });
    modelCase(`generated-user-length-validate-${slug(server)}`, addressingOperations.jidValidate, {
      jids,
    });
  }
  for (const server of ['hosted', 'hosted.lid']) {
    const jids: string[] = [];
    for (let length = 0; length <= 22; length++)
      for (const first of ['0', '1', '2', '9'])
        jids.push(digitsOf(length, first) + ':99@' + server);
    modelCase(`generated-user-length-parse-${slug(server)}`, addressingOperations.widParse, {
      jids,
    });
  }
  const agentJids: string[] = [];
  for (const server of ['s.whatsapp.net', 'lid'])
    for (const agent of ['', '.0', '.1', '.00', '.01', '.9', '.10', '.99', '.100', '.a'])
      for (const device of ['', ':0', ':3', ':99'])
        agentJids.push('12345' + agent + device + '@' + server);
  modelCase('generated-agent-device-parse', addressingOperations.widParse, { jids: agentJids });
  modelCase('generated-agent-device-validate', addressingOperations.jidValidate, {
    jids: agentJids,
  });
  const fuzzAlphabet = '0123456789:.@-_ablsuwhtpdcgnoeAB';
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const jids = fuzzStrings(0x5eed0000 + seed, 256, fuzzAlphabet, 24);
    modelCase(`generated-fuzz-parse-seed-${seed}`, addressingOperations.widParse, { jids });
    modelCase(`generated-fuzz-validate-seed-${seed}`, addressingOperations.jidValidate, { jids });
  }
  const structured: string[] = [];
  for (const server of [
    's.whatsapp.net',
    'c.us',
    'lid',
    'g.us',
    'broadcast',
    'newsletter',
    'bot',
    'hosted',
    'hosted.lid',
    'msgr',
    'call',
    'interop',
  ])
    for (const user of [
      '12345',
      '1',
      '0',
      '12345-1600000000',
      'status',
      '123456789012345678',
      'abcdef0123456789ab',
    ])
      for (const device of ['', ':0', ':5', ':99']) structured.push(user + device + '@' + server);
  for (const [i, batch] of batches(structured).entries()) {
    modelCase(`generated-structured-canonical-${i}`, addressingOperations.widCanonical, {
      jids: batch,
    });
    modelCase(`generated-structured-normalize-${i}`, addressingOperations.userNormalize, {
      jids: batch,
    });
    modelCase(`generated-structured-classify-${i}`, addressingOperations.classify, { jids: batch });
  }
  modelCase('generated-corpus-classify', addressingOperations.classify, { jids: identityCorpus });
  modelCase('generated-corpus-canonical', addressingOperations.widCanonical, {
    jids: identityCorpus,
  });
  modelCase('generated-corpus-normalize', addressingOperations.userNormalize, {
    jids: identityCorpus,
  });
  const relation = identityCorpus.filter((t) => !t.includes(':99') && t !== 'call').slice(0, 16);
  const pairs = relation.flatMap((a) => relation.map((b) => [a, b] as [string, string]));
  modelCase('generated-same-account-relation-product', addressingOperations.sameAccount, {
    pairs,
    syntheticGateAssignment: { gkx9092: false, gkx26258: false, jk7009: false },
  });
  const hostedSet = [
    '12345:99@hosted',
    '12345:99@hosted.lid',
    '12345@s.whatsapp.net',
    '12345@lid',
    '12345:99@s.whatsapp.net',
    '12345:99@lid',
    '12346:99@hosted',
    '12345:3@s.whatsapp.net',
  ];
  const hostedPairs = hostedSet.flatMap((a) => hostedSet.map((b) => [a, b] as [string, string]));
  for (const g of gateAssignments)
    modelCase(
      `generated-same-account-hosted-product-assignment-${Number(g.gkx9092)}${Number(g.gkx26258)}${Number(g.jk7009)}`,
      addressingOperations.sameAccount,
      { pairs: hostedPairs, syntheticGateAssignment: g },
    );
  const encodeParts: Row[] = [];
  for (const user of ['12345', '1', '1234', '0'])
    for (const server of [
      's.whatsapp.net',
      'c.us',
      'lid',
      'g.us',
      'broadcast',
      'newsletter',
      'bot',
      'hosted',
      'hosted.lid',
      'msgr',
    ])
      for (const device of [undefined, 0, 1, 50, 98, 99, 100])
        encodeParts.push(device === undefined ? { user, server } : { user, server, device });
  for (const [i, batch] of batches(encodeParts).entries())
    modelCase(`generated-encode-product-${i}`, addressingOperations.jidEncode, { parts: batch });
  // Finite state-transition model of the cache: every ordered pair of steps over a small alphabet.
  const stepAlphabet: Row[] = [
    { op: 'create', jid: '12345@s.whatsapp.net' },
    { op: 'create', jid: '12345@c.us' },
    { op: 'create', jid: '12345:0@c.us' },
    { op: 'create', jid: '12345:99@hosted' },
    { op: 'create', jid: '1234@s.whatsapp.net' },
    { op: 'clear' },
  ];
  for (const [i, a] of stepAlphabet.entries())
    modelCase(`generated-intern-transitions-from-${i}`, addressingOperations.widIntern, {
      steps: stepAlphabet.flatMap((b) => [a, b, a]),
    });
  for (const g of gateAssignments)
    modelCase(
      `generated-log-string-corpus-assignment-${Number(g.gkx9092)}${Number(g.gkx26258)}${Number(g.jk7009)}`,
      addressingOperations.logString,
      { jids: identityCorpus, syntheticGateAssignment: g },
    );
  const redactLines = [
    ...identityCorpus.map((j) => 'id=' + j + ';'),
    ...fuzzStrings(0x7ed4c7, 160, '0123456789:.@- abglsuwhtpnecdo', 40),
  ];
  for (const [i, batch] of batches(redactLines, 128).entries())
    modelCase(`generated-redact-lines-${i}`, addressingOperations.logRedact, { lines: batch });
  const keyParts = ['true', 'false', 'TRUE', ''];
  const keys: string[] = [];
  for (const fromMe of keyParts)
    for (const remote of ['12345@lid', '120363000000000000@g.us', 'status@broadcast'])
      for (const tail of ['', '_out', '_in', '_12345@lid', '_out_12346@lid', '_a_b_c'])
        keys.push(fromMe + '_' + remote + '_ID0' + tail);
  modelCase('generated-msg-key-product', addressingOperations.msgKeyParse, { keys });
  return { id: 'wa.identity.wid-v1', version: 1, tests };
}

export function addressingPresenceSuite({ contractTest, bytes }: API): Suite {
  const tests: Suite['tests'] = [];
  const add = (id: string, run: (ctx: Context) => Promise<void>) =>
    tests.push(contractTest('wa.presence/' + id + '@1', run));
  const parseCase = (id: string, operation: string, nodes: NodeIn[]) =>
    add(id, async (ctx) =>
      ctx.assert.equal(
        await ctx.subject.invoke(operation, { frames: nodes.map((n) => bytes(frameOf(n))) }),
        evaluateNodes(operation, nodes),
      ),
    );
  const literalParse = (id: string, operation: string, nodes: NodeIn[], expected: Value[]) =>
    add(id, async (ctx) =>
      ctx.assert.equal(
        await ctx.subject.invoke(operation, { frames: nodes.map((n) => bytes(frameOf(n))) }),
        { results: expected },
      ),
    );
  const S = (s: string): AttrIn => ({ s });
  const node = (
    tag: string,
    attrs: [string, AttrIn][],
    content: NodeIn['content'] = null,
  ): NodeIn => ({
    tag,
    attrs,
    content,
  });
  const cs = (attrs: [string, AttrIn][], children: NodeIn[] | null | Uint8Array) =>
    node('chatstate', attrs, children);
  const composing = (media?: string) =>
    node('composing', media === undefined ? [] : [['media', S(media)]]);
  const paused = node('paused', []);
  const C = (
    source: string,
    from: string,
    participant: Value,
    state: string,
    media: Value,
    status: string,
    internalTest: Value = null,
  ) => ok({ source, from, participant, state, media, status, internalTest });

  literalParse(
    'chatstate-from-user',
    addressingOperations.chatstateParse,
    [
      cs([['from', S('12345@lid')]], [composing()]),
      cs([['from', S('12345@s.whatsapp.net')]], [composing('audio')]),
      cs([['from', S('12345@lid')]], [paused]),
    ],
    [
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing'),
      C('FromUser', '12345@s.whatsapp.net', ABSENT, 'Composing', 'audio', 'recording_audio'),
      C('FromUser', '12345@lid', ABSENT, 'Paused', ABSENT, 'idle'),
    ],
  );
  literalParse(
    'chatstate-from-group',
    addressingOperations.chatstateParse,
    [
      cs(
        [
          ['from', S('120363000000000000@g.us')],
          ['participant', S('12345@lid')],
        ],
        [composing()],
      ),
      cs(
        [
          ['from', { pair: ['120363000000000000', 'g.us'] }],
          ['participant', { pair: ['12345', 'lid'] }],
        ],
        [paused],
      ),
    ],
    [
      C('FromGroup', '120363000000000000@g.us', '12345@lid', 'Composing', ABSENT, 'typing'),
      C('FromGroup', '120363000000000000@g.us', '12345@lid', 'Paused', ABSENT, 'idle'),
    ],
  );
  literalParse(
    'source-characterization-chatstate-group-source',
    addressingOperations.chatstateParse,
    [
      cs(
        [
          ['from', S('120363000000000000@g.us')],
          ['participant', S('12345@s.whatsapp.net')],
        ],
        [composing()],
      ),
      cs([['from', S('120363000000000000@g.us')]], [composing()]),
    ],
    [
      C(
        'FromGroup',
        '120363000000000000@g.us',
        '12345@s.whatsapp.net',
        'Composing',
        ABSENT,
        'typing',
      ),
      rejected,
    ],
  );
  literalParse(
    'source-characterization-chatstate-bot-source',
    addressingOperations.chatstateParse,
    [
      cs(
        [
          ['from', S('1@bot')],
          ['participant', S('12345@lid')],
        ],
        [composing()],
      ),
      cs(
        [
          ['from', S('12345@s.whatsapp.net')],
          ['participant', S('12345@lid')],
        ],
        [paused],
      ),
      cs(
        [
          ['from', S('12345@s.whatsapp.net')],
          ['participant', S('12345@s.whatsapp.net')],
        ],
        [paused],
      ),
    ],
    [
      C('FromBot', '1@bot', '12345@lid', 'Composing', ABSENT, 'typing'),
      C('FromBot', '12345@s.whatsapp.net', '12345@lid', 'Paused', ABSENT, 'idle'),
      C('FromUser', '12345@s.whatsapp.net', ABSENT, 'Paused', ABSENT, 'idle'),
    ],
  );
  literalParse(
    'chatstate-jid-attribute-forms',
    addressingOperations.chatstateParse,
    [
      cs([['from', { pair: ['12345', 'lid'] }]], [composing()]),
      cs([['from', { ad: [1, 0, '12345'] }]], [composing()]),
      cs([['from', { ad: [0, 0, '12345'] }]], [paused]),
    ],
    [
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing'),
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing'),
      C('FromUser', '12345@s.whatsapp.net', ABSENT, 'Paused', ABSENT, 'idle'),
    ],
  );
  literalParse(
    'chatstate-rejects',
    addressingOperations.chatstateParse,
    [
      cs([['from', S('12345@lid')]], [composing('video')]),
      cs([['from', S('12345@lid')]], null),
      cs([['from', S('12345@lid')]], [composing(), composing()]),
      cs([['from', S('12345@lid')]], Uint8Array.from([1, 2])),
      cs([['from', S('12345:3@lid')]], [composing()]),
      cs([['from', S('status@broadcast')]], [composing()]),
      cs([], [composing()]),
      node('presence', [['from', S('12345@lid')]], [composing()]),
    ],
    Array.from({ length: 8 }, () => rejected),
  );
  literalParse(
    'source-characterization-chatstate-precedence',
    addressingOperations.chatstateParse,
    [
      cs([['from', S('12345@lid')]], [composing(), paused]),
      cs([['from', S('12345@lid')]], [paused, composing('audio')]),
      cs([['from', S('12345@lid')]], [composing(), composing(), paused]),
      cs([['from', S('12345@lid')]], [composing('video'), paused]),
      cs([['from', S('1:0@msgr')]], [paused]),
    ],
    [
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing'),
      C('FromUser', '12345@lid', ABSENT, 'Composing', 'audio', 'recording_audio'),
      C('FromUser', '12345@lid', ABSENT, 'Paused', ABSENT, 'idle'),
      C('FromUser', '12345@lid', ABSENT, 'Paused', ABSENT, 'idle'),
      C('FromUser', '1@msgr', ABSENT, 'Paused', ABSENT, 'idle'),
    ],
  );
  literalParse(
    'chatstate-internal-test-mixin',
    addressingOperations.chatstateParse,
    [
      cs([['from', S('12345@lid')]], [composing(), node('test', [['config', S('x')]])]),
      cs([['from', S('12345@lid')]], [composing(), node('test', [])]),
      cs([['from', S('12345@lid')]], [composing(), node('test', []), node('test', [])]),
    ],
    [
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing', { config: 'x' }),
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing', { config: ABSENT }),
      C('FromUser', '12345@lid', ABSENT, 'Composing', ABSENT, 'typing', null),
    ],
  );
  const Pr = (kind: string, from: string, over: Row = {}) =>
    ok({ kind, from, count: ABSENT, type: ABSENT, last: ABSENT, ...over });
  const pr = (attrs: [string, AttrIn][]) => node('presence', attrs);
  literalParse(
    'presence-user-available',
    addressingOperations.presenceParse,
    [
      pr([['from', S('12345@lid')]]),
      pr([
        ['from', S('12345@lid')],
        ['type', S('available')],
      ]),
      pr([
        ['from', S('12345@lid')],
        ['last', S('1700000000')],
      ]),
    ],
    [
      Pr('Available', '12345@lid'),
      Pr('Available', '12345@lid', { type: 'available' }),
      Pr('Available', '12345@lid', { last: '1700000000' }),
    ],
  );
  literalParse(
    'presence-user-unavailable',
    addressingOperations.presenceParse,
    [
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('1700000000')],
      ]),
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('deny')],
      ]),
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('error')],
      ]),
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('none')],
      ]),
    ],
    [
      Pr('UserUnavailable', '12345@lid', { type: 'unavailable', last: '1700000000' }),
      Pr('LastSeenWithOtherValue', '12345@lid', { type: 'unavailable', last: 'deny' }),
      Pr('LastSeenWithOtherValue', '12345@lid', { type: 'unavailable', last: 'error' }),
      Pr('LastSeenWithOtherValue', '12345@lid', { type: 'unavailable', last: 'none' }),
    ],
  );
  literalParse(
    'source-characterization-presence-unavailable-without-last',
    addressingOperations.presenceParse,
    [
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
      ]),
    ],
    [Pr('LastSeenWithOtherValue', '12345@lid', { type: 'unavailable' })],
  );
  literalParse(
    'presence-group',
    addressingOperations.presenceParse,
    [
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('5')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['type', S('unavailable')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('1')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('1024')],
      ]),
    ],
    [
      Pr('GroupAvailable', '120363000000000000@g.us', { count: 5 }),
      Pr('GroupUnavailable', '120363000000000000@g.us', { type: 'unavailable' }),
      Pr('GroupAvailable', '120363000000000000@g.us', { count: 1 }),
      Pr('GroupAvailable', '120363000000000000@g.us', { count: 1024 }),
    ],
  );
  literalParse(
    'source-characterization-presence-group-count-parse',
    addressingOperations.presenceParse,
    [
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('1025')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('0')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('12abc')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('0x10')],
        ['type', S('unavailable')],
      ]),
      pr([
        ['from', S('120363000000000000@g.us')],
        ['count', S('7')],
        ['type', S('unavailable')],
      ]),
    ],
    [
      rejected,
      rejected,
      Pr('GroupAvailable', '120363000000000000@g.us', { count: 12 }),
      Pr('GroupUnavailable', '120363000000000000@g.us', { type: 'unavailable' }),
      Pr('GroupAvailable', '120363000000000000@g.us', { count: 7 }),
    ],
  );
  literalParse(
    'source-characterization-presence-requires-lid-user',
    addressingOperations.presenceParse,
    [
      pr([['from', S('12345@s.whatsapp.net')]]),
      pr([
        ['from', S('12345@s.whatsapp.net')],
        ['type', S('unavailable')],
      ]),
      pr([['from', S('12345:3@lid')]]),
      pr([['from', S('1@bot')]]),
      pr([['from', S('12345:99@hosted.lid')]]),
    ],
    Array.from({ length: 5 }, () => rejected),
  );
  literalParse(
    'presence-rejects',
    addressingOperations.presenceParse,
    [
      pr([
        ['from', S('12345@lid')],
        ['type', S('composing')],
      ]),
      pr([]),
      node('chatstate', [['from', S('12345@lid')]]),
      pr([['from', S('120363000000000000@g.us')]]),
    ],
    Array.from({ length: 4 }, () => rejected),
  );
  literalParse(
    'source-characterization-presence-inherited-enum-keys',
    addressingOperations.presenceParse,
    [
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('constructor')],
      ]),
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('hasOwnProperty')],
      ]),
      pr([
        ['from', S('12345@lid')],
        ['type', S('unavailable')],
        ['last', S('__proto__')],
      ]),
    ],
    [
      Pr('LastSeenWithOtherValue', '12345@lid', {
        type: 'unavailable',
        last: { nonString: 'function' },
      }),
      Pr('LastSeenWithOtherValue', '12345@lid', {
        type: 'unavailable',
        last: { nonString: 'function' },
      }),
      Pr('LastSeenWithOtherValue', '12345@lid', {
        type: 'unavailable',
        last: { nonString: 'object' },
      }),
    ],
  );

  // Outgoing builders: exact node projection plus native encode/decode roundtrip.
  const N = (tag: string, attrs: Value[], content: Value = null): Value => ({
    tag,
    attrs,
    content,
  });
  const buildCase = (
    id: string,
    operation: string,
    requests: Row[],
    expected: (Value | null)[],
    roundtrip: boolean,
  ) =>
    add(id, async (ctx) => {
      const actual = (await ctx.subject.invoke(operation, { requests })) as { results?: Row[] };
      const rows = Array.isArray(actual?.results) ? actual.results : [];
      const want = expected.map((e) => (e === null ? rejected : ok(e)));
      ctx.assert.equal(
        rows.map((r) => ({
          status: r?.status ?? null,
          value: r?.status === 'ok' ? ((r.value as Row)?.node ?? null) : null,
        })),
        want,
      );
      if (roundtrip)
        ctx.assert.equal(
          rows.filter((r) => r?.status === 'ok').map((r) => (r.value as Row)?.roundtrip ?? null),
          expected.filter((e) => e !== null),
        );
    });
  const chat = (to: string, args: Row) => ({ to, args });
  buildCase(
    'chatstate-build-states',
    addressingOperations.chatstateBuild,
    [
      chat('12345@lid', { composing: { audio: false } }),
      chat('12345@lid', { composing: { audio: true } }),
      chat('12345@lid', { paused: true }),
      chat('120363000000000000@g.us', { composing: { audio: false } }),
    ],
    [
      N('chatstate', [['to', '12345@lid', 'jid']], [N('composing', [])]),
      N(
        'chatstate',
        [['to', '12345@lid', 'jid']],
        [N('composing', [['media', 'audio', 'string']])],
      ),
      N('chatstate', [['to', '12345@lid', 'jid']], [N('paused', [])]),
      N('chatstate', [['to', '120363000000000000@g.us', 'jid']], [N('composing', [])]),
    ],
    true,
  );
  buildCase(
    'source-characterization-chatstate-build-args',
    addressingOperations.chatstateBuild,
    [chat('12345@lid', {}), chat('12345@lid', { composing: { audio: true }, paused: true })],
    [
      null,
      N(
        'chatstate',
        [['to', '12345@lid', 'jid']],
        [N('composing', [['media', 'audio', 'string']])],
      ),
    ],
    false,
  );
  buildCase(
    'source-characterization-chatstate-build-recipient-conversion',
    addressingOperations.chatstateBuild,
    [
      chat('12345:0@s.whatsapp.net', { paused: true }),
      chat('12345:3@s.whatsapp.net', { paused: true }),
      chat('12345:99@hosted', { paused: true }),
      chat('12345:5@hosted', { paused: true }),
      chat('12345.0:3@s.whatsapp.net', { paused: true }),
      chat('s.whatsapp.net', { paused: true }),
    ],
    [
      N('chatstate', [['to', '12345@s.whatsapp.net', 'jid']], [N('paused', [])]),
      N('chatstate', [['to', '12345:3@s.whatsapp.net', 'jid']], [N('paused', [])]),
      N('chatstate', [['to', '12345:99@hosted', 'jid']], [N('paused', [])]),
      null,
      N('chatstate', [['to', '12345.0:3@s.whatsapp.net', 'jid']], [N('paused', [])]),
      N('chatstate', [['to', 's.whatsapp.net', 'jid']], [N('paused', [])]),
    ],
    false,
  );
  buildCase(
    'presence-build-availability',
    addressingOperations.presenceBuild,
    [
      { kind: 'availability', type: 'available' },
      { kind: 'availability', type: 'unavailable', name: 'Synthetic' },
      { kind: 'availability' },
      { kind: 'availability', name: '' },
    ],
    [
      N('presence', [['type', 'available', 'string']]),
      N('presence', [
        ['type', 'unavailable', 'string'],
        ['name', 'Synthetic', 'string'],
      ]),
      N('presence', []),
      N('presence', [['name', '', 'string']]),
    ],
    true,
  );
  buildCase(
    'presence-build-subscribe',
    addressingOperations.presenceBuild,
    [
      { kind: 'subscribe', to: '12345@lid' },
      { kind: 'subscribe', to: '12345@lid', name: 'Synthetic', context: '120363000000000000@g.us' },
      { kind: 'subscribe', to: '12345@lid', tctoken: { t: 1700000000, token: [1, 2, 3] } },
      { kind: 'subscribe', to: '12345@lid', tctoken: { token: [] } },
    ],
    [
      N('presence', [
        ['type', 'subscribe', 'string'],
        ['to', '12345@lid', 'jid'],
      ]),
      N('presence', [
        ['type', 'subscribe', 'string'],
        ['to', '12345@lid', 'jid'],
        ['name', 'Synthetic', 'string'],
        ['context', '120363000000000000@g.us', 'jid'],
      ]),
      N(
        'presence',
        [
          ['type', 'subscribe', 'string'],
          ['to', '12345@lid', 'jid'],
        ],
        [N('tctoken', [['t', '1700000000', 'string']], bytes(Uint8Array.from([1, 2, 3])))],
      ),
      N(
        'presence',
        [
          ['type', 'subscribe', 'string'],
          ['to', '12345@lid', 'jid'],
        ],
        [N('tctoken', [], bytes(new Uint8Array()))],
      ),
    ],
    true,
  );
  buildCase(
    'source-characterization-presence-build-subscribe-conversion',
    addressingOperations.presenceBuild,
    [
      { kind: 'subscribe', to: '12345:99@hosted.lid' },
      { kind: 'subscribe', to: '12345:7@hosted.lid' },
      { kind: 'subscribe', to: '12345:0@lid' },
    ],
    [
      N('presence', [
        ['type', 'subscribe', 'string'],
        ['to', '12345:99@hosted.lid', 'jid'],
      ]),
      null,
      N('presence', [
        ['type', 'subscribe', 'string'],
        ['to', '12345@lid', 'jid'],
      ]),
    ],
    false,
  );

  // Generated finite products for incoming parsers, sharded deterministically (256 per test).
  const fromFamilies: (AttrIn | null)[] = [
    null,
    S('12345@lid'),
    S('12345:3@lid'),
    S('12345@s.whatsapp.net'),
    S('12345:3@s.whatsapp.net'),
    S('120363000000000000@g.us'),
    S('12345-1600000000@g.us'),
    S('status@broadcast'),
    S('120363000000000001@newsletter'),
    S('1@bot'),
    S('1:0@msgr'),
    S('1-2@interop'),
    S('12345:99@hosted'),
    { pair: ['12345', 'lid'] },
    { ad: [1, 3, '12345'] },
    S('not a jid'),
  ];
  const optionalValues = (values: (string | null)[], key: string) =>
    values.map((v) => (v === null ? null : ([key, S(v)] as [string, AttrIn])));
  const types = optionalValues([null, 'available', 'unavailable', 'composing', ''], 'type');
  const lasts = optionalValues(
    [null, 'deny', 'error', 'none', '1700000000', '', 'constructor'],
    'last',
  );
  const counts = optionalValues([null, '0', '1', '1024', '1025', '5x'], 'count');
  const presenceNodes: NodeIn[] = [];
  for (const from of fromFamilies)
    for (const type of types)
      for (const last of lasts)
        for (const count of counts) {
          const attrs: [string, AttrIn][] = [];
          if (from) attrs.push(['from', from]);
          for (const a of [type, last, count]) if (a) attrs.push(a);
          presenceNodes.push(node('presence', attrs));
        }
  for (const [i, batch] of batches(presenceNodes).entries())
    parseCase(
      `generated-presence-product-shard-${String(i).padStart(2, '0')}`,
      addressingOperations.presenceParse,
      batch,
    );
  const participants: (AttrIn | null)[] = [
    null,
    S('12345@lid'),
    S('12345@s.whatsapp.net'),
    S('12345:3@lid'),
    S('1@bot'),
    S('120363000000000000@g.us'),
    { pair: ['12345', 'lid'] },
  ];
  const stateContents: NodeIn['content'][] = [
    [composing()],
    [composing('audio')],
    [composing('video')],
    [paused],
    [composing(), paused],
    [composing(), composing()],
    [paused, paused],
    null,
    Uint8Array.from([0]),
    [node('test', [])],
  ];
  const chatNodes: NodeIn[] = [];
  for (const from of fromFamilies)
    for (const participant of participants)
      for (const content of stateContents) {
        const attrs: [string, AttrIn][] = [];
        if (from) attrs.push(['from', from]);
        if (participant) attrs.push(['participant', participant]);
        chatNodes.push(cs(attrs, content));
      }
  for (const [i, batch] of batches(chatNodes).entries())
    parseCase(
      `generated-chatstate-product-shard-${String(i).padStart(2, '0')}`,
      addressingOperations.chatstateParse,
      batch,
    );
  // Recipient-conversion product for the outgoing builder (WAWap.JID characterization).
  const recipients: string[] = [];
  for (const server of [
    's.whatsapp.net',
    'lid',
    'hosted',
    'hosted.lid',
    'g.us',
    'msgr',
    'interop',
    'newsletter',
    'broadcast',
    'bot',
    'c.us',
  ])
    for (const device of ['', ':0', ':1', ':99', ':x'])
      recipients.push((server === 'interop' ? '1-12345' : '12345') + device + '@' + server);
  recipients.push('s.whatsapp.net', 'g.us', 'call', '12345');
  add('generated-chatstate-build-recipient-product', async (ctx) => {
    const requests = recipients.map((to) => chat(to, { paused: true }));
    const actual = (await ctx.subject.invoke(addressingOperations.chatstateBuild, {
      requests,
    })) as { results?: Row[] };
    const rows = Array.isArray(actual?.results) ? actual.results : [];
    ctx.assert.equal(
      rows.map((r) => ({
        status: r?.status ?? null,
        value: r?.status === 'ok' ? ((r.value as Row)?.node ?? null) : null,
      })),
      recipients.map((to) => {
        const n = chatstateRequest(to, { paused: true });
        return n ? ok(n as unknown as Value) : rejected;
      }),
    );
  });
  add('generated-presence-build-product', async (ctx) => {
    const requests: Row[] = [];
    for (const type of [undefined, 'available', 'unavailable', ''])
      for (const name of [undefined, 'Synthetic', ''])
        requests.push({
          kind: 'availability',
          ...(type === undefined ? {} : { type }),
          ...(name === undefined ? {} : { name }),
        });
    for (const to of ['12345@lid', '12345@s.whatsapp.net', '12345:99@hosted', '12345:3@hosted'])
      for (const context of [undefined, '120363000000000000@g.us'])
        for (const tctoken of [undefined, { t: 5, token: [9] }])
          requests.push({
            kind: 'subscribe',
            to,
            ...(context ? { context } : {}),
            ...(tctoken ? { tctoken } : {}),
          });
    const actual = (await ctx.subject.invoke(addressingOperations.presenceBuild, { requests })) as {
      results?: Row[];
    };
    const rows = Array.isArray(actual?.results) ? actual.results : [];
    ctx.assert.equal(
      rows.map((r) => ({
        status: r?.status ?? null,
        value: r?.status === 'ok' ? ((r.value as Row)?.node ?? null) : null,
      })),
      requests.map((r) => {
        const n = presenceRequest(r, bytes);
        return n ? ok(n as unknown as Value) : rejected;
      }),
    );
  });
  return { id: 'wa.identity.presence-chatstate-v1', version: 1, tests };
}
