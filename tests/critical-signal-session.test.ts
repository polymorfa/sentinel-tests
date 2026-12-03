import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import {
  criticalSignalSessionSuite,
  signalSessionOperation,
} from '../contracts/critical-signal-session-contract.ts';
import { criticalSignalV2PublishedInputs } from '../contracts/critical-signal-v2.contract.ts';
const suite = criticalSignalSessionSuite({ contractTest: (id, run) => ({ id, run }) }),
  sha = (b: Uint8Array) => createHash('sha256').update(b).digest('hex');
test('admission pins all137 ordinary assertions and the independent published input dependency', async () => {
  const m = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-signal-session.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(m.id, suite.id);
  assert.equal(m.version, suite.version);
  assert.deepEqual(
    m.testIds,
    suite.tests.map((t) => t.id),
  );
  assert.equal(m.testIds.length, 137);
  assert.deepEqual(m.operations, [signalSessionOperation]);
  assert.equal(
    m.contractSha256,
    sha(
      await readFile(new URL('../contracts/critical-signal-session-contract.ts', import.meta.url)),
    ),
  );
  assert.equal(
    m.dependencies[0].sha256,
    sha(await readFile(new URL('../contracts/critical-signal-v2.contract.ts', import.meta.url))),
  );
});
test('all64 bits in each selected MAC are changed exactly once and no expected value is sent to an adapter', async () => {
  for (const group of ['initial', 'established']) {
    const rows = suite.tests.filter((t) => t.id.includes('/' + group + '-mac-bit-'));
    assert.equal(rows.length, 64);
    const unique = new Set<string>();
    for (const row of rows) {
      let input: any;
      const marker = Error('authored input capture before target execution');
      await assert.rejects(
        row.run({
          subject: {
            async invoke(operation, value) {
              assert.equal(operation, signalSessionOperation);
              input = value;
              throw marker;
            },
          },
          assert: {
            equal() {
              assert.fail('no assertion before capture');
            },
          },
        }),
        (e) => e === marker,
      );
      assert.equal(Object.hasOwn(input, 'expected'), false);
      assert.equal(Object.hasOwn(input, 'plaintext'), false);
      const index = group === 'initial' ? 0 : 1,
        wire = Buffer.from(input.scenarios[0].steps[index].wire, 'hex'),
        baseline = Buffer.from(
          criticalSignalV2PublishedInputs.messages[group === 'initial' ? 0 : 1],
          'hex',
        ).subarray(group === 'initial' ? 0 : 79, group === 'initial' ? undefined : 290),
        changed = Array.from(wire.keys()).filter((i) => wire[i] !== baseline[i]);
      assert.equal(changed.length, 1);
      const at = changed[0]!,
        bits = wire[at]! ^ baseline[at]!;
      assert.equal(bits & (bits - 1), 0);
      assert.ok(
        at >= baseline.length - (group === 'initial' ? 16 : 8) &&
          at < (group === 'initial' ? 290 : 211),
      );
      unique.add(at + ':' + bits);
      assert.equal(
        input.scenarios[0].steps[index + 2].kind,
        group === 'initial' ? 'prekey' : 'message',
      );
    }
    assert.equal(unique.size, 64);
  }
});
test('unavailable provider errors propagate before any assertion', async () => {
  let assertions = 0;
  const marker = Error('provider unavailable');
  await assert.rejects(
    suite.tests[0]!.run({
      subject: {
        async invoke() {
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
});
