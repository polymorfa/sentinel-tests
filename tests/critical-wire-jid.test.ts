import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalWireJidSuite,
  criticalWireJidScope,
} from '../contracts/critical-wire-jid.contract.ts';
const suite = criticalWireJidSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('JID metadata binds exact executable rules and separates source characterization from byte grammar', async () => {
  const source = await readFile(
    new URL('../contracts/critical-wire-jid.contract.ts', import.meta.url),
  );
  const manifest = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-wire-jid.json', import.meta.url),
      'utf8',
    ),
  );
  const validate = (m: typeof manifest) => {
    assert.equal(m.schemaVersion, 1);
    assert.equal(m.id, suite.id);
    assert.equal(m.version, 1);
    assert.equal(m.file, 'tests/critical-wire-jid.test.ts');
    assert.equal(m.contractFile, 'contracts/critical-wire-jid.contract.ts');
    assert.equal(m.contractSha256, createHash('sha256').update(source).digest('hex'));
    assert.deepEqual(m.operations, criticalWireJidScope.operations);
    assert.deepEqual(
      m.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.deepEqual(m.properties, criticalWireJidScope.properties);
    assert.deepEqual(m.gaps, criticalWireJidScope.gaps);
    assert.deepEqual(m.inputDomains, criticalWireJidScope.domains);
    assert.deepEqual(
      m.classification.sourceCharacterizationTestIds,
      suite.tests.filter((t) => t.id.includes('source-characterization')).map((t) => t.id),
    );
    assert.deepEqual(
      m.classification.literalFramingTestIds,
      suite.tests.filter((t) => !t.id.includes('source-characterization')).map((t) => t.id),
    );
    assert.match(m.classification.limits, /not normative/);
    assert.equal(m.oracleBasis.length, 2);
  };
  validate(manifest);
  for (const mutation of [
    { ...manifest, contractSha256: '0'.repeat(64) },
    { ...manifest, operations: ['wa.jid.guessed@1'] },
    { ...manifest, gaps: [] },
    {
      ...manifest,
      classification: { ...manifest.classification, sourceCharacterizationTestIds: [] },
    },
    { ...manifest, inputDomains: { ...manifest.inputDomains, deviceByteValues: 255 } },
  ])
    assert.throws(() => validate(mutation));
});
test('all JID rows reject authored wrong observations and propagate infrastructure errors', async () => {
  assert.equal(suite.tests.length, 54);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 54);
  for (const row of suite.tests) {
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ results: [] }) },
        assert: { equal: (a, e) => assert.deepEqual(a, e), bytesEqual: () => assert.fail() },
      }),
    );
    const error = Object.assign(Error('native runtime missing'), { status: 'execution-error' });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw error;
          },
        },
        assert: { equal: () => assert.fail(), bytesEqual: () => assert.fail() },
      }),
      (e) => e === error,
    );
  }
});
