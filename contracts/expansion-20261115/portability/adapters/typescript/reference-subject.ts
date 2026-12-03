// Authored TypeScript reference Subject: an adapter-authoring example and mutation-control host.
// It is kind `authored-fixture`: it implements no WhatsApp or library behavior. Library adapters
// replace each handler with calls into their real native API and keep the same observation shapes.
import { createHash, createPrivateKey, createPublicKey, diffieHellman } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { subjectServer, type Binding } from '../../../../../support/conformance/protocol.ts';
import type { Value } from '../../../../../support/conformance/values.ts';

export type Quirk =
  | 'absent-as-null'
  | 'negative-zero-as-zero'
  | 'uint64-through-double'
  | 'int64-as-unsigned'
  | 'utf16-key-order'
  | 'empty-bytes-as-null'
  | 'nfc-strings'
  | 'drop-nul'
  | 'store-empty-as-delete'
  | 'store-reopen-forgets'
  | 'store-case-folds-address'
  | 'store-colon-to-dash'
  | 'store-shared-between-scenarios'
  | 'node-content-carryover'
  | 'node-error-poisons-session'
  | 'x25519-pads-short-keys'
  | 'budget-63';
export const referenceOperations = [
  'portability.value-shape@1',
  'portability.provenance@1',
  'library.signal-session-store.sequence@1',
  'wa.node.encode@1',
  'wa.node.decode@1',
  'wa.crypto.x25519-public@1',
  'wa.crypto.x25519-agreement@1',
];
const sourceSha256 = createHash('sha256')
  .update(readFileSync(new URL(import.meta.url)))
  .digest('hex');

class OperationRejected extends Error {}
type Plain = { [key: string]: Value };
const isPlain = (value: Value): value is Plain =>
  !!value && typeof value === 'object' && !Array.isArray(value);
const field = (value: Value, key: string) => {
  if (!isPlain(value) || !Object.hasOwn(value, key)) throw TypeError(`missing ${key}`);
  return value[key]!;
};
const toBytes = (value: Value) => {
  if (!isPlain(value) || value.$type !== 'bytes') throw TypeError('expected bytes');
  return new Uint8Array(Buffer.from(String(value.base64), 'base64'));
};
const pack = (value: Uint8Array): Value => ({
  $type: 'bytes',
  base64: Buffer.from(value).toString('base64'),
});

