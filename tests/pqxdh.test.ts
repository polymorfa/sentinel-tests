import test from 'node:test';
import assert from 'node:assert/strict';
import { pqxdhSuite } from '../contracts/pqxdh.contract.ts';
const suite = pqxdhSuite();
// Negative controls validate authored assertions, never report target conformance.
for (const row of suite.tests)
  test(row.id + ' rejects wrong observations', async () => {
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ wrong: true }) },
        assert: { equal: assert.deepStrictEqual, bytesEqual: assert.deepStrictEqual },
      }),
    );
    await assert.rejects(
      row.run({
        subject: {
          invoke: async () => {
            throw new Error('unsupported capability');
          },
        },
        assert: { equal: assert.deepStrictEqual, bytesEqual: assert.deepStrictEqual },
      }),
      /unsupported capability/,
    );
  });

test('manifest binds the full case inputs, ordered IDs and executable contract', async () => {
  const { readFile } = await import('node:fs/promises');
  const { createHash } = await import('node:crypto');
  const root = new URL('../', import.meta.url);
  const manifest = JSON.parse(
    await readFile(new URL('metadata/contracts/pqxdh.json', root), 'utf8'),
  );
  const fixture = await readFile(new URL('fixtures/pqxdh/cases-v2.json', root));
  const source = await readFile(new URL('contracts/pqxdh.contract.ts', root));
  assert.equal(manifest.contractSha256, createHash('sha256').update(source).digest('hex'));
  assert.equal(manifest.fixtureSha256, createHash('sha256').update(fixture).digest('hex'));
  assert.deepEqual(
    manifest.testIds,
    suite.tests.map((row) => row.id),
  );
  assert.equal(new Set(manifest.testIds).size, 65);
});
