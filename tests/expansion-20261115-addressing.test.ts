import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  addressingOperations as OPS,
  addressingPresenceSuite,
  addressingWidSuite,
  chatstateRequest,
  createWid,
  deviceStrings,
  evaluate,
  evaluateNodes,
  frameOf,
  gateAssignments,
  outgoingJidText,
  parseChatstate,
  presenceRequest,
  type AttrIn,
  type Mutation,
  type NodeIn,
} from '../contracts/expansion-20261115/addressing/identity.contract.ts';
import {
  contractTest,
  runContractSuite,
  type ContractSuite,
} from '../support/conformance/runner.ts';
import { BindingUnavailable, type Binding } from '../support/conformance/protocol.ts';
import { bytes, readBytes, type Value } from '../support/conformance/values.ts';

const contractPath = '../contracts/expansion-20261115/addressing/identity.contract.ts';
const source = await readFile(new URL(contractPath, import.meta.url));
const sha256 = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const api = { contractTest, bytes };
const suites = [addressingWidSuite(api), addressingPresenceSuite(api)] as ContractSuite[];
type Row = Record<string, Value>;
type Plan = { testId: string; rows: { operation: string; input: Row; expected: Value[] }[] };

// Authored inverse of the contract's frame grammar (raw BINARY_8, JID_PAIR, AD_JID, LIST_8).
function decodeFrame(frame: Uint8Array): NodeIn {
  let i = 0;
  assert.equal(frame[i++], 0);
  const str = () => {
    assert.equal(frame[i++], 0xfc);
    const n = frame[i++]!;
    const s = new TextDecoder().decode(frame.subarray(i, i + n));
    i += n;
    return s;
  };
  const value = (): AttrIn => {
    const tag = frame[i]!;
    if (tag === 0xfc) return { s: str() };
    if (tag === 0xfa) {
      i++;
      if (frame[i] === 0) {
        i++;
        return { pair: [null, str()] };
      }
      const user = str();
      return { pair: [user, str()] };
    }
    assert.equal(tag, 0xf7);
    i++;
    const domain = frame[i++]!,
      device = frame[i++]!;
    return { ad: [domain, device, str()] };
  };
  const node = (): NodeIn => {
    assert.equal(frame[i++], 0xf8);
    let size = frame[i++]!;
    const tag = str();
    size--;
    const attrs: [string, AttrIn][] = [];
    while (size > 1) {
      attrs.push([str(), value()]);
      size -= 2;
    }
    let content: NodeIn['content'] = null;
    if (size === 1) {
      if (frame[i] === 0xfc) {
        i++;
        const n = frame[i++]!;
        content = frame.slice(i, i + n);
        i += n;
      } else {
        assert.equal(frame[i++], 0xf8);
        const n = frame[i++]!;
        content = Array.from({ length: n }, node);
      }
    }
    return { tag, attrs, content };
  };
  const n = node();
  assert.equal(i, frame.length);
  return n;
}

// Recording subject: captures each operation input and the runner expectation. A captured
// expectation is a control fixture, never a WhatsApp or library observation.
async function recordPlans(suite: ContractSuite): Promise<Plan[]> {
  const plans: Plan[] = [];
  for (const t of suite.tests) {
    const rows: Plan['rows'] = [];
    await t.run({
      subject: {
        async invoke(operation: string, input: Value) {
          rows.push({ operation, input: input as Row, expected: [] });
          return null;
        },
      } as never,
      assert: {
        equal(_actual: unknown, expected: Value) {
          rows.at(-1)!.expected.push(structuredClone(expected));
        },
        bytesEqual() {
          throw Error('unexpected-byte-assertion');
        },
      },
    });
    assert.ok(rows.length === 1, t.id);
    assert.ok(rows[0]!.expected.length >= 1, t.id);
    plans.push({ testId: t.id, rows });
  }
  return plans;
}
const plans = new Map<string, Plan[]>();
for (const s of suites) plans.set(s.id, await recordPlans(s));

function mutateBuild(operation: string, request: Row, mutation: Mutation): Value {
  let n: Value | null;
  if (operation === OPS.chatstateBuild) {
    const to = String(request.to);
    n = chatstateRequest(to, request.args as Row) as Value | null;
    if (n && mutation === 'outgoing-keeps-zero-device' && /:0@/.test(to))
      (n as { attrs: Value[] }).attrs = [['to', to, 'jid']];
  } else n = presenceRequest(request, bytes) as Value | null;
  return n === null
    ? { status: 'operation-error', value: null }
    : { status: 'ok', value: { node: n, roundtrip: n } };
}
/** Authored model control binding. It is not WhatsApp, a library or evidence about either. */
function modelBinding(
  mutation: Mutation = 'none',
  overrides: Partial<Record<string, (input: Row) => Value>> = {},
): Binding {
  return {
    target: {
      id: 'authored-fixture:addressing-model',
      kind: 'authored-fixture',
      pin: 'model-' + mutation,
      bindingSha256: sha256('addressing-model:' + mutation),
      operations: Object.values(OPS),
      limitations: ['Authored model control; establishes no WhatsApp or library behavior.'],
    },
    async invoke(operation, input) {
      const row = input as Row;
      const override = overrides[operation];
      if (override) return { value: override(row), evidence: { control: true } };
      if (operation === OPS.chatstateParse || operation === OPS.presenceParse)
        return {
          value: evaluateNodes(
            operation,
            (row.frames as Value[]).map((f) => decodeFrame(readBytes(f))),
            mutation,
          ),
          evidence: { control: true },
        };
      if (operation === OPS.chatstateBuild || operation === OPS.presenceBuild)
        return {
          value: {
            results: (row.requests as Row[]).map((r) => mutateBuild(operation, r, mutation)),
          },
          evidence: { control: true },
        };
      return { value: evaluate(operation, row, mutation), evidence: { control: true } };
    },
  };
}
async function run(suite: ContractSuite, binding: () => Binding) {
  return runContractSuite(suite, source, async () => binding(), { timeoutMs: 45000 });
}

