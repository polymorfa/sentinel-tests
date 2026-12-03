import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, mkdtemp, readdir, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import {
  criticalWireUnicodeEncodeLowSuite,
  criticalWireUnicodeEncodeHighSuite,
  criticalWireUnicodeDecodeLowSuite,
  criticalWireUnicodeDecodeHighSuite,
  criticalWireUnicodeEdgesSuite,
  criticalWireUnicodePartitions,
  criticalWireUnicodeScope,
  qualifyUnicodeOracle,
  unicodeScalarDenominator,
  unicodeLiteralFrame,
  packUnicodeRecords,
  unicodePackedComparison,
} from '../contracts/critical-wire-unicode.contract.ts';
const frozenSha256 = '614613180284f4dc0563f26f0af1e708500f62954285e5d69991600f78cb3447';
const api = {
  contractTest: (id: string, run: any) => ({ id, run }),
  bytes: (value: Uint8Array) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
};
const factories = {
  criticalWireUnicodeEncodeLowSuite,
  criticalWireUnicodeEncodeHighSuite,
  criticalWireUnicodeDecodeLowSuite,
  criticalWireUnicodeDecodeHighSuite,
  criticalWireUnicodeEdgesSuite,
};
const suites = criticalWireUnicodePartitions.map((part) => ({
  part,
  suite: factories[part.factory](api),
}));

