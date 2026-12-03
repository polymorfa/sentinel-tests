import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalWireAttributeSuite,
  criticalWireAttributeScope,
} from '../contracts/critical-wire-attributes.contract.ts';

const suite = criticalWireAttributeSuite({
  contractTest: (id, run) => ({ id, run }),
  bytes: (value) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
});
test('attribute manifest binds all assertions and keeps presence policy and server gaps explicit', async () => {
  const source = await readFile(
    new URL('../contracts/critical-wire-attributes.contract.ts', import.meta.url),
  );
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-wire-attributes.json', import.meta.url),
      'utf8',
    ),
  );
  assert.deepEqual(metadata, {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'Shared string attribute presence and encoding contracts',
    file: 'tests/critical-wire-attributes.test.ts',
    contractFile: 'contracts/critical-wire-attributes.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: criticalWireAttributeScope.operations,
    testIds: suite.tests.map((t) => t.id),
    properties: criticalWireAttributeScope.properties,
    gaps: criticalWireAttributeScope.gaps,
    inputDomains: {
      attributesPerNode: 1,
      attributeKey: 'zq',
      stringValues: ['', 'λ', '12345', 'DEADBEEF'],
      emptyStringContentStates: ['null', 'empty-bytes', 'nonempty-bytes'],
    },
  });
  assert.equal(suite.tests.length, 12);
  assert.equal(new Set(suite.tests.map((t) => t.id)).size, 12);
});
test('attribute assertions detect a synthetic adapter that drops every attribute', async () => {
  let failures = 0;
  for (const row of suite.tests) {
    try {
      await row.run({
        subject: { invoke: async () => ({ tag: 'q', attrs: [], content: null }) },
        assert: {
          equal: (a, e) => assert.deepEqual(a, e),
          bytesEqual: (a, e) => assert.deepEqual(a, e),
        },
      });
    } catch {
      failures++;
    }
  }
  assert.equal(failures, 12);
});
