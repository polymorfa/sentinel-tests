import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import { bytes } from '../support/conformance/values.ts';
import { subjectServer, type RpcRequest } from '../support/conformance/protocol.ts';
import { connectNativeSubject } from '../support/conformance/process.ts';
import {
  valueFidelityScope,
  valueFidelitySuite,
} from '../contracts/expansion-20261115/portability/value-fidelity-v1.contract.ts';
import {
  sessionLifetimeCurveSuite,
  sessionLifetimeNodeSuite,
} from '../contracts/expansion-20261115/portability/session-lifetime-v1.contract.ts';
import {
  signalSessionStoreScope,
  signalSessionStoreSuite,
} from '../contracts/expansion-20261115/portability/signal-session-store-v1.contract.ts';
import {
  checkSubjectProtocol,
  negotiateSuites,
  pinCommit,
  type KitConnection,
} from '../contracts/expansion-20261115/portability/subject-kit.ts';
import {
  referenceBinding,
  referenceOperations,
  type Quirk,
} from '../contracts/expansion-20261115/portability/adapters/typescript/reference-subject.ts';
import {
  portabilityCatalog,
  runPortability,
} from '../contracts/expansion-20261115/portability/run.ts';

const api = { contractTest, bytes };
const P = '../contracts/expansion-20261115/portability/';
const sha = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const suites = {
  value: { create: () => valueFidelitySuite(api), file: 'value-fidelity-v1.contract.ts' },
  node: { create: () => sessionLifetimeNodeSuite(api), file: 'session-lifetime-v1.contract.ts' },
  curve: { create: () => sessionLifetimeCurveSuite(api), file: 'session-lifetime-v1.contract.ts' },
  store: {
    create: () => signalSessionStoreSuite(api),
    file: 'signal-session-store-v1.contract.ts',
  },
} as const;
type SuiteKey = keyof typeof suites;
let scratch = '';
test.before(async () => {
  const base = join(homedir(), '.sentinel-tests');
  await mkdir(base, { recursive: true, mode: 0o700 });
  scratch = await mkdtemp(join(base, 'portability-'));
});
test.after(() => rm(scratch, { recursive: true, force: true }));
async function run(key: SuiteKey, quirks: Quirk[] = []) {
  const { create, file } = suites[key];
  const source = await readFile(new URL(P + file, import.meta.url));
  return runContractSuite(create(), source, async () =>
    referenceBinding({ storeRoot: join(scratch, key + '-' + quirks.join('+')), quirks }),
  );
}
/** Run one authored test body against a scripted subject that returns literal answers. */
async function runOne(
  suite: { tests: { id: string; run: (ctx: any) => Promise<void> }[] },
  id: string,
  respond: (operation: string, input: any) => unknown,
) {
  const t = suite.tests.find((x) => x.id === id);
  assert.ok(t, id);
  const calls: { operation: string; input: unknown }[] = [];
  await t.run({
    subject: {
      invoke: async (operation: string, input: unknown) => {
        calls.push({ operation, input });
        return respond(operation, input);
      },
    },
    assert: {
      equal: (a: unknown, e: unknown) => assert.deepStrictEqual(a, e),
      bytesEqual: (a: any, e: Uint8Array) =>
        assert.deepStrictEqual(new Uint8Array(Buffer.from(a.base64, 'base64')), e),
    },
  });
  return calls;
}
const b64 = (values: number[]) => ({
  $type: 'bytes',
  base64: Buffer.from(values).toString('base64'),
});

test('suite inventories are stable, unique and versioned', () => {
  const counts: Record<SuiteKey, number> = { value: 42, node: 17, curve: 23, store: 26 };
  for (const key of Object.keys(suites) as SuiteKey[]) {
    const suite = suites[key].create();
    assert.equal(suite.tests.length, counts[key], key);
    assert.equal(new Set(suite.tests.map((t) => t.id)).size, suite.tests.length);
    assert.ok(suite.tests.every((t) => t.id.endsWith('@1')));
    assert.deepEqual(
      suite.tests.map((t) => t.id),
      suites[key].create().tests.map((t) => t.id),
      'deterministic generation',
    );
  }
  assert.equal(signalSessionStoreScope.model.sequences, 819);
});