test('all five explicit V2 admissions pin the frozen source and complete selected test IDs', async () => {
  const source = await readFile(
    new URL('../contracts/critical-wire-unicode.contract.ts', import.meta.url),
  );
  assert.equal(createHash('sha256').update(source).digest('hex'), frozenSha256);
  assert.equal(qualifyUnicodeOracle().publishedRFC3629Examples, 4);
  for (const { part, suite } of suites) {
    const suffix = part.id.split('.').at(-1)!;
    const metadata = JSON.parse(
      await readFile(
        new URL(`../metadata/contracts/critical-wire-unicode-${suffix}.json`, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(metadata.id, suite.id);
    assert.equal(metadata.version, 2);
    assert.equal(metadata.contractFactory, part.factory);
    assert.equal(metadata.contractFile, 'contracts/critical-wire-unicode.contract.ts');
    assert.equal(metadata.contractSha256, frozenSha256);
    assert.equal(metadata.file, 'tests/critical-wire-unicode.test.ts');
    assert.deepEqual(metadata.partition, part);
    assert.deepEqual(
      metadata.testIds,
      suite.tests.map((row) => row.id),
    );
    assert.equal(new Set(metadata.testIds).size, part.rows);
    assert.deepEqual(metadata.familyOperations, criticalWireUnicodeScope.operations);
    assert.equal(metadata.family.validScalarDenominatorPerDirection, 1112064);
    assert.equal(metadata.family.wholeCodecCoverage, false);
    assert.equal(metadata.coverage.observedMatchingInputs, null);
    assert.equal(metadata.coverage.formalProofs, 0);
    assert.deepEqual(
      metadata.gaps.slice(0, criticalWireUnicodeScope.gaps.length),
      criticalWireUnicodeScope.gaps,
    );
    assert.equal(metadata.inputDomains.maxScalarsPerBatch, 4096);
    assert.equal(metadata.inputDomains.maxPackedBytes, 65536);
    assert.equal(metadata.inputDomains.generatedEncodeWorstCaseUtf8Bytes, 3145725);
  }
});

test('ordinal partitions preserve the full denominator without overlap and compact comparisons detect changed bytes', () => {
  for (const direction of ['encode', 'decode']) {
    const parts = criticalWireUnicodePartitions
      .filter((p) => 'ordinalStart' in p)
      .filter((p) => p.direction === direction);
    assert.equal(parts.length, 2);
    assert.equal(parts[0]!.ordinalStart, 0);
    assert.equal(parts[0]!.ordinalEndExclusive, parts[1]!.ordinalStart);
    assert.equal(parts[1]!.ordinalEndExclusive, unicodeScalarDenominator);
    assert.equal(
      parts.reduce((n, p) => n + p.scalarCount, 0),
      unicodeScalarDenominator,
    );
  }
  const expected = packUnicodeRecords([unicodeLiteralFrame(Uint8Array.of(0xe2, 0x98, 0x83, 0x61))]);
  const changed = expected.slice();
  changed[changed.length - 1] = changed[changed.length - 1]! ^ 1;
  const result = unicodePackedComparison(api.bytes(changed), expected, 0x61);
  assert.equal(result.equal, false);
  assert.equal(result.firstMismatch.scalar, 0x61);
  assert.ok(result.firstMismatch.actualRecordBytes.length <= 32);
  assert.equal(unicodePackedComparison(api.bytes(expected), expected, 0x61).equal, true);
});

test('every Unicode row propagates an actual unavailable runtime fault before making an assertion', async () => {
  const fault = Error('authored missing runtime qualification control');
  let assertions = 0;
  for (const { suite } of suites)
    for (const row of suite.tests) {
      await assert.rejects(
        row.run({
          subject: {
            invoke: async () => {
              throw fault;
            },
          },
          assert: {
            equal: () => {
              assertions++;
            },
            bytesEqual: () => {
              assertions++;
            },
          },
        }),
        (error) => error === fault,
      );
    }
  assert.equal(assertions, 0);
});

test('public CLI selects all five IDs and reports every unbound operation as a gap with exit1', async (t) => {
  const root = process.env.SENTINEL_TEST_WORK_DIR || join(homedir(), '.sentinel-tests', 'work');
  await mkdir(root, { recursive: true });
  const directory = await mkdtemp(join(root, 'cli-control-'));
  t.after(() => rm(directory, { recursive: true, force: true }));
  const protocol = new URL('../support/conformance/protocol.ts', import.meta.url).href;
  const fixture = join(directory, 'unbound.ts');
  await writeFile(
    fixture,
    `import {subjectServer} from ${JSON.stringify(protocol)};export function createContractTransport(){return {transport:subjectServer({target:{id:'authored-unicode-cli-unavailable',kind:'authored-fixture',pin:'no-vendor-execution',bindingSha256:'${'a'.repeat(64)}',operations:[],limitations:['Authored CLI admission control only; no library or original implementation.']},async invoke(){throw Error('an unavailable operation must not run')}}),async finish(){return {processExit:null,cleanup:'authored-fixture-no-process',containers:0,containerCleanup:'not-attested'}}};}`,
    { flag: 'wx' },
  );
  const receiptDirectory = join(directory, 'receipts');
  const repository = fileURLToPath(new URL('../', import.meta.url));
  const child = Bun.spawn(
    [
      Bun.which('bun')!,
      'scripts/conformance.ts',
      '--module',
      fixture,
      '--suites',
      criticalWireUnicodePartitions.map((p) => p.id).join(','),
      '--receipts',
      receiptDirectory,
    ],
    {
      cwd: repository,
      env: { ...Bun.env, SENTINEL_SUBJECT_MODULE: '' },
      stdout: 'pipe',
      stderr: 'pipe',
    },
  );
  const [exitCode, stdout, stderr] = await Promise.all([
    child.exited,
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
  ]);
  assert.equal(exitCode, 1, stderr);
  assert.equal(
    stdout.split('\n').filter((line) => line.startsWith('binding-unavailable ')).length,
    563,
  );
  const files = (await readdir(receiptDirectory)).filter((name) =>
    /^[a-f0-9]{64}\.json$/.test(name),
  );
  assert.equal(files.length, 1);
  const result = JSON.parse(await readFile(join(receiptDirectory, files[0]!), 'utf8'));
  assert.equal(result.qualification, 'local-command-not-sentinel-sandbox-attestation');
  assert.deepEqual(
    result.runs.map((run: any) => run.suite.id),
    criticalWireUnicodePartitions.map((p) => p.id),
  );
  for (const run of result.runs) {
    const part = criticalWireUnicodePartitions.find((p) => p.id === run.suite.id)!;
    assert.equal(run.suite.sha256, frozenSha256);
    assert.equal(run.suite.version, 2);
    assert.equal(run.cells.length, part.rows);
    assert.equal(run.summary.pass, 0);
    assert.equal(run.summary['binding-unavailable'], part.rows);
    assert.ok(
      run.cells.every(
        (cell: any) => cell.target.kind === 'authored-fixture' && cell.assertions.length === 0,
      ),
    );
  }
});