test('suite identities, ordering bounds and contract hash are stable', async () => {
  assert.deepEqual(
    suites.map((s) => [s.id, s.version, s.tests.length]),
    [
      ['wa.identity.wid-v1', 1, 146],
      ['wa.identity.presence-chatstate-v1', 1, 43],
    ],
  );
  for (const s of suites) {
    assert.ok(s.tests.length <= 256);
    assert.equal(new Set(s.tests.map((t) => t.id)).size, s.tests.length);
    assert.ok(s.tests.every((t) => /^wa\.(identity|presence)\/[a-z0-9-]+@1$/.test(t.id)));
  }
  for (const [file, index] of [
    ['wa.identity.wid-v1.json', 0],
    ['wa.identity.presence-chatstate-v1.json', 1],
  ] as const) {
    const metadata = JSON.parse(
      await readFile(
        new URL('../metadata/expansion-20261115/addressing/' + file, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(metadata.schemaVersion, 1);
    assert.equal(metadata.id, suites[index]!.id);
    assert.equal(metadata.version, 1);
    assert.equal(metadata.file, 'tests/expansion-20261115-addressing.test.ts');
    assert.equal(
      metadata.contractFile,
      'contracts/expansion-20261115/addressing/identity.contract.ts',
    );
    assert.equal(metadata.contractSha256, sha256(source));
    assert.deepEqual(
      metadata.testIds,
      suites[index]!.tests.map((t) => t.id),
    );
  }
});

test('every operation batch stays within the portable 256-item and byte budgets', () => {
  for (const [, list] of plans)
    for (const plan of list)
      for (const row of plan.rows) {
        const items = Object.values(row.input).find(Array.isArray) as Value[];
        assert.ok(items.length >= 1 && items.length <= 256, plan.testId);
        assert.ok(Buffer.byteLength(JSON.stringify(row.input)) < 200000, plan.testId);
        assert.ok(Object.values(OPS).includes(row.operation as never));
      }
});

test('finite domains have their declared cardinalities', () => {
  assert.equal(deviceStrings.length, 119);
  assert.equal(new Set(deviceStrings).size, 119);
  assert.equal(new Set(gateAssignments.map((g) => JSON.stringify(g))).size, 8);
  const presence = plans.get('wa.identity.presence-chatstate-v1')!;
  const shards = (prefix: string) =>
    presence
      .filter((p) => p.testId.includes(prefix))
      .reduce((n, p) => n + (p.rows[0]!.input.frames as Value[]).length, 0);
  assert.equal(shards('generated-presence-product-shard'), 16 * 5 * 7 * 6);
  assert.equal(shards('generated-chatstate-product-shard'), 16 * 7 * 10);
});

test('literal known answers agree with the independently authored model', () => {
  let checked = 0;
  for (const [, list] of plans)
    for (const plan of list) {
      if (plan.testId.includes('generated-')) continue;
      const { operation, input, expected } = plan.rows[0]!;
      if (operation === OPS.chatstateParse || operation === OPS.presenceParse) {
        const nodes = (input.frames as Value[]).map((f) => decodeFrame(readBytes(f)));
        assert.deepEqual(expected[0], evaluateNodes(operation, nodes), plan.testId);
      } else if (operation === OPS.chatstateBuild || operation === OPS.presenceBuild) {
        const model = (input.requests as Row[]).map((r) => {
          const v = mutateBuild(operation, r, 'none') as Row;
          return { status: v.status, value: v.status === 'ok' ? (v.value as Row).node : null };
        });
        assert.deepEqual(expected[0], model, plan.testId);
      } else assert.deepEqual(expected[0], evaluate(operation, input), plan.testId);
      checked++;
    }
  assert.ok(checked >= 70, String(checked));
});

test('authored frames round-trip through the independent decoder', () => {
  const n: NodeIn = {
    tag: 'chatstate',
    attrs: [
      ['from', { pair: ['120363000000000000', 'g.us'] }],
      ['participant', { ad: [1, 3, '12345'] }],
    ],
    content: [{ tag: 'composing', attrs: [['media', { s: 'audio' }]], content: null }],
  };
  assert.deepEqual(decodeFrame(frameOf(n)), n);
  assert.deepEqual(
    Array.from(
      frameOf({ tag: 'zz', attrs: [['zz', { pair: [null, 'example.invalid'] }]], content: null }),
    ),
    Array.from(Buffer.from('00f803fc027a7afc027a7afa00fc0f6578616d706c652e696e76616c6964', 'hex')),
  );
  // The source requires a LID participant for FromBot; a PN participant falls back to FromUser.
  assert.equal(
    parseChatstate({
      tag: 'chatstate',
      attrs: [
        ['from', { s: '12345@s.whatsapp.net' }],
        ['participant', { s: '12345@s.whatsapp.net' }],
      ],
      content: [{ tag: 'paused', attrs: [], content: null }],
    })?.source,
    'FromUser',
  );
});

test('model spot checks pin hand-derived source semantics', () => {
  assert.equal(createWid('12345@msgr')?.server, 'lid');
  assert.equal(createWid('12345:0@c.us')?.device, undefined);
  assert.equal(createWid('call')?.device, null);
  assert.equal(createWid('12345:99@s.whatsapp.net')?.device, 99);
  assert.equal(createWid('12345:5@hosted'), null);
  assert.equal(outgoingJidText('12345:x@s.whatsapp.net'), '12345:NaN@s.whatsapp.net');
  assert.equal(outgoingJidText('12345'), '12345@undefined');
  assert.equal(outgoingJidText('12345:7@hosted.lid'), null);
});

test('green authored control passes every test in both suites', async () => {
  for (const suite of suites) {
    const result = await run(suite, () => modelBinding());
    const failed = result.cells.filter((c) => c.status !== 'pass');
    assert.deepEqual(
      failed.map((c) => [c.testId, c.status, c.reason]),
      [],
    );
    assert.equal(result.cells.length, suite.tests.length);
  }
});

test('every named mutation is killed by its declared tests', async () => {
  const spec = JSON.parse(
    await readFile(
      new URL('../fixtures/expansion-20261115/addressing/mutations.json', import.meta.url),
      'utf8',
    ),
  ) as { mutations: { id: Mutation; mustFail: string[] }[] };
  assert.equal(spec.mutations.length, 13);
  for (const m of spec.mutations) {
    const failed = new Set<string>();
    for (const suite of suites) {
      const result = await run(suite, () => modelBinding(m.id));
      for (const c of result.cells) {
        assert.notEqual(c.status, 'execution-error', `${m.id} ${c.testId} ${c.reason}`);
        if (c.status === 'assertion-failed') failed.add(c.testId);
      }
    }
    for (const id of m.mustFail) assert.ok(failed.has(id), `${m.id} survived ${id}`);
  }
});

test('null, absent and native zero stay distinct in parse observations', async () => {
  const suite = suites[0]!;
  const subset = {
    ...suite,
    tests: suite.tests.filter((t) =>
      ['wa.identity/source-characterization-parse-call@1', 'wa.identity/parse-pn-user@1'].includes(
        t.id,
      ),
    ),
  };
  const nullForAbsent = await run(subset, () =>
    modelBinding('none', {
      [OPS.widParse]: (input) => {
        const v = evaluate(OPS.widParse, input) as { results: { value: Row }[] };
        for (const r of v.results)
          if (r.value) r.value.device = r.value.device === null ? { $type: 'absent' } : null;
        return v as unknown as Value;
      },
    }),
  );
  assert.deepEqual(
    nullForAbsent.cells.map((c) => c.status),
    ['assertion-failed', 'assertion-failed'],
  );
  const zeroForAbsent = await run(subset, () =>
    modelBinding('none', {
      [OPS.widParse]: (input) => {
        const v = evaluate(OPS.widParse, input) as { results: { value: Row }[] };
        for (const r of v.results) if (r.value) r.value.device = 0;
        return v as unknown as Value;
      },
    }),
  );
  assert.deepEqual(
    zeroForAbsent.cells.map((c) => c.status),
    ['assertion-failed', 'assertion-failed'],
  );
});

test('unsupported operations remain visible binding gaps, never passes', async () => {
  const suite = suites[1]!;
  const gap = await run({ ...suite, tests: suite.tests.slice(0, 3) }, () => {
    const b = modelBinding();
    return {
      ...b,
      async invoke() {
        throw new BindingUnavailable('control.presence-parser-native-api-unavailable');
      },
    };
  });
  assert.deepEqual(
    gap.cells.map((c) => c.status),
    ['binding-unavailable', 'binding-unavailable', 'binding-unavailable'],
  );
  const undeclared = await run({ ...suite, tests: suite.tests.slice(0, 1) }, () => ({
    ...modelBinding(),
    target: { ...modelBinding().target, operations: [OPS.widParse] },
  }));
  assert.equal(undeclared.cells[0]!.status, 'binding-unavailable');
  const crash = await run({ ...suite, tests: suite.tests.slice(0, 1) }, () => ({
    ...modelBinding(),
    async invoke() {
      throw Error('control-native-crash');
    },
  }));
  assert.equal(crash.cells[0]!.status, 'execution-error');
});
