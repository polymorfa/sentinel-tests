// Authored reference Subject for the messaging expansion contracts. It is an observation-only
// control written from the cited source reading with WebCrypto primitives (a separate API path
// from the contract's node:crypto oracle). It is not WhatsApp, not a library and not evidence
// of either; it exists to exercise the harness and the mutation controls. Library maintainers
// can copy its operation shapes when writing a native adapter.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Binding, Observation, Target } from '../../../support/conformance/protocol.ts';
import { BindingUnavailable } from '../../../support/conformance/protocol.ts';
import { bytes, readBytes, type Value } from '../../../support/conformance/values.ts';

export const referenceOperations = [
  'wa.message.use-case-labels@1',
  'wa.message.use-case-secret@1',
  'wa.message.addon-seal@1',
  'wa.message.addon-open@1',
  'wa.message.poll-vote.open@1',
  'wa.message.event-response.open@1',
  'wa.message.poll-option-hash@1',
  'wa.message.poll-vote.encode-selection@1',
  'wa.message.poll-vote.resolve@1',
  'wa.message.poll-vote.tally@1',
  'wa.message.unpad@1',
  'wa.message.pad-max16@1',
  'wa.message.ephemeral-duration-allowed@1',
  'wa.message.stanza-id-platform@1',
  'wa.message.receipt-ack@1',
  'wa.message.envelope-constants@1',
  'wa.message.mixin-receipt-type@1',
];

/** Explicit behavior switches used only by the mutation controls. */
export interface ReferenceMutation {
  framedInfo?: boolean;
  lowercaseLabel?: boolean;
  swapSenders?: boolean;
  ignoreAad?: boolean;
  truncatedTag?: boolean;
  strictPadding?: boolean;
  rejectZeroPad?: boolean;
  padSeventeen?: boolean;
  latestArrivalWins?: boolean;
  emptySelectionAsList?: boolean;
  unresolvedAlwaysPresent?: boolean;
  allowThirtyDays?: boolean;
  caseInsensitiveWebPrefix?: boolean;
  receiptStatusMapOnly?: boolean;
  defaultFillEventFields?: boolean;
  normalizeOptionNames?: boolean;
}

const subtle = globalThis.crypto.subtle;
/** Copies into an ArrayBuffer-backed view as WebCrypto's BufferSource type requires. */
const own = (b: Uint8Array): Uint8Array<ArrayBuffer> => new Uint8Array(b);
const enc = (s: string) => new TextEncoder().encode(s);
const cat = (...p: Uint8Array[]) => {
  const out = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
  let o = 0;
  for (const x of p) out.set(x, (o += x.length) - x.length);
  return out;
};
const hexOf = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
type Obj = Record<string, Value>;
const obj = (v: Value): Obj => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new TypeError('object input');
  return v as Obj;
};
const str = (v: Value) => {
  if (typeof v !== 'string') throw new TypeError('string input');
  return v;
};
const arr = (v: Value) => {
  if (!Array.isArray(v)) throw new TypeError('array input');
  return v;
};
const isAbsent = (v: Value) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && (v as Obj).$type === 'absent';

