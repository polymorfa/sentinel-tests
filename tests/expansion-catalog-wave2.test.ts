import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { expansionWave2Catalog } from '../contracts/expansion-20261115/catalog-wave2.ts';

test('fixed CLI composition selects all24 additional frozen suites with exact published assertions and ordered metadata', async () => {
  assert.equal(expansionWave2Catalog.length, 24);
  assert.equal(new Set(expansionWave2Catalog.map((e) => e.suite.id)).size, 24);
  assert.equal(
    expansionWave2Catalog.reduce((n, e) => n + e.suite.tests.length, 0),
    1624,
  );
  for (const entry of expansionWave2Catalog) {
    const family = entry.path.split('/')[2]!;
    const leaf =
      family === 'gates'
        ? String(expansionWave2Catalog.filter((e) => e.path === entry.path).indexOf(entry))
        : family === 'protobuf'
          ? 'schema-scalars-v1'
          : family === 'measurement'
            ? 'contract'
            : family === 'mex'
              ? entry.path.split('/').at(-1)!.replace('.contract.ts', '')
              : entry.suite.id;
    const source = await readFile(new URL('../' + entry.path, import.meta.url));
    const metadata = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/${family}/${leaf}.json`, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(metadata.id, entry.suite.id);
    assert.equal(metadata.version, entry.suite.version);
    assert.equal(metadata.contractFile, entry.path);
    assert.equal(metadata.contractSha256, createHash('sha256').update(source).digest('hex'));
    assert.deepEqual(
      metadata.testIds,
      entry.suite.tests.map((t) => t.id),
    );
  }
});
test('bounded scalar admission manifest retains every case and pins the unchanged full coverage artifact', async () => {
  const base = '../metadata/expansion-20261115/protobuf/';
  const full = await readFile(new URL(base + 'schema-scalars-v1.json', import.meta.url));
  const compact = await readFile(
    new URL(base + 'schema-scalars-v1.admission.json', import.meta.url),
  );
  const a = JSON.parse(full.toString()),
    b = JSON.parse(compact.toString());
  assert.ok(full.length > 128 * 1024);
  assert.ok(compact.length < 128 * 1024);
  for (const key of [
    'schemaVersion',
    'id',
    'version',
    'file',
    'contractFile',
    'contractSha256',
    'testIds',
  ])
    assert.deepEqual(a[key], b[key]);
  assert.equal(b.coverageMetadata.sha256, createHash('sha256').update(full).digest('hex'));
  assert.equal(b.artifactRole, 'contract-admission-manifest');
});
