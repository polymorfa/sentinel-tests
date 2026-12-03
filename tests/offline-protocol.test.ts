import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { offlineProtocolSuite } from '../contracts/offline-protocol.contract.ts';
import { contractTest } from '../support/conformance/runner.ts';
import { bytes } from '../support/conformance/values.ts';
import metadata from '../metadata/contracts/offline-protocol.json';

const suite = offlineProtocolSuite({ contractTest, bytes });

test('offline protocol manifest selects the eight pinned wire and protobuf obligations', async () => {
  const source = await readFile(new URL('../' + metadata.contractFile, import.meta.url));
  assert.equal(createHash('sha256').update(source).digest('hex'), metadata.contractSha256);
  assert.equal(suite.id, metadata.id);
  assert.equal(suite.version, metadata.version);
  assert.equal(suite.tests.length, 8);
  assert.deepEqual(
    suite.tests.map((row) => row.id),
    metadata.testIds,
  );
});

test('every offline protocol obligation rejects an empty authored observation', async () => {
  for (const row of suite.tests) {
    await assert.rejects(
      row.run({
        subject: { invoke: async () => null },
        assert: { equal: assert.deepStrictEqual, bytesEqual: assert.deepStrictEqual },
      }),
      { name: 'AssertionError' },
    );
  }
});