async function useCaseKey(c: Obj, m: ReferenceMutation) {
  const parent = str(c.parentSender),
    modifier = str(c.modificationSender);
  const label = m.lowercaseLabel ? str(c.label).toLowerCase() : str(c.label);
  const fields = [
    str(c.stanzaId),
    m.swapSenders ? modifier : parent,
    m.swapSenders ? parent : modifier,
    label,
  ];
  const info = m.framedInfo ? enc(fields.join('\u0000')) : cat(...fields.map(enc));
  const ikm = await subtle.importKey('raw', own(readBytes(c.messageSecret)), 'HKDF', false, [
    'deriveBits',
  ]);
  return new Uint8Array(
    await subtle.deriveBits(
      { name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(32), info: own(info) },
      ikm,
      256,
    ),
  );
}
async function gcm(
  mode: 'encrypt' | 'decrypt',
  key: Uint8Array,
  iv: Uint8Array,
  data: Uint8Array,
  aad: string | undefined,
  m: ReferenceMutation,
) {
  const k = await subtle.importKey('raw', own(key), 'AES-GCM', false, [mode]);
  const params: AesGcmParams = {
    name: 'AES-GCM',
    iv: own(iv),
    tagLength: m.truncatedTag ? 96 : 128,
  };
  if (aad !== undefined && !m.ignoreAad) params.additionalData = own(enc(aad));
  return new Uint8Array(await subtle[mode](params, k, own(data)));
}
const aadOf = (v: Value) => (isAbsent(v) ? undefined : str(v));
async function batch<T>(cases: Value, run: (c: Obj) => Promise<T>, fallback: T) {
  const out: T[] = [];
  for (const c of arr(cases)) {
    try {
      out.push(await run(obj(c)));
    } catch (e) {
      if (e instanceof TypeError && e.message.endsWith('input')) throw e;
      out.push(fallback);
    }
  }
  return out;
}
function readVarint(b: Uint8Array, at: { i: number }) {
  let v = 0n,
    shift = 0n;
  for (;;) {
    if (at.i >= b.length || shift > 63n) throw Error('varint');
    const x = b[at.i++]!;
    v |= BigInt(x & 127) << shift;
    if (!(x & 128)) return v;
    shift += 7n;
  }
}
function fields(b: Uint8Array) {
  const at = { i: 0 },
    out: { field: number; wire: number; value: bigint | Uint8Array }[] = [];
  while (at.i < b.length) {
    const tag = readVarint(b, at),
      field = Number(tag >> 3n),
      wire = Number(tag & 7n);
    if (field === 0) throw Error('field zero');
    if (wire === 0) out.push({ field, wire, value: readVarint(b, at) });
    else if (wire === 2) {
      const n = Number(readVarint(b, at));
      if (at.i + n > b.length) throw Error('truncated');
      out.push({ field, wire, value: b.slice(at.i, (at.i += n)) });
    } else if (wire === 1 || wire === 5) {
      const n = wire === 1 ? 8 : 4;
      if (at.i + n > b.length) throw Error('truncated');
      at.i += n;
    } else throw Error('wire type');
  }
  return out;
}
const sha = async (b: Uint8Array) => new Uint8Array(await subtle.digest('SHA-256', own(b)));
const optionsOf = (v: Value) =>
  arr(v).map((o) => {
    const x = obj(o);
    if (typeof x.localId !== 'number') throw new TypeError('localId input');
    return { name: str(x.name), localId: x.localId };
  });
async function optionMap(options: { name: string; localId: number }[], m: ReferenceMutation) {
  const byHash = new Map<string, number>(),
    byId = new Map<number, Uint8Array>();
  for (const o of options) {
    const hash = await sha(enc(m.normalizeOptionNames ? o.name.normalize('NFC') : o.name));
    byHash.set(hexOf(hash), o.localId);
    byId.set(o.localId, hash);
  }
  return { byHash, byId };
}
const ack: Record<string, number> = {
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
};
const receiptMap: Record<string, string> = {
  delivery: 'RECEIVED',
  read: 'READ',
  played: 'PLAYED',
  inactive: 'INACTIVE',
  'server-error': 'CONTENT_GONE',
  sender: 'RECEIVED',
  'read-self': 'READ',
  'played-self': 'PLAYED',
  peer_msg: 'PEER',
};
const mixin: Record<string, string> = {
  SenderType: 'sender',
  ReadType: 'read',
  InactiveType: 'inactive',
  ReadSelfType: 'read-self',
};
function platform(id: string, m: ReferenceMutation) {
  try {
    if (
      id.startsWith('3EB0') ||
      (m.caseInsensitiveWebPrefix && id.toUpperCase().startsWith('3EB0'))
    )
      return 'web';
    const bits = BigInt(id) & BigInt(31 << 17);
    return bits === 0n ? 'web' : bits === BigInt(1 << 17) ? 'mobile' : 'unknown';
  } catch {
    return 'error';
  }
}
const floatOf = (v: Value): number => {
  if (typeof v === 'number') return v;
  const t = obj(v);
  if (t.$type !== 'float64') throw new TypeError('number input');
  return { nan: NaN, infinity: Infinity, '-infinity': -Infinity, '-0': -0 }[str(t.value)] ?? NaN;
};