test('value-shape oracle matches hand-computed IEEE, two-complement and UTF-8 known answers', async () => {
  const suite = valueFidelitySuite(api);
  const u64 = (d: string) => ({ $type: 'uint64', decimal: d });
  await runOne(suite, 'library.portability.value-fidelity/float64-tags@1', () => ({
    shapes: [
      { kind: 'float64', class: 'nan' },
      { kind: 'float64', class: 'infinity', bits: u64('9218868437227405312') },
      { kind: 'float64', class: '-infinity', bits: u64('18442240474082181120') },
      { kind: 'float64', class: '-0', bits: u64('9223372036854775808') },
    ],
  }));
  await runOne(suite, 'library.portability.value-fidelity/scalars-null-boolean@1', () => ({
    shapes: [{ kind: 'null' }, { kind: 'boolean', value: true }, { kind: 'boolean', value: false }],
  }));
  // A scripted wrong answer (absent collapsed into null) must fail the same authored test.
  await assert.rejects(
    runOne(suite, 'library.portability.value-fidelity/presence-nested-absent@1', (_, input) => ({
      shapes: input.values.map(() => ({ kind: 'null' })),
    })),
  );
  const calls = await runOne(
    suite,
    'library.portability.value-fidelity/int64-boundaries@1',
    (_, input) => ({
      shapes: input.values.map((v: any) => {
        const out = Buffer.alloc(8);
        out.writeBigInt64BE(BigInt(v.decimal));
        return { kind: 'int64', bigEndian: b64([...out]) };
      }),
    }),
  );
  assert.equal((calls[0]!.input as any).values[0].decimal, '-9223372036854775808');
  assert.equal(
    valueFidelityScope.generatedBatches * valueFidelityScope.generatedValuesPerBatch,
    384,
  );
});

test('session-lifetime oracles agree with critical-wire literals and RFC 7748 via OpenSSL', async () => {
  const node = sessionLifetimeNodeSuite(api);
  const literals = new Map<string, number[]>([
    // critical-wire raw-tag and critical-wire-attributes utf8-value literal known answers
    [JSON.stringify({ tag: 'q', attrs: [], content: null }), [0, 248, 1, 252, 1, 113]],
    [
      JSON.stringify({ tag: 'q', attrs: [['zq', 'λ']], content: null }),
      [0, 248, 3, 252, 1, 113, 252, 2, 122, 113, 252, 2, 206, 187],
    ],
  ]);
  const seen: string[] = [];
  const reference = referenceBinding({ storeRoot: join(scratch, 'literal') });
  for (let order = 0; order < 6; order++)
    await runOne(
      node,
      `wa.portability.session-lifetime.node/interleaved-order-${order}@1`,
      async (op, input) => {
        const key = JSON.stringify(op === 'wa.node.encode@1' ? input.node : null);
        if (literals.has(key)) {
          seen.push(key);
          return b64(literals.get(key)!);
        }
        if (op === 'wa.node.decode@1') {
          const data = Buffer.from(input.bytes.base64, 'base64');
          for (const [k, v] of literals)
            if (Buffer.from(v).equals(data)) {
              seen.push('decode:' + k);
              return JSON.parse(k);
            }
        }
        return (await reference.invoke(op, input, new AbortController().signal)).value;
      },
    );
  // Each of six orders encodes {q} and decodes the λ attribute vector: twelve literal checks.
  assert.equal(seen.length, 12);
  const alice = Buffer.from(
    '77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a',
    'hex',
  );
  const key = createPrivateKey({
    key: Buffer.concat([Buffer.from('302e020100300506032b656e04220420', 'hex'), alice]),
    format: 'der',
    type: 'pkcs8',
  });
  assert.equal(
    createPublicKey(key).export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex'),
    '8520f0098930a754748b7ddcb43ef75a0dbf3a0d26381af4eba4a98eaa9b4e6a',
  );
});

test('durable-store map model expects empty records to be present and zero bytes to survive', async () => {
  const suite = signalSessionStoreSuite(api);
  let input: any;
  await assert.rejects(
    runOne(suite, 'library.portability.signal-session-store/model-batch-00@1', (_, i) => {
      input = i;
      return { scenarios: [] };
    }),
  );
  assert.equal(input.scenarios.length, 48);
  const first = input.scenarios[0].steps;
  assert.deepEqual(first.slice(5, 6), [
    { op: 'put', address: 'synthetic-a.0:1', record: { $type: 'bytes', base64: '' } },
  ]);
});

for (const key of Object.keys(suites) as SuiteKey[])
  test(
    `authored reference passes every ${key} contract test (green control)`,
    { timeout: 120000 },
    async () => {
      const result = await run(key);
      assert.deepEqual(
        result.cells.filter((c) => c.status !== 'pass').map((c) => [c.testId, c.reason]),
        [],
      );
    },
  );

