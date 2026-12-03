import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { bytes, copyValue } from '../support/conformance/values.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import type { Binding } from '../support/conformance/protocol.ts';
import {
  fromHex,
  littleEndian,
  unsignedVarint,
  signedVarint,
  protobufExpansionGroups,
  protobufExpansionSuite,
  type Value,
} from '../contracts/expansion-20261115/protobuf/schema-scalars-v1.contract.ts';
const suite = protobufExpansionSuite({ contractTest, bytes });
test('independent published wire arithmetic and signed fixed-width literals', () => {
  assert.equal(unsignedVarint(150n), '9601');
  assert.equal(unsignedVarint((1n << 64n) - 1n), 'ffffffffffffffffff01');
  assert.equal(signedVarint(-1n), 'ffffffffffffffffff01');
  assert.equal(littleEndian(-1n, 4), 'ffffffff');
  assert.equal(littleEndian(-(1n << 63n), 8), '0000000000000080');
  assert.equal(littleEndian(0x01020304n, 4), '04030201');
  assert.throws(() => unsignedVarint(-1n));
  assert.throws(() => signedVarint(1n << 63n));
  assert.throws(() => fromHex('f'));
  assert.throws(() => fromHex('xx'));
});
test('all declared finite domains are exhausted without duplicate vector IDs', () => {
  const groups = protobufExpansionGroups(bytes);
  assert.equal(new Set(groups.map((g) => g.id)).size, groups.length);
  assert.equal(groups.find((g) => g.id === 'finite-signed-byte-model')!.vectors.length, 256);
  for (const id of ['ephemeral-presence-product', 'mute-two-boolean-presence-product'])
    assert.equal(groups.find((g) => g.id === id)!.vectors.length, 9);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, suite.tests.length);
  for (const group of groups) for (const v of group.vectors) copyValue(v.message);
});
// A fixture table checks runner/assertion wiring only. It never represents a WA/library result.
const canonical = (v: unknown): string =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === 'object' && !Array.isArray(x)
      ? Object.fromEntries(
          Object.keys(x)
            .sort()
            .map((k) => [k, x[k]]),
        )
      : x,
  );
function fixture(): Binding {
  const encode = new Map<string, Value>(),
    decode = new Map<string, Value>();
  for (const group of protobufExpansionGroups(bytes))
    for (const v of group.vectors) {
      encode.set(canonical([v.schema, v.message]), { wire: bytes(fromHex(v.wire)) });
      decode.set(canonical([v.schema, bytes(fromHex(v.wire))]), { message: v.message });
    }
  return {
    target: {
      id: 'authored-protobuf-oracle-control',
      kind: 'authored-fixture',
      pin: '1',
      bindingSha256: 'a'.repeat(64),
      operations: ['wa.protobuf.schema-encode@1', 'wa.protobuf.schema-decode@1'],
      limitations: ['Fixture table only; zero original/library execution coverage.'],
    },
    async invoke(op, input) {
      const cases = (input as { cases: { schema: string; message: Value; wire: Value }[] }).cases;
      return {
        value: cases.map((c) => {
          const row = (op.includes('encode') ? encode : decode).get(
            canonical([c.schema, op.includes('encode') ? c.message : c.wire]),
          );
          if (!row) throw Error('control-not-defined');
          return row;
        }),
        evidence: { control: true },
      };
    },
  };
}
test('generated assertion groups pass through real shared runner against explicitly synthetic table', async () => {
  const groupIds = protobufExpansionGroups(bytes).map((g) => g.id);
  const selected = {
    ...suite,
    tests: suite.tests.filter((t) =>
      groupIds.some(
        (id) => t.id.startsWith('encode/' + id + '/') || t.id.startsWith('decode/' + id + '/'),
      ),
    ),
  };
  const source = await readFile(
    new URL(
      '../contracts/expansion-20261115/protobuf/schema-scalars-v1.contract.ts',
      import.meta.url,
    ),
  );
  const result = await runContractSuite(selected, source, async () => fixture());
  assert.equal(result.summary.pass, selected.tests.length);
  assert.equal(result.summary['assertion-failed'], 0);
  assert.equal(result.summary['execution-error'], 0);
});
test('every contract cell detects a constant empty-output mutant', async () => {
  for (const t of suite.tests)
    await assert.rejects(() =>
      t.run({
        subject: {
          async invoke() {
            return [];
          },
        },
        assert: { equal: assert.deepStrictEqual },
      }),
    );
});
test('one wire bit mutation is caught independently of the decoder', async () => {
  const t = suite.tests.find((t) => t.id === 'encode/ephemeral-sfixed32-boundaries/0')!;
  await assert.rejects(() =>
    t.run({
      subject: {
        async invoke(op, input) {
          const observed = await fixture().invoke(op, input, new AbortController().signal);
          const rows = structuredClone(observed.value) as { wire: Value }[];
          rows[0]!.wire = bytes(fromHex('0d01000000'));
          return rows;
        },
      },
      assert: { equal: assert.deepStrictEqual },
    }),
  );
});
test('immutable metadata binds the ordered executable selection', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/expansion-20261115/protobuf/schema-scalars-v1.json', import.meta.url),
      'utf8',
    ),
  );
  const source = await readFile(
    new URL(
      '../contracts/expansion-20261115/protobuf/schema-scalars-v1.contract.ts',
      import.meta.url,
    ),
  );
  assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((t) => t.id),
  );
});

test('independent literal fixtures agree with generated known-wire oracle', async () => {
  const known = JSON.parse(
    await readFile(
      new URL('../fixtures/expansion-20261115/protobuf/known-answers-v1.json', import.meta.url),
      'utf8',
    ),
  );
  const vectors = protobufExpansionGroups(bytes).flatMap((g) => g.vectors);
  for (const row of known.vectors) {
    const v = vectors.find(
      (v) => v.schema === row.schema && canonical(v.message) === canonical(row.message),
    );
    assert.ok(v, row.schema);
    assert.equal(v.wire, row.wire);
  }
});

test('all contract cells propagate provider failures before recording assertions', async () => {
  for (const t of suite.tests) {
    let assertions = 0;
    await assert.rejects(
      () =>
        t.run({
          subject: {
            async invoke() {
              throw Error('unavailable-original-provider');
            },
          },
          assert: {
            equal() {
              assertions++;
            },
          },
        }),
      /unavailable-original-provider/,
    );
    assert.equal(assertions, 0);
  }
});
