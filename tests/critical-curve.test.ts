import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalCurveSuite,
  criticalCurveScope,
  criticalCurveProvenance,
} from '../contracts/critical-curve.contract.ts';
const suite = criticalCurveSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('curve manifest binds the ordinary executable assertions and explicit finite domain', async () => {
  const source = await readFile(
    new URL('../contracts/critical-curve.contract.ts', import.meta.url),
  );
  const manifest = JSON.parse(
    await readFile(new URL('../metadata/contracts/critical-curve.json', import.meta.url), 'utf8'),
  );
  const expected = {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'X25519 published known answers and finite input normalization',
    file: 'tests/critical-curve.test.ts',
    contractFile: 'contracts/critical-curve.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: criticalCurveScope.operations,
    testIds: suite.tests.map((t) => t.id),
    properties: criticalCurveScope.properties,
    inputDomains: criticalCurveScope.finiteDomains,
    oracleProvenance: criticalCurveProvenance,
    gaps: criticalCurveScope.gaps,
  };
  assert.deepEqual(manifest, expected);
  for (const mutation of [
    { ...manifest, contractSha256: '0'.repeat(64) },
    { ...manifest, testIds: manifest.testIds.slice(1) },
    { ...manifest, operations: ['wa.noise.full-handshake@1'] },
    { ...manifest, gaps: [] },
    { ...manifest, inputDomains: { ...manifest.inputDomains, scalarAssignmentsPerBackground: 31 } },
  ])
    assert.throws(() => assert.deepEqual(mutation, expected));
});
test('each curve rule detects authored wrong bytes and preserves infrastructure failure', async () => {
  assert.equal(suite.tests.length, 21);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 21);
  for (const row of suite.tests) {
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => ({
            $type: 'bytes',
            base64: Buffer.alloc(32, 255).toString('base64'),
          }),
        },
        assert: {
          bytesEqual: (a, e) =>
            assert.deepEqual(
              Buffer.from((a as { base64: string }).base64, 'base64'),
              Buffer.from(e),
            ),
        },
      }),
    );
    const fault = Object.assign(Error('sandbox unavailable'), { status: 'execution-error' });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: { bytesEqual: () => assert.fail() },
      }),
      (e) => e === fault,
    );
  }
});
test('authored generator inspection enumerates the entire stated normalization product, without claiming target execution', async () => {
  for (const row of suite.tests.filter((t) => /scalar-clamp-all32|joint-all32/.test(t.id))) {
    const inputs: string[] = [];
    await row.run({
      subject: {
        invoke: async (_operation, input) => {
          inputs.push(JSON.stringify(input));
          return null;
        },
      },
      assert: { bytesEqual: () => {} },
    });
    assert.equal(inputs.length, 32);
    assert.equal(new Set(inputs).size, 32);
  }
  assert.equal(
    criticalCurveScope.finiteDomains.publicNormalizationInputs +
      criticalCurveScope.finiteDomains.agreementNormalizationInputs,
    192,
  );
});
