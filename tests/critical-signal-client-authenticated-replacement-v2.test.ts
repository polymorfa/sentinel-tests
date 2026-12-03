import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { authenticatedReplacementSuite } from '../contracts/critical-signal-client-authenticated-replacement-v2.contract.ts';
const m = JSON.parse(
  await readFile(
    new URL(
      '../metadata/contracts/critical-signal-client-authenticated-replacement-v2.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
const suite = authenticatedReplacementSuite(
  { contractTest: (id, run) => ({ id, run }) },
  m.suiteSetup.fixture,
);
const sha = (v: Uint8Array | string) => createHash('sha256').update(v).digest('hex');
test('pins identical executable16-case oracle and fixed synthetic host setup', async () => {
  assert.equal(suite.id, m.id);
  assert.equal(suite.version, 2);
  assert.equal(m.version, 2);
  assert.equal(
    sha(
      await readFile(
        new URL(
          '../contracts/critical-signal-client-authenticated-replacement-v2.contract.ts',
          import.meta.url,
        ),
      ),
    ),
    m.contractSha256,
  );
  assert.equal(sha(JSON.stringify(m.suiteSetup.fixture)), m.suiteSetup.fixtureLogicalSha256);
  assert.equal(
    m.suiteSetup.fixtureLogicalSha256,
    'bb50105218320abdb827d92d26b0fb3c0488d64be505488b6f9ca78528e48c61',
  );
  assert.equal(
    m.suiteSetup.fixtureRawSha256,
    '2b9a7bbc5f0ad375c1df2235b6d8b5638c53f9bd780cc1bb976bedfbd7e786a7',
  );
  assert.deepEqual(
    suite.tests.map((t) => t.id),
    m.testIds,
  );
  assert.equal(suite.tests.length, 16);
  assert.equal(m.qualification.currentWhatsApp, 0);
});
test('expected plaintext/identity stay in assertions and target faults propagate before assertions', async () => {
  let calls = 0;
  const marker = Error('authored unavailable native binding');
  for (const row of suite.tests) {
    let asserted = 0;
    await assert.rejects(
      row.run({
        subject: {
          async invoke(op, input) {
            calls++;
            assert.equal(op, m.operations[0]);
            assert.ok(input !== null && typeof input === 'object' && !Array.isArray(input));
            assert.deepEqual(Object.keys(input).sort(), ['autoTrustIdentity', 'fixture', 'steps']);
            for (const key of [
              'expected',
              'expectedA',
              'expectedB',
              'senderPublic',
              'plaintext',
              'fixturePath',
              'image',
              'command',
              'testId',
            ])
              assert.equal(Object.hasOwn(input as object, key), false);
            assert.deepEqual(
              Object.keys((input as Record<string, any>).fixture).sort(),
              [
                'identityPrivate',
                'signedPrivate',
                'signedId',
                'initialOneTimePrivate',
                'initialOneTimeId',
                'reservedOneTimePrivate',
                'reservedOneTimeId',
                'ownRegistrationId',
              ].sort(),
            );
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
  assert.equal(calls, 16);
});
