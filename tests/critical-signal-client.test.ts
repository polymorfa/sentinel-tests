import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  signalClientFailureStateSuite,
  operation,
} from '../contracts/critical-signal-client-contract.ts';
const suite = signalClientFailureStateSuite({ contractTest: (id, run) => ({ id, run }) });
test('admission pins the same16 ordinary trace assertions and typed Boolean assignments', async () => {
  const m = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-signal-client.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(m.id, suite.id);
  assert.equal(m.version, suite.version);
  assert.equal(suite.version, 2);
  assert.deepEqual(m.operations, [operation]);
  assert.deepEqual(
    m.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(suite.tests.length, 16);
  assert.equal(
    m.contractSha256,
    createHash('sha256')
      .update(
        await readFile(new URL('../contracts/critical-signal-client-contract.ts', import.meta.url)),
      )
      .digest('hex'),
  );
  assert.deepEqual(m.inputDomains.autoTrustIdentity, [false, true]);
  assert.equal(m.inputDomains.enableDecryptedEventBuffer, false);
});
test('all16 cases expose inputs only and propagate unavailable providers before protocol assertions', async () => {
  const assignments = new Set<string>();
  for (const row of suite.tests) {
    let assertions = 0;
    const marker = Error('authored unavailable observation before assertions');
    await assert.rejects(
      row.run({
        subject: {
          async invoke(op, input) {
            assert.equal(op, operation);
            assert.equal(Object.hasOwn(input as object, 'expected'), false);
            assert.equal(Object.hasOwn(input as object, 'plaintext'), false);
            assignments.add(String((input as Record<string, unknown>).autoTrustIdentity));
            throw marker;
          },
        },
        assert: {
          equal() {
            assertions++;
          },
        },
      }),
      (e) => e === marker,
    );
    assert.equal(assertions, 0);
  }
  assert.deepEqual([...assignments].sort(), ['false', 'true']);
});
