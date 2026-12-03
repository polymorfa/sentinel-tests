import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalNoiseSuite,
  criticalNoiseScope,
  criticalNoiseProvenance,
} from '../contracts/critical-noise.contract.ts';
const suite = criticalNoiseSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('Noise manifest binds immutable executable rules, independent oracle and bounded coverage', async () => {
  const source = await readFile(
    new URL('../contracts/critical-noise.contract.ts', import.meta.url),
  );
  const manifest = JSON.parse(
    await readFile(new URL('../metadata/contracts/critical-noise.json', import.meta.url), 'utf8'),
  );
  const expected = {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'Noise symmetric sequence independent known answers and rejection rules',
    file: 'tests/critical-noise.test.ts',
    contractFile: 'contracts/critical-noise.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: [criticalNoiseScope.operation],
    testIds: suite.tests.map((t) => t.id),
    properties: criticalNoiseScope.properties,
    inputDomains: criticalNoiseScope.finiteDomains,
    oracleProvenance: criticalNoiseProvenance,
    gaps: criticalNoiseScope.gaps,
    oracleBoundaries: {
      publishedCiphertexts:
        'Independent published Cacophony transcript known answers with supplied DH contributions.',
      postFailureReuse:
        'Selected raw-method source characterization, not normative CipherState conformance or a qualified handshake caller state-discard policy.',
      bootstrap:
        'Original factories execute in a derived runtime using a source-exact entry-linked first-party helper IIFE. Independently pinned asset differs from archive-captured bootstrap assets; whole-bootstrap qualification is absent.',
    },
  };
  const validate = (value: unknown) => assert.deepEqual(value, expected);
  validate(manifest);
  for (const mutation of [
    { ...manifest, contractSha256: '0'.repeat(64) },
    { ...manifest, testIds: manifest.testIds.slice(1) },
    { ...manifest, operations: ['wa.noise.full-security@1'] },
    { ...manifest, oracleProvenance: { ...manifest.oracleProvenance, fileSha256: '0'.repeat(64) } },
    { ...manifest, gaps: [] },
    { ...manifest, inputDomains: { ...manifest.inputDomains, properCiphertextPrefixes: 47 } },
    {
      ...manifest,
      oracleBoundaries: { ...manifest.oracleBoundaries, bootstrap: 'whole-bootstrap-qualified' },
    },
  ])
    assert.throws(() => validate(mutation));
});
test('every Noise rule detects an authored wrong observation; this control does not qualify an implementation', async () => {
  assert.equal(suite.tests.length, 61);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 61);
  for (const row of suite.tests)
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ steps: [] }) },
        assert: { equal: (a, e) => assert.deepEqual(a, e), bytesEqual: () => assert.fail() },
      }),
    );
});
test('Noise rejection rules never reinterpret infrastructure failure as authentication rejection', async () => {
  for (const row of suite.tests) {
    const fault = Object.assign(Error('sandbox unavailable'), { status: 'execution-error' });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw fault;
          },
        },
        assert: { equal: () => assert.fail(), bytesEqual: () => assert.fail() },
      }),
      (e) => e === fault,
    );
  }
});
