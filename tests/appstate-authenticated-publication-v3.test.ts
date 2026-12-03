import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { authenticatedPublicationV3SuiteV2 } from '../contracts/appstate-authenticated-publication-v3.contract.ts';
const metadata = JSON.parse(
  await readFile(
    new URL('../metadata/contracts/appstate-authenticated-publication-v3.json', import.meta.url),
    'utf8',
  ),
);
const suite = authenticatedPublicationV3SuiteV2({ contractTest: (id, run) => ({ id, run }) });
test('pins the complete twelve-case ordinary executable contract and bounded source-independent domain', async () => {
  assert.equal(suite.id, metadata.id);
  assert.equal(suite.version, 2);
  assert.equal(metadata.version, 2);
  assert.equal(
    createHash('sha256')
      .update(
        await readFile(
          new URL(
            '../contracts/appstate-authenticated-publication-v3.contract.ts',
            import.meta.url,
          ),
        ),
      )
      .digest('hex'),
    metadata.contractSha256,
  );
  assert.equal(
    metadata.contractSha256,
    '6ba42d98d7af3746f4a0ee53e4a5e6d6c1510a0ea36a25140ecf6ef44bdb56ec',
  );
  assert.deepEqual(
    suite.tests.map((t) => t.id),
    metadata.testIds,
  );
  assert.equal(suite.tests.length, 12);
  assert.equal(metadata.inputDomains.selectedChatRows, 2);
  assert.equal(metadata.inputDomains.selectedIndexMACs, 2);
  assert.equal(metadata.qualification.executionEvidenceIncluded, false);
  assert.equal(metadata.qualification.serverAcceptance, false);
  assert.equal(metadata.qualification.formalProof, false);
});
test('unavailable provider propagates unchanged before assertions; expected state stays outside target input', async () => {
  const marker = Error('AUTHORED unavailable provider');
  let calls = 0;
  for (const row of suite.tests) {
    let asserted = 0;
    await assert.rejects(
      row.run({
        subject: {
          async invoke(op, input) {
            calls++;
            assert.equal(op, metadata.operations[0]);
            assert.ok(input !== null && typeof input === 'object' && !Array.isArray(input));
            assert.deepEqual(Object.keys(input).sort(), [
              'collection',
              'inspectChats',
              'inspectIndexMacs',
              'keys',
              'steps',
            ]);
            for (const key of [
              'expected',
              'expect',
              'oracle',
              'initialState',
              'initialRows',
              'provider',
              'source',
              'path',
              'command',
              'image',
              'testId',
            ])
              assert.equal(Object.hasOwn(input, key), false);
            const value = input as Record<string, any>;
            assert.equal(value.inspectChats.length, 2);
            assert.equal(value.inspectIndexMacs.length, 2);
            assert.equal(value.keys.length, 1);
            assert.ok(value.steps.length >= 1 && value.steps.length <= 3);
            for (const step of value.steps)
              assert.deepEqual(Object.keys(step).sort(), ['data', 'fault', 'kind']);
            throw marker;
          },
        },
        assert: {
          equal() {
            asserted++;
          },
        },
      }),
      (e) => e === marker,
    );
    assert.equal(asserted, 0);
  }
  assert.equal(calls, 12);
});