const mutants: { quirk: Quirk; suite: SuiteKey; status: string; atLeast: number }[] = [
  { quirk: 'absent-as-null', suite: 'value', status: 'assertion-failed', atLeast: 5 },
  { quirk: 'negative-zero-as-zero', suite: 'value', status: 'assertion-failed', atLeast: 3 },
  { quirk: 'uint64-through-double', suite: 'value', status: 'assertion-failed', atLeast: 2 },
  { quirk: 'int64-as-unsigned', suite: 'value', status: 'assertion-failed', atLeast: 2 },
  { quirk: 'utf16-key-order', suite: 'value', status: 'assertion-failed', atLeast: 1 },
  { quirk: 'empty-bytes-as-null', suite: 'value', status: 'assertion-failed', atLeast: 2 },
  { quirk: 'nfc-strings', suite: 'value', status: 'assertion-failed', atLeast: 2 },
  { quirk: 'drop-nul', suite: 'value', status: 'assertion-failed', atLeast: 1 },
  { quirk: 'store-empty-as-delete', suite: 'store', status: 'assertion-failed', atLeast: 10 },
  { quirk: 'store-reopen-forgets', suite: 'store', status: 'assertion-failed', atLeast: 10 },
  { quirk: 'store-case-folds-address', suite: 'store', status: 'assertion-failed', atLeast: 1 },
  { quirk: 'store-colon-to-dash', suite: 'store', status: 'assertion-failed', atLeast: 1 },
  {
    quirk: 'store-shared-between-scenarios',
    suite: 'store',
    status: 'assertion-failed',
    atLeast: 10,
  },
  { quirk: 'node-content-carryover', suite: 'node', status: 'assertion-failed', atLeast: 3 },
  { quirk: 'node-error-poisons-session', suite: 'node', status: 'execution-error', atLeast: 7 },
  { quirk: 'x25519-pads-short-keys', suite: 'curve', status: 'assertion-failed', atLeast: 1 },
  { quirk: 'budget-63', suite: 'node', status: 'execution-error', atLeast: 1 },
];
for (const m of mutants)
  test(`mutation control ${m.quirk} turns ${m.suite} red`, { timeout: 120000 }, async () => {
    const result = await run(m.suite, [m.quirk]);
    const failing = result.cells.filter((c) => c.status === m.status);
    assert.ok(failing.length >= m.atLeast, `${m.quirk}: ${failing.length} ${m.status}`);
  });

test(
  'native JSON Lines reference passes the curve suite with confirmed process exit',
  { timeout: 120000 },
  async () => {
    const entry = new URL(P + 'adapters/typescript/reference-subject.ts', import.meta.url).pathname;
    const open = async () =>
      connectNativeSubject(process.execPath, ['--no-env-file', entry, join(scratch, 'native')]);
    const source = await readFile(new URL(P + 'session-lifetime-v1.contract.ts', import.meta.url));
    const result = await runContractSuite(sessionLifetimeCurveSuite(api), source, open);
    assert.equal(result.summary.pass, 23);
    assert.ok(result.cells.every((c) => c.broker?.cleanup === 'native-process-exited'));
  },
);

/** In-process kit connection over the shared reference server, with optional frame mutations. */
function kitConnection(
  mutate?: (request: RpcRequest, response: any) => any,
): () => Promise<KitConnection> {
  return async () => {
    const server = subjectServer(referenceBinding({ storeRoot: join(scratch, 'kit') }));
    return {
      async transport(request, signal) {
        const response = await server(request as RpcRequest, signal);
        return mutate ? mutate(request as RpcRequest, response) : response;
      },
    };
  };
}
const probe = { operation: 'portability.value-shape@1', input: { values: [] } };
test(
  'protocol kit passes the reference and rejects five adapter mutants',
  { timeout: 120000 },
  async () => {
    const green = await checkSubjectProtocol(kitConnection(), { probe });
    assert.equal(
      green.summary.requiredFailures,
      0,
      JSON.stringify(green.checks.filter((c) => c.status !== 'pass')),
    );
    const failed = async (mutate: Parameters<typeof kitConnection>[0], id: string) => {
      const report = await checkSubjectProtocol(kitConnection(mutate), { probe });
      const row = report.checks.find((c) => c.id === id);
      assert.ok(row && row.status !== 'pass', id);
    };
    await failed(
      (_, r) => (r.error?.code === -32004 ? { ...r, error: { code: -32602, message: 'x' } } : r),
      'subject-v2/unbound-operation-precise@1',
    );
    await failed(
      (q, r) =>
        q.method === 'subject.invoke' &&
        r.error?.code === -32602 &&
        JSON.stringify(q.params).includes('AB==')
          ? { jsonrpc: '2.0', id: r.id, result: { value: null, evidence: {} } }
          : r,
      'subject-v2/reject-portable-noncanonical-base64@1',
    );
    await failed(
      (q, r) =>
        q.method === 'subject.describe' && r.result
          ? { ...r, result: { ...r.result, protocol: 'sentinel-subject-v1' } }
          : r,
      'subject-v2/describe-shape@1',
    );
    await failed(
      (q, r) =>
        q.id === 'kit:reused' && r.error
          ? { jsonrpc: '2.0', id: r.id, result: { protocol: 'x' } }
          : r,
      'subject-v2/reused-request-id@1',
    );
    let n = 0;
    await failed((q, r) => {
      if (q.method === 'subject.invoke' && r.error?.code === -32602 && ++n > 0)
        return { jsonrpc: '2.0', id: r.id, result: { value: { shapes: [] }, evidence: {} } };
      return r;
    }, 'subject-v2/invocation-budget-64@1');
  },
);

