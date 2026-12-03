import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  groupsSuites,
  authorityOracle,
  metadataOracle,
  typeOracle,
  groupOperations,
} from '../contracts/expansion-20261115/groups/groups.contract.ts';
import {
  contractTest,
  runContractSuite,
  type ContractSuite,
} from '../support/conformance/runner.ts';
import type { Binding } from '../support/conformance/protocol.ts';
import { copyValue, type Value } from '../support/conformance/values.ts';
const suites = groupsSuites({ contractTest });
const source = await readFile(
  new URL('../contracts/expansion-20261115/groups/groups.contract.ts', import.meta.url),
);

// Capturing a runner expectation produces a control fixture, never a WA/library observation.
async function controlPlans(suite: ContractSuite) {
  const plans = [];
  for (const t of suite.tests) {
    const rows: { operation: string; input: Value; expected?: Value }[] = [];
    await t.run({
      subject: {
        async invoke(operation, input) {
          rows.push({ operation, input });
          return null;
        },
      },
      assert: {
        equal(_actual, expected) {
          rows.at(-1)!.expected = structuredClone(expected);
        },
        bytesEqual() {
          throw Error('unexpected-byte-assertion');
        },
      },
    });
    assert.ok(rows.length > 0);
    assert.ok(rows.every((r) => Object.hasOwn(r, 'expected')));
    plans.push({ testId: t.id, rows });
  }
  return plans;
}
function fixtureFactory(plans: Awaited<ReturnType<typeof controlPlans>>, fault = false) {
  let index = 0;
  return async (): Promise<Binding> => {
    const plan = plans[index++]!;
    let row = 0;
    return {
      target: {
        id: 'groups-authored-control',
        kind: 'authored-fixture',
        pin: 'control-v1',
        bindingSha256: 'a'.repeat(64),
        operations: Object.values(groupOperations),
        limitations: ['Runner controls only; no WhatsApp or native library executed.'],
      },
      async invoke(operation, input) {
        const item = plan.rows[row++]!;
        assert.equal(operation, item.operation);
        assert.deepEqual(copyValue(input), copyValue(item.input));
        assert.ok(!Object.hasOwn(input as object, 'expected'));
        return {
          value: fault ? { syntheticMutation: true } : item.expected!,
          evidence: { synthetic: true },
        };
      },
      async close() {
        if (!fault) assert.equal(row, plan.rows.length);
      },
    };
  };
}

test('groups fixed authority anchors and all blocked states', () => {
  assert.deepEqual(authorityOracle('DEFAULT', 'member', 0), {
    subject: true,
    description: true,
    property: false,
    ephemeral: true,
  });
  assert.deepEqual(authorityOracle('COMMUNITY', 'member', 0), {
    subject: false,
    description: false,
    property: false,
    ephemeral: true,
  });
  assert.deepEqual(authorityOracle('LINKED_ANNOUNCEMENT_GROUP', 'admin', 0), {
    subject: false,
    description: true,
    property: false,
    ephemeral: true,
  });
  assert.deepEqual(authorityOracle('DEFAULT', 'member', 1), {
    subject: false,
    description: false,
    property: false,
    ephemeral: false,
  });
  for (const kind of [
    'DEFAULT',
    'COMMUNITY',
    'LINKED_SUBGROUP',
    'LINKED_ANNOUNCEMENT_GROUP',
    'LINKED_GENERAL_GROUP',
  ])
    for (const role of ['absent', 'member', 'admin', 'superadmin'])
      for (const flag of [2, 4, 8, 15])
        assert.deepEqual(authorityOracle(kind, role, flag), {
          subject: false,
          description: false,
          property: false,
          ephemeral: false,
        });
});
test('groups kind priority anchors include malformed empty parent', () => {
  assert.equal(typeOracle(null, true, false, false), 'COMMUNITY');
  assert.equal(typeOracle('', true, false, false), 'LINKED_SUBGROUP');
  assert.equal(typeOracle('parent', true, false, true), 'LINKED_GENERAL_GROUP');
  assert.equal(typeOracle('parent', true, true, true), 'LINKED_ANNOUNCEMENT_GROUP');
});
test('groups decoder oracle preserves order, duplicate identity, role null and zero', () => {
  const output = metadataOracle(0, ['member', 'admin'], ['same', 'same']) as {
    fields: Record<string, Value>;
  };
  assert.deepEqual(output.fields.size, { kind: 'value', value: 2 });
  assert.deepEqual(output.fields.ephemeralDuration, { kind: 'undefined' });
  const participants = (output.fields.participants as { value: Value[] }).value;
  assert.equal(participants.length, 2);
  assert.deepEqual((participants[0] as Record<string, Value>).admin, { kind: 'null' });
  assert.deepEqual((participants[1] as Record<string, Value>).admin, {
    kind: 'value',
    value: 'admin',
  });
});
test('groups case identities and finite model cardinalities are explicit', () => {
  assert.deepEqual(
    suites.map((s) => s.tests.length),
    [20, 100, 106, 64, 12, 12, 224],
  );
  const ids = suites.flatMap((s) => s.tests.map((t) => t.id));
  assert.equal(new Set(ids).size, ids.length);
});
for (const suite of suites) {
  test(`${suite.id}: authored runner green and retained red control`, async () => {
    const plans = await controlPlans(suite);
    const result = await runContractSuite(suite, source, fixtureFactory(plans));
    assert.ok(
      result.cells.every((c) => c.status === 'pass'),
      JSON.stringify(result.cells.find((c) => c.status !== 'pass')),
    );
    assert.ok(result.cells.every((c) => c.target?.kind === 'authored-fixture'));
    const first = { ...suite, tests: suite.tests.slice(0, 1) };
    const red = await runContractSuite(first, source, fixtureFactory(plans.slice(0, 1), true));
    assert.equal(red.cells[0]!.status, 'assertion-failed');
    assert.equal(red.cells[0]!.assertions[0]!.pass, false);
  });
}
test('groups missing binding stays unavailable and implementation faults stay errors', async () => {
  const suite = { ...suites[0]!, tests: suites[0]!.tests.slice(0, 1) };
  const target = {
    id: 'control',
    kind: 'authored-fixture' as const,
    pin: 'v1',
    bindingSha256: 'b'.repeat(64),
    operations: [],
    limitations: ['Control only'],
  };
  const unavailable = await runContractSuite(suite, source, async () => ({
    target,
    async invoke() {
      throw Error('unreachable');
    },
  }));
  assert.equal(unavailable.cells[0]!.status, 'binding-unavailable');
  const failed = await runContractSuite(suite, source, async () => ({
    target: { ...target, operations: Object.values(groupOperations) },
    async invoke() {
      throw Error('synthetic native fault');
    },
  }));
  assert.equal(failed.cells[0]!.status, 'execution-error');
});

test('groups public admission metadata binds exact authored source and ordered case IDs', async () => {
  const { digest } = await import('../support/conformance/runner.ts');
  for (const suite of suites) {
    const meta = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/groups/${suite.id}.json`, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(meta.schemaVersion, 1);
    assert.equal(meta.id, suite.id);
    assert.equal(meta.contractSha256, digest(source));
    assert.equal(meta.contractFile, 'contracts/expansion-20261115/groups/groups.contract.ts');
    assert.deepEqual(
      meta.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.equal(meta.gateInventory.complete, false);
  }
});
