import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { criticalWireSuite, criticalWireScope } from '../contracts/critical-wire.contract.ts';
import { validateCriticalWireManifest } from '../contracts/critical-wire-manifest.ts';

test('critical wire manifest binds exact executable assertions, selection and coverage limits', async () => {
  const suite = criticalWireSuite({
    contractTest: (id, run) => ({ id, run }),
    bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
  });
  const source = await readFile(new URL('../contracts/critical-wire.contract.ts', import.meta.url));
  const manifest = JSON.parse(
    await readFile(new URL('../metadata/contracts/critical-wire.json', import.meta.url), 'utf8'),
  );
  const expected = {
    id: suite.id,
    version: suite.version,
    sha256: createHash('sha256').update(source).digest('hex'),
    testIds: suite.tests.map((t) => t.id),
    operations: criticalWireScope.operations,
    properties: criticalWireScope.properties,
    gaps: criticalWireScope.gaps,
  };
  validateCriticalWireManifest(manifest, expected);
  const mutations = [
    { ...manifest, contractSha256: '0'.repeat(64) },
    { ...manifest, version: 2 },
    { ...manifest, contractFile: '/etc/passwd' },
    { ...manifest, testIds: manifest.testIds.slice(1) },
    { ...manifest, testIds: [...manifest.testIds, manifest.testIds[0]] },
    { ...manifest, operations: [...manifest.operations, 'wa.crypto.all@1'] },
    { ...manifest, properties: ['100% of all protocol behavior proven'] },
    { ...manifest, gaps: ['No gaps'] },
    { ...manifest, inputDomains: { ...manifest.inputDomains, protobufAssignments: 1 } },
    { ...manifest, shell: 'arbitrary command' },
  ];
  for (const mutation of mutations)
    assert.throws(() => validateCriticalWireManifest(mutation, expected), TypeError);
});

test('critical wire contracts reject deliberately wrong observations for every row', async () => {
  const suite = criticalWireSuite({
    contractTest: (id, run) => ({ id, run }),
    bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
  });
  assert.equal(suite.id, 'wa.critical-wire');
  assert.equal(suite.tests.length, 81);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 81);
  let failures = 0;
  for (const row of suite.tests) {
    try {
      await row.run({
        subject: { invoke: async () => ({ incorrect: true }) },
        assert: {
          equal: (actual, expected) => assert.deepEqual(actual, expected),
          bytesEqual: (actual, expected) => assert.deepEqual(actual, expected),
        },
      });
    } catch {
      failures++;
    }
  }
  assert.equal(failures, suite.tests.length);
  assert.equal(criticalWireScope.seed, 0x51e17e1);
  assert.ok(criticalWireScope.gaps.length > 0);
});

test('malformed wire contracts do not accept infrastructure errors as decoder rejection', async () => {
  const suite = criticalWireSuite({
    contractTest: (id, run) => ({ id, run }),
    bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
  });
  const rows = suite.tests.filter((t) => t.id.startsWith('wa.critical-wire.reject/'));
  assert.equal(rows.length, 17);
  for (const row of rows) {
    const infrastructure = Object.assign(new Error('Container unavailable'), {
      status: 'execution-error',
    });
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw infrastructure;
          },
        },
        assert: {
          equal: () => assert.fail('Infrastructure fault reached assertion'),
          bytesEqual: () => assert.fail(),
        },
      }),
      (error) => error === infrastructure,
    );
  }
});
