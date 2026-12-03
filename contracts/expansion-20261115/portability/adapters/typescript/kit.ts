// TypeScript portability kit for library adapters: the portable value-shape and provenance
// operations plus a one-session stdio loop over the shared `subjectServer`. Library bindings add
// handlers that call their real APIs; expected values never reach this process.
import { createHash } from 'node:crypto';
import { subjectServer, type Binding } from '../../../../../support/conformance/protocol.ts';
import type { Value } from '../../../../../support/conformance/values.ts';

type Plain = { [key: string]: Value };
export const isPlain = (value: Value): value is Plain =>
  !!value && typeof value === 'object' && !Array.isArray(value);
export function field(value: Value, key: string): Value {
  if (!isPlain(value) || !Object.hasOwn(value, key)) throw TypeError(`missing ${key}`);
  return value[key]!;
}
export function readPortableBytes(value: Value) {
  if (!isPlain(value) || value.$type !== 'bytes') throw TypeError('expected bytes');
  return new Uint8Array(Buffer.from(String(value.base64), 'base64'));
}
export const portableBytes = (value: Uint8Array): Value => ({
  $type: 'bytes',
  base64: Buffer.from(value).toString('base64'),
});
const uint64 = (value: bigint): Value => ({ $type: 'uint64', decimal: value.toString() });
function float64Bits(value: number) {
  const view = new DataView(new ArrayBuffer(8));
  view.setFloat64(0, value);
  return view.getBigUint64(0);
}

/** portability.value-shape@1 over the natively decoded value. */
export function shapeValue(value: Value): Value {
  if (value === null) return { kind: 'null' };
  if (typeof value === 'boolean') return { kind: 'boolean', value };
  if (typeof value === 'string')
    return {
      kind: 'string',
      utf8: portableBytes(Buffer.from(value, 'utf8')),
      scalars: [...value].length,
    };
  if (typeof value === 'number') return { kind: 'number', bits: uint64(float64Bits(value)) };
  if (Array.isArray(value)) return { kind: 'array', items: value.map(shapeValue) };
  if (Object.hasOwn(value, '$type')) {
    const tag = value.$type;
    if (tag === 'absent') return { kind: 'absent' };
    if (tag === 'bytes') {
      const data = readPortableBytes(value);
      return {
        kind: 'bytes',
        length: data.length,
        sha256: portableBytes(createHash('sha256').update(data).digest()),
      };
    }
    if (tag === 'int64' || tag === 'uint64') {
      const out = Buffer.alloc(8);
      if (tag === 'int64') out.writeBigInt64BE(BigInt(String(value.decimal)));
      else out.writeBigUInt64BE(BigInt(String(value.decimal)));
      return { kind: tag, bigEndian: portableBytes(out) };
    }
    if (tag === 'float64') {
      const name = String(value.value);
      if (name === 'nan') return { kind: 'float64', class: 'nan' };
      const native = name === 'infinity' ? Infinity : name === '-infinity' ? -Infinity : -0;
      return { kind: 'float64', class: name, bits: uint64(float64Bits(native)) };
    }
    throw TypeError('unknown tag');
  }
  const keys = Object.keys(value).sort((a, b) => Buffer.compare(Buffer.from(a), Buffer.from(b)));
  return {
    kind: 'object',
    entries: keys.map((key) => ({
      key: portableBytes(Buffer.from(key)),
      value: shapeValue(value[key]!),
    })),
  };
}

/** A native rejection observed from the library; anything else stays an execution error. */
export class NativeRejection extends Error {}

export interface LibraryIdentity {
  id: string;
  repository: string;
  commit: string;
  adapterSourceSHA256: string;
  limitations: string[];
  evidence: Record<string, Value>;
  dependencies: Value[];
}
export function libraryBinding(
  identity: LibraryIdentity,
  handlers: Record<string, (input: Value) => Promise<Value>>,
): Binding {
  if (
    !/^[a-f0-9]{40}$/.test(identity.commit) ||
    !/^[a-f0-9]{64}$/.test(identity.adapterSourceSHA256)
  )
    throw Error('library identity required');
  const all: Record<string, (input: Value) => Promise<Value>> = {
    'portability.value-shape@1': async (input) => ({
      shapes: (field(input, 'values') as Value[]).map(shapeValue),
    }),
    'portability.provenance@1': async () => ({
      library: { id: identity.id, repository: identity.repository, commit: identity.commit },
      adapter: { language: 'typescript', sourceSha256: identity.adapterSourceSHA256 },
      runtime: { name: 'bun', version: Bun.version, os: process.platform, arch: process.arch },
      dependencies: identity.dependencies,
    }),
    ...handlers,
  };
  const operations = Object.keys(all).sort();
  const evidence: Value = {
    ...identity.evidence,
    expectedValuesReceived: false,
    libraryCommit: identity.commit,
  };
  return {
    target: {
      id: identity.id,
      kind: 'library',
      pin: `${identity.id}@${identity.commit}+portability-ts1`,
      bindingSha256: createHash('sha256')
        .update(identity.adapterSourceSHA256 + '\n' + identity.commit + '\n' + operations.join(','))
        .digest('hex'),
      operations,
      limitations: ['process-model:process-per-session', ...identity.limitations],
    },
    async invoke(operation, input) {
      try {
        return { value: await all[operation]!(input), evidence };
      } catch (error) {
        if (!(error instanceof NativeRejection)) throw error;
        return {
          error: { code: identity.id + '-native-rejected', message: error.message.slice(0, 1000) },
          evidence,
        };
      }
    },
  };
}

/** One Subject session per process over stdin/stdout JSON Lines. */
export async function serveStdio(binding: Binding) {
  const server = subjectServer(binding);
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let buffer = '';
  for await (const chunk of Bun.stdin.stream()) {
    buffer += decoder.decode(chunk, { stream: true });
    let end: number;
    while ((end = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, end);
      buffer = buffer.slice(end + 1);
      let request: unknown;
      try {
        request = JSON.parse(line);
      } catch {
        process.stdout.write(
          JSON.stringify({
            jsonrpc: '2.0',
            id: 'invalid',
            error: { code: -32602, message: 'malformed JSON' },
          }) + '\n',
        );
        continue;
      }
      const response = await server(request as never, new AbortController().signal);
      process.stdout.write(JSON.stringify(response) + '\n');
      if ((request as { method?: string }).method === 'subject.close' && !response.error)
        process.exit(0);
    }
  }
}
