import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { runContractSuite } from '../support/conformance/runner.ts';
import { mexExpansionCatalog } from '../contracts/expansion-20261115/mex/registration.ts';
import {
  referenceBinding,
  referenceMutations,
  referenceOperations,
} from '../contracts/expansion-20261115/mex/reference-subject.ts';
import { whatwgUtf8Decode } from '../contracts/expansion-20261115/mex/result-utf8.contract.ts';

const sha256 = (b: Uint8Array | string) => createHash('sha256').update(b).digest('hex');
const scopes = async (path: string) => {
  const m = await import('../' + path);
  return Object.entries(m).find(([k]) => k.endsWith('Scope'))![1] as Record<string, unknown>;
};
const suites = mexExpansionCatalog.map((e) => ({ entry: e, suite: e.createSuite() }));

test('catalog fragment: stable unique suite IDs, bounded sizes and deterministic test lists', () => {
  assert.equal(new Set(mexExpansionCatalog.map((e) => e.id)).size, mexExpansionCatalog.length);
  let total = 0;
  for (const { entry, suite } of suites) {
    assert.equal(suite.id, entry.id);
    assert.ok(suite.tests.length > 0 && suite.tests.length <= 256, entry.id);
    assert.equal(new Set(suite.tests.map((t) => t.id)).size, suite.tests.length);
    assert.ok(suite.tests.every((t) => t.id.startsWith(suite.id + '/') && t.id.endsWith('@1')));
    assert.deepEqual(
      entry.createSuite().tests.map((t) => t.id),
      suite.tests.map((t) => t.id),
    );
    total += suite.tests.length;
  }
  assert.equal(total, 583);
});

