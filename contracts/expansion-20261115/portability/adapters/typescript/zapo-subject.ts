// zapo observation-only adapter. Usage: bun zapo-subject.ts ZAPO_ROOT COMMIT
// ZAPO_ROOT holds zapo's tsconfig.json and the exact static closure listed in closure.json; the
// adapter re-verifies every listed file before serving. Set ZAPO_NATIVE_BACKEND explicitly.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { BindingUnavailable } from '../../../../../support/conformance/protocol.ts';
import type { Value } from '../../../../../support/conformance/values.ts';
import {
  NativeRejection,
  field,
  libraryBinding,
  portableBytes,
  readPortableBytes,
  serveStdio,
} from './kit.ts';

const [root, commit] = process.argv.slice(2);
if (!root || !commit) throw Error('Usage: bun zapo-subject.ts ZAPO_ROOT COMMIT');
const backend = process.env.ZAPO_NATIVE_BACKEND;
if (!backend || !['auto', 'napi', 'wasm', 'js', 'none'].includes(backend))
  throw Error('ZAPO_NATIVE_BACKEND must be explicit');
const sha = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const closure = JSON.parse(readFileSync(join(root, 'closure.json'), 'utf8')) as {
  files: { path: string; sha256: string }[];
};
for (const file of closure.files)
  if (sha(readFileSync(join(root, file.path))) !== file.sha256)
    throw Error('zapo closure drift: ' + file.path);
const adapterSourceSHA256 = sha(
  readFileSync(new URL('./kit.ts', import.meta.url)).toString() +
    '\0' +
    readFileSync(new URL(import.meta.url)).toString(),
);
const encoder = await import(join(root, 'src/transport/binary/encoder.ts'));
const decoder = await import(join(root, 'src/transport/binary/decoder.ts'));
const { X25519 } = await import(join(root, 'src/crypto/curves/X25519.ts'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { version: string };

async function native<T>(run: () => T | Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw new NativeRejection(error instanceof Error ? error.message : String(error));
  }
}
const binding = libraryBinding(
  {
    id: 'zapo',
    repository: 'https://github.com/vinikjkkj/zapo',
    commit,
    adapterSourceSHA256,
    limitations: [
      'wa.node.*: string attributes and null/byte content only; other decoded shapes are BindingUnavailable.',
      'X25519 runs with the declared ZAPO_NATIVE_BACKEND; napi/wasm accelerator artifacts are outside the admitted closure.',
      'library.signal-session-store.sequence@1 is not bound: WaSessionStore stores structured records with no byte-record durable API.',
    ],
    evidence: {
      implementation: 'native-zapo-exports',
      api: 'transport/binary encodeBinaryNodeStanza/decodeBinaryNodeStanza; crypto/curves X25519.keyPairFromPrivateKey/scalarMult',
      nativeBackend: backend,
      closureSHA256: sha(JSON.stringify(closure.files)),
      processModel: 'process-per-session',
    },
    dependencies: [{ name: 'zapo-js', version: pkg.version, checksum: { $type: 'absent' } }],
  },
  {
    'wa.node.encode@1': async (input) => {
      const node = field(input, 'node') as {
        tag: string;
        attrs: [string, string][];
        content: Value;
      };
      const attrs: Record<string, string> = {};
      for (const [k, v] of node.attrs) attrs[k] = v;
      const native_ = {
        tag: node.tag,
        attrs,
        ...(node.content === null ? {} : { content: readPortableBytes(node.content) }),
      };
      return portableBytes(await native(() => encoder.encodeBinaryNodeStanza(native_)));
    },
    'wa.node.decode@1': async (input) => {
      const decoded = await native(() =>
        decoder.decodeBinaryNodeStanza(readPortableBytes(field(input, 'bytes'))),
      );
      const attrs = Object.entries(decoded.attrs ?? {});
      if (attrs.some(([, v]) => typeof v !== 'string'))
        throw new BindingUnavailable('node-output-attribute-type-domain');
      let content: Value = null;
      if (decoded.content instanceof Uint8Array) content = portableBytes(decoded.content);
      else if (decoded.content !== undefined)
        throw new BindingUnavailable('node-output-content-domain');
      return { tag: decoded.tag, attrs: attrs as Value, content };
    },
    'wa.crypto.x25519-public@1': async (input) => {
      const key = readPortableBytes(field(input, 'privateKey'));
      return portableBytes((await native(() => X25519.keyPairFromPrivateKey(key))).pubKey);
    },
    'wa.crypto.x25519-agreement@1': async (input) => {
      const key = readPortableBytes(field(input, 'privateKey'));
      const peer = readPortableBytes(field(input, 'publicKey'));
      return portableBytes(await native(() => X25519.scalarMult(key, peer)));
    },
  },
);
await serveStdio(binding);