export async function referenceInvoke(
  operation: string,
  input: Value,
  m: ReferenceMutation = {},
): Promise<Value> {
  const i = obj(input);
  const rejected = { status: 'rejected' };
  switch (operation) {
    case 'wa.message.use-case-labels@1':
      return {
        labels: [
          ['POLL_VOTE', 'Poll Vote'],
          ['ENC_REACTION', 'Enc Reaction'],
          ['ENC_COMMENT', 'Enc Comment'],
          ['REPORT_TOKEN', 'Report Token'],
          ['EVENT_RESPONSE', 'Event Response'],
          ['EVENT_EDIT_ENCRYPTED', 'Event Edit'],
          ['POLL_EDIT_ENCRYPTED', 'Poll Edit'],
          ['POLL_ADD_OPTION', 'Poll Add Option'],
          ['MESSAGE_EDIT', 'Message Edit'],
        ].map(([name, value]) => ({ name: name!, value: value! })),
      };
    case 'wa.message.use-case-secret@1':
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => ({
            status: 'derived',
            secret: bytes(await useCaseKey(c, m)),
          }),
          rejected,
        ),
      };
    case 'wa.message.addon-seal@1':
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => ({
            status: 'sealed',
            ciphertext: bytes(
              await gcm(
                'encrypt',
                await useCaseKey(c, m),
                readBytes(c.iv),
                readBytes(c.plaintext),
                aadOf(c.aad!),
                m,
              ),
            ),
          }),
          rejected,
        ),
      };
    case 'wa.message.addon-open@1':
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => ({
            status: 'opened',
            plaintext: bytes(
              await gcm(
                'decrypt',
                await useCaseKey(c, m),
                readBytes(c.iv),
                readBytes(c.ciphertext),
                aadOf(c.aad!),
                m,
              ),
            ),
          }),
          rejected,
        ),
      };
    case 'wa.message.poll-vote.open@1':
    case 'wa.message.event-response.open@1': {
      const vote = operation === 'wa.message.poll-vote.open@1';
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => {
            const stanzaId = str(vote ? c.pollMsgId : c.eventMsgId),
              creator = str(vote ? c.pollCreatorJid : c.eventCreatorJid),
              sender = str(vote ? c.voterJid : c.responderJid);
            const key = await useCaseKey(
              {
                messageSecret: c.messageSecret!,
                stanzaId,
                parentSender: creator,
                modificationSender: sender,
                label: vote ? 'Poll Vote' : 'Event Response',
              },
              m,
            );
            const plain = await gcm(
              'decrypt',
              key,
              readBytes(c.encIv),
              readBytes(c.encPayload),
              `${stanzaId}\u0000${sender}`,
              m,
            );
            const f = fields(plain);
            if (vote)
              return {
                status: 'opened',
                selectedOptions: f
                  .filter((x) => x.field === 1 && x.wire === 2)
                  .map((x) => bytes(x.value as Uint8Array)),
              };
            const last = (n: number) =>
              f.filter((x) => x.field === n && x.wire === 0).at(-1)?.value as bigint | undefined;
            const int32 = (v: bigint | undefined): Value =>
              v === undefined
                ? m.defaultFillEventFields
                  ? 0
                  : { $type: 'absent' }
                : Number(BigInt.asIntN(32, v));
            const ts = last(2);
            return {
              status: 'opened',
              response: int32(last(1)),
              timestampMs:
                ts === undefined
                  ? m.defaultFillEventFields
                    ? { $type: 'int64', decimal: '0' }
                    : { $type: 'absent' }
                  : { $type: 'int64', decimal: String(BigInt.asIntN(64, ts)) },
              extraGuestCount: int32(last(3)),
            };
          },
          rejected,
        ),
      };
    }
    case 'wa.message.poll-option-hash@1':
      return {
        hashes: await Promise.all(
          arr(i.names!).map(async (n) =>
            bytes(await sha(enc(m.normalizeOptionNames ? str(n).normalize('NFC') : str(n)))),
          ),
        ),
      };
    case 'wa.message.poll-vote.encode-selection@1':
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => {
            const { byId } = await optionMap(optionsOf(c.options!), m);
            const ids = arr(c.selectedLocalIds!).map((x) => Number(x));
            if (ids.some((x) => !byId.has(x))) throw Error('unknown local id');
            return {
              status: 'encoded',
              selectedOptions:
                ids.length || m.emptySelectionAsList ? ids.map((x) => bytes(byId.get(x)!)) : null,
            };
          },
          rejected,
        ),
      };
    case 'wa.message.poll-vote.resolve@1':
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => {
            const { byHash } = await optionMap(optionsOf(c.options!), m);
            if (typeof c.senderTimestampMs !== 'number') throw Error('timestamp');
            const known: number[] = [],
              unknown: Value[] = [];
            for (const s of arr(c.selectedOptions!)) {
              const localId = byHash.get(hexOf(readBytes(s)));
              if (localId === undefined) unknown.push(s);
              else known.push(localId);
            }
            if (unknown.length && c.allowUnresolved !== true) throw Error('unresolved');
            return {
              status: 'resolved',
              selectedOptionLocalIds: known,
              unresolvedOptionHashes:
                unknown.length || m.unresolvedAlwaysPresent ? unknown : { $type: 'absent' },
              senderTimestampMs: c.senderTimestampMs,
            };
          },
          rejected,
        ),
      };
    case 'wa.message.poll-vote.tally@1': {
      const results: Value[] = [];
      for (const s of arr(i.scenarios!)) {
        const scenario = obj(s);
        const names = arr(scenario.options!).map(str);
        const { byHash } = await optionMap(
          names.map((name, localId) => ({ name, localId })),
          m,
        );
        const latest = new Map<string, Obj>();
        for (const u of arr(scenario.updates!)) {
          const update = obj(u),
            voter = str(update.voter),
            stored = latest.get(voter);
          if (
            !m.latestArrivalWins &&
            stored &&
            Number(stored.senderTimestampMs) > Number(update.senderTimestampMs)
          )
            continue;
          latest.delete(voter);
          latest.set(voter, update);
        }
        const groups = names.map((name) => ({ name, voters: [] as string[] }));
        for (const [voter, update] of latest)
          for (const sel of arr(update.selectedOptions!)) {
            const localId = byHash.get(hexOf(readBytes(sel)));
            if (localId !== undefined) groups[localId]!.voters.push(voter);
          }
        results.push({ groups });
      }
      return { results };
    }
    case 'wa.message.unpad@1':
      return {
        results: await batch(
          i.cases!,
          async (c): Promise<Value> => {
            const p = readBytes(c.plaintext);
            if (!p.length) throw Error('empty');
            const n = p[p.length - 1]!;
            if (n > p.length || (m.rejectZeroPad && n === 0)) throw Error('pad');
            if (m.strictPadding && p.slice(p.length - n).some((x) => x !== n))
              throw Error('strict');
            return { status: 'unpadded', message: bytes(p.slice(0, p.length - n)) };
          },
          rejected,
        ),
      };
    case 'wa.message.pad-max16@1':
      return {
        padded: arr(i.messages!).map((x) => {
          const msg = readBytes(x);
          const r = new Uint8Array(1);
          globalThis.crypto.getRandomValues(r);
          const n = m.padSeventeen ? 17 : (r[0]! & 15) + 1;
          return bytes(cat(msg, new Uint8Array(n).fill(n)));
        }),
      };
    case 'wa.message.ephemeral-duration-allowed@1':
      return {
        allowed: arr(i.durations!).map((d) => {
          const t = floatOf(d);
          const list = m.allowThirtyDays
            ? [86400, 604800, 7776000, 2592000]
            : [86400, 604800, 7776000];
          return t < 0 ? false : t === 0 ? true : list.includes(t);
        }),
      };
    case 'wa.message.stanza-id-platform@1':
      return { platforms: arr(i.ids!).map((x) => platform(str(x), m)) };
    case 'wa.message.receipt-ack@1':
      return {
        acks: arr(i.receipts!).map((r): Value => {
          const receipt = obj(r);
          if (m.receiptStatusMapOnly) {
            // Library-shaped control: type-only lookup through an ordinary object.
            if (isAbsent(receipt.type!)) return 'RECEIVED';
            const table: Record<string, string> = {
              sender: 'SENT',
              played: 'PLAYED',
              read: 'READ',
              'read-self': 'READ',
            };
            const v = table[str(receipt.type!)];
            return v === undefined
              ? { $type: 'absent' }
              : typeof v === 'string'
                ? v
                : { nonEnum: typeof v };
          }
          let level = isAbsent(receipt.type!)
            ? 'RECEIVED'
            : Object.hasOwn(receiptMap, str(receipt.type!))
              ? receiptMap[str(receipt.type!)]!
              : 'RECEIVED';
          if (!isAbsent(receipt.error!)) {
            const e = obj(receipt.error!);
            if (e.reason === 'lid' && e.type === 'feature-incapable') level = 'SENT';
          }
          return level;
        }),
      };
    case 'wa.message.envelope-constants@1':
      return {
        ack,
        editAttribute: {
          NONE: -1,
          MESSAGE_EDIT: 1,
          PIN_IN_CHAT: 2,
          NEWSLETTER_MSG_EDIT: 3,
          SENDER_REVOKE: 7,
          ADMIN_REVOKE: 8,
        },
        receiptType: {
          SENDER: 'sender',
          DELIVERY: 'delivery',
          READ: 'read',
          PLAYED: 'played',
          INACTIVE: 'inactive',
          READ_SELF: 'read-self',
          PLAYED_SELF: 'played-self',
        },
      };
    case 'wa.message.mixin-receipt-type@1':
      return {
        types: arr(i.names!).map((n): Value => {
          const v = (mixin as Record<string, unknown>)[str(n)];
          return v === undefined
            ? { $type: 'absent' }
            : typeof v === 'string'
              ? v
              : { nonString: typeof v };
        }),
      };
  }
  throw new BindingUnavailable('reference-operation-not-declared');
}

const bindingSha256 = createHash('sha256')
  .update(readFileSync(new URL(import.meta.url)))
  .digest('hex');
export function referenceBinding(
  m: ReferenceMutation = {},
  operations: string[] = referenceOperations,
): Binding {
  const target: Target = {
    id: Object.keys(m).length
      ? 'authored-mutant:' + Object.keys(m).sort().join('+')
      : 'authored-reference',
    kind: 'authored-fixture',
    pin: 'sentinel-tests/messaging-reference-v1',
    bindingSha256,
    operations,
    limitations: [
      'Authored control from the cited source reading; not WhatsApp, not a library and not qualification evidence.',
    ],
  };
  return {
    target,
    async invoke(operation, input): Promise<Observation> {
      if (!operations.includes(operation))
        throw new BindingUnavailable('reference-operation-not-declared');
      return {
        value: await referenceInvoke(operation, input, m),
        evidence: { kind: 'authored-reference', mutation: Object.keys(m).sort() },
      };
    },
  };
}