test('negotiation names exact missing operations; pins expose their commit', () => {
  const ops = referenceOperations.filter((op) => op !== 'library.signal-session-store.sequence@1');
  const rows = negotiateSuites(
    { operations: ops },
    portabilityCatalog.map((c) => ({
      id: c.id,
      operations: c.operations,
      testIds: c.create().tests.map((t) => t.id),
    })),
  );
  assert.deepEqual(
    rows.map((r) => [r.suiteId, r.runnable, r.missingOperations]),
    [
      ['library.portability.value-fidelity-v1', true, []],
      ['wa.portability.session-lifetime.node-v1', true, []],
      ['wa.portability.session-lifetime.curve-v1', true, []],
      [
        'library.portability.signal-session-store-v1',
        false,
        ['library.signal-session-store.sequence@1'],
      ],
    ],
  );
  assert.equal(pinCommit('hypermeow@' + 'a'.repeat(40) + '+portability-go1'), 'a'.repeat(40));
  assert.equal(pinCommit('authored:portability-reference'), null);
});

test('Go hypermeow and whatsmeow bindings differ only in import paths and identity strings', async () => {
  const read = (p: string) => readFile(new URL(P + 'adapters/go/' + p, import.meta.url), 'utf8');
  const a = (await read('hypermeow/binding.go')).split('\n'),
    b = (await read('whatsmeow/binding.go')).split('\n');
  assert.equal(a.length, b.length);
  const differing = a.flatMap((line, i) => (line === b[i] ? [] : [[line.trim(), b[i]!.trim()]]));
  assert.equal(differing.length, 13);
  for (const [x, y] of differing)
    assert.ok(
      /hypermeow|HyperMeow|libsignal-protocol-go/.test(x!) && /whatsmeow|libsignal\/kdf/.test(y!),
      `${x} -> ${y}`,
    );
});

test('metadata pins the exact contract bytes, ordered test IDs and operations', async () => {
  for (const entry of portabilityCatalog) {
    const name = {
      'library.portability.value-fidelity-v1': 'value-fidelity-v1',
      'wa.portability.session-lifetime.node-v1': 'session-lifetime-node-v1',
      'wa.portability.session-lifetime.curve-v1': 'session-lifetime-curve-v1',
      'library.portability.signal-session-store-v1': 'signal-session-store-v1',
    }[entry.id]!;
    const metadata = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/portability/${name}.json`, import.meta.url),
        'utf8',
      ),
    );
    const source = await readFile(new URL(P + entry.path, import.meta.url));
    assert.equal(metadata.schemaVersion, 1);
    assert.equal(metadata.id, entry.id);
    assert.equal(metadata.file, 'tests/expansion-20261115-portability.test.ts');
    assert.equal(metadata.contractFile, 'contracts/expansion-20261115/portability/' + entry.path);
    assert.equal(metadata.contractSha256, sha(source));
    assert.deepEqual(
      metadata.testIds,
      entry.create().tests.map((t) => t.id),
    );
    assert.deepEqual(metadata.operations, [...entry.operations]);
    assert.ok(metadata.gaps.length > 0 && metadata.gateInventory);
  }
});

test('portability CLI rejects unknown suite selections before loading adapter code', async () => {
  await assert.rejects(
    () => runPortability({ module: '/not-loaded.ts', suites: ['wa.critical-wire'] }),
    /explicit portability suite/,
  );
});
