import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { expansionCatalog } from '../contracts/expansion-20261115/catalog.ts';
import { expansionWave3Catalog } from '../contracts/expansion-20261115/catalog-wave3.ts';
test('ordinary CLI admits the unchanged nine wire/queue/portability selections at fixed metadata paths', async () => {
  assert.equal(expansionCatalog.length, 93);
  assert.equal(expansionWave3Catalog.length, 9);
  assert.equal(
    expansionWave3Catalog.reduce((n, e) => n + e.suite.tests.length, 0),
    737,
  );
  const portable: Record<string, string> = {
    'library.portability.value-fidelity-v1': 'value-fidelity-v1',
    'wa.portability.session-lifetime.node-v1': 'session-lifetime-node-v1',
    'wa.portability.session-lifetime.curve-v1': 'session-lifetime-curve-v1',
    'library.portability.signal-session-store-v1': 'signal-session-store-v1',
  };
  for (const e of expansionWave3Catalog) {
    const family = e.path.split('/')[2]!,
      leaf =
        family === 'wam'
          ? e.suite.id
          : family === 'workers-storage'
            ? 'queues'
            : portable[e.suite.id];
    assert(leaf);
    const raw = await readFile(
      new URL(`../metadata/expansion-20261115/${family}/${leaf}.json`, import.meta.url),
    );
    assert(raw.length <= 128 * 1024);
    const m = JSON.parse(raw.toString()),
      source = await readFile(new URL('../' + e.path, import.meta.url));
    assert.equal(m.id, e.suite.id);
    assert.equal(m.version, e.suite.version);
    assert.equal(m.contractFile, e.path);
    assert.equal(m.contractSha256, createHash('sha256').update(source).digest('hex'));
    assert.deepEqual(
      m.testIds,
      e.suite.tests.map((t) => t.id),
    );
  }
});
test('public portability metadata withholds private observed findings and counterexamples', async () => {
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/expansion-20261115/portability/coverage.json', import.meta.url),
      'utf8',
    ),
  );
  for (const key of ['observedLibraryFindings', 'executionContexts', 'protocolKit'])
    assert.equal(Object.hasOwn(metadata, key), false);
  assert.equal(metadata.executionEvidence.availability, 'withheld-pending-owner-publication');
  await assert.rejects(
    access(
      new URL(
        '../fixtures/expansion-20261115/portability/hypermeow-empty-session-counterexample.json',
        import.meta.url,
      ),
    ),
    { code: 'ENOENT' },
  );
});