/** Manual UTF-8 so this reference differs in method from the contract's TextEncoder oracle. */
function utf8(text: string) {
  const out: number[] = [];
  let scalars = 0;
  for (const char of text) {
    const cp = char.codePointAt(0)!;
    scalars++;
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
  return { bytes: Uint8Array.from(out), scalars };
}
function bits(value: number): Value {
  const cell = new Float64Array([value]);
  return { $type: 'uint64', decimal: new BigUint64Array(cell.buffer)[0]!.toString() };
}
function shape(value: Value, quirks: Set<Quirk>): Value {
  if (value === null) return { kind: 'null' };
  if (typeof value === 'boolean') return { kind: 'boolean', value };
  if (typeof value === 'string') {
    let text = quirks.has('nfc-strings') ? value.normalize('NFC') : value;
    if (quirks.has('drop-nul')) text = text.replaceAll('\u0000', '');
    const encoded = utf8(text);
    return { kind: 'string', utf8: pack(encoded.bytes), scalars: encoded.scalars };
  }
  if (typeof value === 'number') return { kind: 'number', bits: bits(value) };
  if (Array.isArray(value)) return { kind: 'array', items: value.map((v) => shape(v, quirks)) };
  if (Object.hasOwn(value, '$type')) {
    const tag = value.$type;
    if (tag === 'absent')
      return quirks.has('absent-as-null') ? { kind: 'null' } : { kind: 'absent' };
    if (tag === 'bytes') {
      const data = toBytes(value);
      if (!data.length && quirks.has('empty-bytes-as-null')) return { kind: 'null' };
      const hash = new Bun.CryptoHasher('sha256').update(data).digest();
      return { kind: 'bytes', length: data.length, sha256: pack(new Uint8Array(hash)) };
    }
    if (tag === 'int64' || tag === 'uint64') {
      const view = new DataView(new ArrayBuffer(8));
      const decimal = BigInt(String(value.decimal));
      if (tag === 'int64')
        if (quirks.has('int64-as-unsigned')) view.setBigUint64(0, BigInt.asUintN(63, decimal));
        else view.setBigInt64(0, decimal);
      else if (quirks.has('uint64-through-double'))
        view.setBigUint64(0, BigInt.asUintN(64, BigInt(Number(decimal))));
      else view.setBigUint64(0, decimal);
      return { kind: tag, bigEndian: pack(new Uint8Array(view.buffer)) };
    }
    if (tag === 'float64') {
      const name = String(value.value);
      if (name === 'nan') return { kind: 'float64', class: 'nan' };
      const native =
        name === 'infinity'
          ? Infinity
          : name === '-infinity'
            ? -Infinity
            : quirks.has('negative-zero-as-zero')
              ? 0
              : -0;
      return { kind: 'float64', class: name, bits: bits(native) };
    }
    throw TypeError('unknown tag');
  }
  const keys = Object.keys(value);
  keys.sort(
    quirks.has('utf16-key-order')
      ? (a, b) => (a < b ? -1 : a > b ? 1 : 0)
      : (a, b) => Buffer.compare(Buffer.from(a, 'utf8'), Buffer.from(b, 'utf8')),
  );
  return {
    kind: 'object',
    entries: keys.map((key) => ({ key: pack(utf8(key).bytes), value: shape(value[key]!, quirks) })),
  };
}

/** Durable authored store: write-through files named by hex(UTF-8 address); reopen reloads. */
class FileStore {
  private map = new Map<string, Uint8Array>();
  constructor(
    private readonly directory: string,
    private readonly quirks: Set<Quirk>,
  ) {}
  private key(address: string) {
    let a = address;
    if (this.quirks.has('store-case-folds-address')) a = a.toLowerCase();
    if (this.quirks.has('store-colon-to-dash')) a = a.replaceAll(':', '-');
    return Buffer.from(a, 'utf8').toString('hex') || 'empty';
  }
  async open() {
    this.map = new Map();
    if (this.quirks.has('store-reopen-forgets')) return;
    for (const name of await readdir(this.directory))
      if (name.endsWith('.record'))
        this.map.set(name.slice(0, -7), new Uint8Array(await readFile(join(this.directory, name))));
  }
  close() {
    this.map.clear();
  }
  async put(address: string, record: Uint8Array) {
    if (!record.length && this.quirks.has('store-empty-as-delete')) return this.delete(address);
    const key = this.key(address),
      file = join(this.directory, key + '.record');
    await writeFile(file + '.tmp', record);
    await rename(file + '.tmp', file);
    this.map.set(key, record);
  }
  get(address: string) {
    return this.map.get(this.key(address));
  }
  async delete(address: string) {
    const key = this.key(address);
    this.map.delete(key);
    await rm(join(this.directory, key + '.record'), { force: true });
  }
}

function rawFrame(n: number) {
  return n < 256 ? [252, n] : [253, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
}
/** Raw-only WAP subset: every string is a raw binary string. Not a WhatsApp implementation. */
function encodeRaw(input: Value) {
  const node = field(input, 'node');
  const tag = String(field(node, 'tag'));
  const attrs = field(node, 'attrs') as Value[];
  const content = field(node, 'content');
  const items: number[] = [];
  const string = (s: string) => {
    const b = utf8(s).bytes;
    items.push(...rawFrame(b.length), ...b);
  };
  string(tag);
  for (const pair of attrs) {
    const [k, v] = pair as [string, string];
    string(k);
    string(v);
  }
  if (content !== null) {
    const b = toBytes(content);
    items.push(...rawFrame(b.length), ...b);
  }
  return Uint8Array.from([0, 248, 1 + attrs.length * 2 + (content === null ? 0 : 1), ...items]);
}
function decodeRaw(data: Uint8Array): Value {
  let i = 0;
  const need = (n: number) => {
    if (i + n > data.length) throw new OperationRejected('truncated frame');
  };
  const readBinary = () => {
    need(1);
    const t = data[i++]!;
    let n: number;
    if (t === 252) {
      need(1);
      n = data[i++]!;
    } else if (t === 253) {
      need(3);
      n = (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;
      i += 3;
    } else throw new OperationRejected('unsupported string type ' + t);
    need(n);
    const out = data.slice(i, i + n);
    i += n;
    return out;
  };
  need(3);
  if (data[i++] !== 0) throw new OperationRejected('compressed or flagged frame');
  if (data[i++] !== 248) throw new OperationRejected('unsupported list type');
  const size = data[i++]!;
  if (size < 1 || size > 4) throw new OperationRejected('unsupported list size');
  const text = (b: Uint8Array) => new TextDecoder('utf-8', { fatal: true }).decode(b);
  const tag = text(readBinary());
  const attrs: Value[] = [];
  const pairs = Math.floor((size - 1) / 2);
  for (let p = 0; p < pairs; p++) attrs.push([text(readBinary()), text(readBinary())]);
  const content = (size - 1) % 2 ? pack(readBinary()) : null;
  if (i !== data.length) throw new OperationRejected('leftover bytes');
  return { tag, attrs, content };
}
const pkcs8 = Buffer.from('302e020100300506032b656e04220420', 'hex');
const spki = Buffer.from('302a300506032b656e032100', 'hex');
function x25519Secret(value: Value, quirks: Set<Quirk>) {
  let secret = toBytes(value);
  if (secret.length !== 32) {
    if (!quirks.has('x25519-pads-short-keys') || secret.length > 32)
      throw new OperationRejected('X25519 private key must be 32 bytes');
    const padded = new Uint8Array(32);
    padded.set(secret);
    secret = padded;
  }
  return createPrivateKey({ key: Buffer.concat([pkcs8, secret]), format: 'der', type: 'pkcs8' });
}

export function referenceBinding(options: { storeRoot: string; quirks?: Quirk[] }): Binding {
  const quirks = new Set(options.quirks ?? []);
  let invocations = 0,
    poisoned = false,
    lastContent: Value = null;
  let shared: FileStore | undefined;
  const evidence: Value = {
    implementation: 'authored-reference-not-whatsapp-not-library',
    sourceSha256,
    quirks: [...quirks].sort(),
    expectedValuesReceived: false,
  };
  async function sequence(input: Value) {
    const out: Value[] = [];
    for (const scenario of field(input, 'scenarios') as Value[]) {
      await mkdir(options.storeRoot, { recursive: true });
      let store: FileStore, directory: string | undefined;
      if (quirks.has('store-shared-between-scenarios')) {
        if (!shared) {
          shared = new FileStore(await mkdtemp(join(options.storeRoot, 'shared-')), quirks);
          await shared.open();
        }
        store = shared;
      } else {
        directory = await mkdtemp(join(options.storeRoot, 'scenario-'));
        store = new FileStore(directory, quirks);
        await store.open();
      }
      const observed: Value[] = [];
      try {
        for (const step of field(scenario, 'steps') as Value[]) {
          const op = String(field(step, 'op'));
          if (op === 'put') {
            await store.put(String(field(step, 'address')), toBytes(field(step, 'record')));
            observed.push({ op });
          } else if (op === 'get') {
            const record = store.get(String(field(step, 'address')));
            observed.push({ op, record: record ? pack(record) : { $type: 'absent' } });
          } else if (op === 'has')
            observed.push({ op, present: store.get(String(field(step, 'address'))) !== undefined });
          else if (op === 'delete') {
            await store.delete(String(field(step, 'address')));
            observed.push({ op });
          } else if (op === 'get-many')
            observed.push({
              op,
              records: (field(step, 'addresses') as Value[]).map((address) => {
                const record = store.get(String(address));
                return { address, record: record ? pack(record) : { $type: 'absent' } };
              }),
            });
          else if (op === 'reopen') {
            store.close();
            await store.open();
            observed.push({ op });
          } else throw TypeError('unknown store step');
        }
      } finally {
        if (directory) await rm(directory, { recursive: true, force: true });
      }
      out.push({ steps: observed });
    }
    return { scenarios: out };
  }
  return {
    target: {
      id: 'authored-portability-reference',
      kind: 'authored-fixture',
      pin: quirks.size ? 'authored:portability-reference-mutant' : 'authored:portability-reference',
      bindingSha256: createHash('sha256')
        .update(sourceSha256 + JSON.stringify([...quirks].sort()))
        .digest('hex'),
      operations: [...referenceOperations],
      limitations: [
        'Authored reference only: no WhatsApp, library, sandbox or cleanup qualification.',
        'Raw-string WAP subset and OpenSSL X25519 exist only to exercise contract controls.',
        'process-model:process-per-session',
      ],
    },
    async invoke(operation, input) {
      invocations++;
      if (quirks.has('budget-63') && invocations > 63) throw Error('authored budget mutant');
      if (poisoned) throw Error('authored poisoned session');
      try {
        let value: Value;
        if (operation === 'portability.value-shape@1')
          value = { shapes: (field(input, 'values') as Value[]).map((v) => shape(v, quirks)) };
        else if (operation === 'portability.provenance@1')
          value = {
            library: {
              id: 'authored-reference',
              repository: 'polymorfa/sentinel-tests',
              commit: { $type: 'absent' },
            },
            adapter: { language: 'typescript', sourceSha256 },
            runtime: {
              name: 'bun',
              version: Bun.version,
              os: process.platform,
              arch: process.arch,
            },
            dependencies: [],
          };
        else if (operation === 'library.signal-session-store.sequence@1')
          value = await sequence(input);
        else if (operation === 'wa.node.encode@1') {
          let effective = input;
          if (quirks.has('node-content-carryover')) {
            const node = field(input, 'node') as Plain;
            if (node.content === null && lastContent !== null)
              effective = { node: { ...node, content: lastContent } };
            lastContent = node.content ?? null;
          }
          value = pack(encodeRaw(effective));
        } else if (operation === 'wa.node.decode@1')
          value = decodeRaw(toBytes(field(input, 'bytes')));
        else if (operation === 'wa.crypto.x25519-public@1') {
          const key = x25519Secret(field(input, 'privateKey'), quirks);
          value = pack(
            new Uint8Array(
              createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32),
            ),
          );
        } else if (operation === 'wa.crypto.x25519-agreement@1') {
          const privateKey = x25519Secret(field(input, 'privateKey'), quirks);
          const peer = toBytes(field(input, 'publicKey'));
          if (peer.length !== 32) throw new OperationRejected('X25519 public key must be 32 bytes');
          const publicKey = createPublicKey({
            key: Buffer.concat([spki, peer]),
            format: 'der',
            type: 'spki',
          });
          value = pack(new Uint8Array(diffieHellman({ privateKey, publicKey })));
        } else throw Error('unreachable: undeclared operation');
        return { value, evidence };
      } catch (error) {
        if (!(error instanceof OperationRejected)) throw error;
        if (quirks.has('node-error-poisons-session')) poisoned = true;
        return { error: { code: 'authored-rejected', message: error.message }, evidence };
      }
    },
  };
}

/** Stdio entry: `bun reference-subject.ts STORE_ROOT [QUIRK...]`; one session per process. */
export async function serveReference(storeRoot: string, quirks: Quirk[]) {
  const server = subjectServer(referenceBinding({ storeRoot, quirks }));
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '';
  for await (const chunk of Bun.stdin.stream()) {
    buffer += decoder.decode(chunk, { stream: true });
    let end: number;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      const request = JSON.parse(line);
      const response = await server(request, new AbortController().signal);
      process.stdout.write(JSON.stringify(response) + '\n');
      if (request.method === 'subject.close' && !response.error) process.exit(0);
    }
  }
}
if (import.meta.main) {
  const [storeRoot, ...quirks] = process.argv.slice(2);
  if (!storeRoot) throw Error('Usage: bun reference-subject.ts STORE_ROOT [QUIRK...]');
  await serveReference(storeRoot, quirks as Quirk[]);
}
// Retained for module identity checks without exposing a mutable registry.
export const referenceIdentity = Object.freeze({ sourceSha256, operations: referenceOperations });
