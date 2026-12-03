import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalProtobufV2Suite,
  criticalProtobufV2Scope,
} from '../contracts/critical-protobuf-v2.contract.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import { bytes, readBytes } from '../support/conformance/values.ts';

const tests = criticalProtobufV2Suite({ contractTest, bytes });
const suite = { id: criticalProtobufV2Scope.id, version: criticalProtobufV2Scope.version, tests };
const source = await readFile(
  new URL('../contracts/critical-protobuf-v2.contract.ts', import.meta.url),
);
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex');

test('protobuf metadata binds the complete immutable assertions, prior oracle and explicit policy gaps', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-protobuf-v2.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(metadata.contractSha256, hash(source));
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, 2);
  assert.deepEqual(
    metadata.testIds,
    tests.map((t) => t.id),
  );
  assert.equal(tests.length, 17);
  assert.equal(
    hash(await readFile(new URL('../contracts/critical-protobuf.contract.ts', import.meta.url))),
    metadata.parent.sourceSha256,
  );
  assert.equal(metadata.classification.schemaPolicyCharacterizationTestIds.length, 3);
  assert.deepEqual(metadata.gaps, [...criticalProtobufV2Scope.gaps]);
});

test('literal published protobuf150 and the complete declared one-byte integer model are retained as executable assertions', async () => {
  const inspect = async (id: string) => {
    const row = tests.find((t) => t.id.includes(id))!;
    let expected: any, input: any;
    await row.run({
      subject: {
        invoke: async (_operation, value) => {
          input = value;
          return { results: [] };
        },
      },
      assert: {
        equal: (_actual, value) => {
          expected = value;
        },
      },
    });
    return { input, expected };
  };
  const literal = await inspect('.encode/literal-wire');
  assert(
    literal.input.cases.some((c: any) => c.schema === 'version' && c.message.version === '150'),
  );
  assert(
    literal.expected.some(
      (c: any) =>
        c.status === 'encoded' && Buffer.from(readBytes(c.wire)).toString('hex') === '089601',
    ),
  );
  const finite = await inspect('.encode/finite-uint8');
  assert.equal(finite.input.cases.length, 256);
  assert.deepEqual(
    finite.input.cases.map((c: any) => c.message.version),
    Array.from({ length: 256 }, (_, i) => String(i)),
  );
});

test('authored wrong observations and provider faults cannot pass any protobuf rule; this is not vendor execution', async () => {
  const target = {
    id: 'authored-protobuf-control',
    kind: 'authored-fixture' as const,
    pin: 'synthetic',
    bindingSha256: 'a'.repeat(64),
    operations: [...criticalProtobufV2Scope.operations],
    limitations: ['Authored assertion control only.'],
  };
  const wrong = await runContractSuite(suite, source, async () => ({
    target,
    invoke: async () => ({ value: { results: [] }, evidence: { kind: 'authored-control' } }),
  }));
  assert.equal(wrong.summary.pass, 0);
  assert.equal(wrong.summary['assertion-failed'], 17);
  const fault = await runContractSuite(suite, source, async () => ({
    target,
    invoke: async () => {
      throw Error('authored provider unavailable');
    },
  }));
  assert.equal(fault.summary['execution-error'], 17);
  assert.equal(fault.summary.pass, 0);
});
