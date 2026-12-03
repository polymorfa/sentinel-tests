import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalSignalV2Suite,
  criticalSignalV2Scope,
  criticalSignalV2PublishedInputs,
  criticalSignalV2Provenance,
  criticalSignalV2Groups,
} from '../contracts/critical-signal-v2.contract.ts';
const suite = criticalSignalV2Suite({ contractTest: (id, run) => ({ id, run }) });
const sha = (v: Uint8Array) => createHash('sha256').update(v).digest('hex');

test('Signal V2 admission binds the complete executable selection, independent vector provenance and immutable V1 migration', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-signal-v2.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(metadata.id, suite.id);
  assert.equal(metadata.version, suite.version);
  assert.equal(
    metadata.contractSha256,
    sha(await readFile(new URL('../contracts/critical-signal-v2.contract.ts', import.meta.url))),
  );
  assert.deepEqual(
    metadata.testIds,
    suite.tests.map((row) => row.id),
  );
  assert.equal(metadata.testIds.length, 79);
  assert.deepEqual(metadata.operations, criticalSignalV2Scope.operations);
  assert.deepEqual(metadata.properties, criticalSignalV2Scope.properties);
  assert.deepEqual(metadata.inputDomains, criticalSignalV2Scope.finiteDomains);
  assert.deepEqual(metadata.oracleProvenance, criticalSignalV2Provenance);
  assert.equal(
    sha(await readFile(new URL('../' + metadata.vectorLicense.licenseFile, import.meta.url))),
    metadata.vectorLicense.licenseSha256,
  );
  assert.deepEqual(metadata.gaps, criticalSignalV2Scope.gaps);
  assert.equal(
    sha(await readFile(new URL('../contracts/critical-signal.contract.ts', import.meta.url))),
    metadata.migration.priorSha256,
  );
  assert.deepEqual(
    metadata.groups.map((group: { id: string }) => group.id),
    criticalSignalV2Groups.map((group) => group.id),
  );
  assert.deepEqual(
    metadata.groups.map((group: { testIds: string[] }) => group.testIds.length),
    [77, 1, 1],
  );
});

test('the finite MAC model flips all and only the 64 inner authentication bits and retains the original recovery ciphertext', async () => {
  const baseline = Buffer.from(criticalSignalV2PublishedInputs.messages[0], 'hex');
  const rows = suite.tests.filter((row) => row.id.includes('/mac-bit-'));
  assert.equal(rows.length, 64);
  const seen = new Set<string>();
  for (const row of rows) {
    let input: Record<string, unknown> | undefined;
    const marker = Error('authored operation capture only');
    await assert.rejects(
      row.run({
        subject: {
          async invoke(_operation, value) {
            input = value as Record<string, unknown>;
            throw marker;
          },
        },
        assert: {
          equal() {
            assert.fail('capture must stop before assertions');
          },
        },
      }),
      (error) => error === marker,
    );
    const actions = input!.actions as string[];
    assert.equal(actions.length, 2);
    assert.equal(actions[1], criticalSignalV2PublishedInputs.messages[0]);
    assert.equal(Object.hasOwn(input!, 'expected'), false);
    assert.equal(Object.hasOwn(input!, 'plaintext'), false);
    const changed = Buffer.from(actions[0]!, 'hex');
    assert.equal(changed.length, baseline.length);
    const differing = Array.from(changed.keys()).filter(
      (index) => changed[index] !== baseline[index],
    );
    assert.equal(differing.length, 1);
    const index = differing[0]!;
    assert.ok(index >= 282 && index < 290);
    const bit = changed[index]! ^ baseline[index]!;
    assert.equal(bit & (bit - 1), 0);
    seen.add(index + ':' + bit);
    assert.deepEqual(changed.subarray(290), baseline.subarray(290));
  }
  assert.equal(seen.size, 64);
});

test('authored wrong observations fail every Signal assertion and provider faults remain errors', async () => {
  for (const row of suite.tests) {
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ steps: [] }) },
        assert: { equal: (a, e) => assert.deepEqual(a, e) },
      }),
    );
    const fault = Error('authored unavailable provider');
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: {
          equal() {
            assert.fail();
          },
        },
      }),
      (error) => error === fault,
    );
  }
});