test('metadata binds exact contract bytes, ordered test IDs, operations, properties and gaps', async () => {
  for (const { entry, suite } of suites) {
    const bytes = await readFile(new URL('../' + entry.path, import.meta.url));
    const m = JSON.parse(
      await readFile(new URL('../' + entry.metadataPath, import.meta.url), 'utf8'),
    );
    const scope = await scopes(entry.path);
    assert.equal(m.schemaVersion, 1);
    assert.equal(m.id, suite.id);
    assert.equal(m.version, suite.version);
    assert.equal(m.file, 'tests/expansion-20261115-mex.test.ts');
    assert.match(m.file, /^tests\/[a-z0-9-]+\.test\.ts$/);
    assert.equal(m.contractFile, entry.path);
    assert.equal(m.contractSha256, sha256(bytes));
    assert.deepEqual(
      m.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.deepEqual(m.operations, scope.operations);
    assert.deepEqual(m.properties, scope.properties);
    assert.deepEqual(m.gaps, scope.gaps);
    assert.deepEqual(m.inputDomains, scope.finiteDomains);
    assert.equal(m.waBoundary, entry.waBoundary);
    const counted = m.caseAccounting.groups.reduce(
      (n: number, g: { tests: number }) => n + g.tests,
      0,
    );
    assert.equal(counted, suite.tests.length);
    assert.equal(m.qualification.serverAcceptance, false);
    assert.equal(m.qualification.wholeClientOrLibraryCompliance, false);
  }
});

test('contracts contain no imports, private paths or vendor source markers', async () => {
  for (const { entry } of suites) {
    const text = await readFile(new URL('../' + entry.path, import.meta.url), 'utf8');
    assert.doesNotMatch(text, /^\s*import\s/m, entry.path);
    assert.doesNotMatch(text, /\/Users\/|polymorfa-agent-work|__d\(|babelHelpers/, entry.path);
  }
});

test(
  'every suite passes against the independent engine-based reference model',
  { timeout: 300000 },
  async () => {
    for (const { entry, suite } of suites) {
      const source = await readFile(new URL('../' + entry.path, import.meta.url));
      const result = await runContractSuite(suite, source, async () => referenceBinding());
      const failed = result.cells.filter((c) => c.status !== 'pass');
      assert.deepEqual(
        failed.map((c) => `${c.status} ${c.testId} ${c.reason}`),
        [],
        entry.id,
      );
      assert.ok(result.cells.every((c) => c.target?.kind === 'authored-fixture'));
      assert.ok(result.cells.every((c) => c.observations.length > 0 && c.assertions.length > 0));
    }
  },
);

test(
  'every named semantic mutation is killed by at least one suite',
  { timeout: 300000 },
  async () => {
    const survivors: string[] = [];
    for (const mutation of referenceMutations) {
      let killed = 0;
      for (const { entry, suite } of suites) {
        const source = await readFile(new URL('../' + entry.path, import.meta.url));
        const result = await runContractSuite(suite, source, async () =>
          referenceBinding(mutation),
        );
        killed += result.cells.filter((c) => c.status !== 'pass').length;
        assert.ok(
          result.cells.every((c) => c.status === 'pass' || c.status === 'assertion-failed'),
          `${mutation} produced a non-assertion failure in ${entry.id}`,
        );
      }
      if (!killed) survivors.push(mutation);
    }
    assert.deepEqual(survivors, []);
  },
);

test(
  'every test rejects an authored wrong observation and never swallows infrastructure faults',
  { timeout: 300000 },
  async () => {
    for (const { suite } of suites)
      for (const row of suite.tests) {
        await assert.rejects(
          row.run({
            subject: { invoke: async () => ({ authoredWrong: true }) },
            assert: { equal: (a, e) => assert.deepEqual(a, e), bytesEqual: () => assert.fail() },
          }),
          row.id,
        );
        const fault = Object.assign(Error('unavailable sandbox'), { status: 'execution-error' });
        await assert.rejects(
          row.run({
            subject: {
              invoke: async () => {
                throw fault;
              },
            },
            assert: { equal: () => {}, bytesEqual: () => {} },
          }),
          (error) => error === fault,
          row.id,
        );
      }
  },
);

test('reference model declares exactly the union of suite operations as an authored fixture', async () => {
  const binding = referenceBinding();
  assert.equal(binding.target.kind, 'authored-fixture');
  const used = new Set<string>();
  for (const { entry } of suites)
    for (const op of (await scopes(entry.path)).operations as string[]) used.add(op);
  assert.deepEqual([...used].sort(), [...referenceOperations].sort());
  assert.deepEqual([...binding.target.operations].sort(), [...referenceOperations].sort());
});

test(
  'transcribed WHATWG UTF-8 decoder agrees with the engine decoder on all 1- and 2-byte inputs',
  { timeout: 300000 },
  () => {
    const engine = new TextDecoder('utf-8');
    for (let a = 0; a < 256; a++) {
      assert.equal(whatwgUtf8Decode([a]), engine.decode(new Uint8Array([a])));
      for (let b = 0; b < 256; b++)
        if (whatwgUtf8Decode([a, b]) !== engine.decode(new Uint8Array([a, b])))
          assert.fail(`2-byte mismatch ${a},${b}`);
    }
  },
);

test(
  'transcribed decoder agrees on deterministic 3- to 6-byte boundary-biased inputs',
  { timeout: 300000 },
  () => {
    const engine = new TextDecoder('utf-8');
    const pool = [
      0x00, 0x41, 0x7f, 0x80, 0x8f, 0x90, 0x9f, 0xa0, 0xbb, 0xbf, 0xc0, 0xc2, 0xdf, 0xe0, 0xed,
      0xef, 0xf0, 0xf4, 0xf5, 0xff,
    ];
    let seed = 0x6d6578; // "mex"; xorshift32, retained deterministic seed
    const next = () => {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      return (seed >>> 0) % pool.length;
    };
    for (let i = 0; i < 20000; i++) {
      const bytes = Array.from({ length: 3 + (i % 4) }, () => pool[next()]!);
      if (i % 7 === 0) bytes.unshift(0xef, 0xbb, 0xbf);
      assert.equal(whatwgUtf8Decode(bytes), engine.decode(new Uint8Array(bytes)), bytes.join(','));
    }
  },
);

test('scope oracles and gaps state no server acceptance or universal proof', async () => {
  for (const { entry } of suites) {
    const scope = await scopes(entry.path);
    assert.ok(Array.isArray(scope.gaps) && (scope.gaps as string[]).length >= 2, entry.id);
    assert.match(String(scope.oracle), /characterization|ECMA-262|WHATWG|model/i);
  }
});
