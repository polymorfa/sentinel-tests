import test from 'node:test';
import assert from 'node:assert/strict';
import { BindingUnavailable, subjectServer } from '../support/conformance/protocol.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';

test('an explicit unsupported input stays a visible gap and ordinary faults never become a pass or gap', async () => {
  for (const [error, status] of [
    [new BindingUnavailable('authored-fault-injection-unavailable'), 'binding-unavailable'],
    [new Error('provider unavailable'), 'execution-error'],
    [Object.assign(new Error('lookalike'), { name: 'BindingUnavailable' }), 'execution-error'],
  ] as const) {
    const suite = {
      id: 'authored.domain-gap',
      version: 1,
      tests: [
        contractTest('unsupported-input@1', async ({ subject }) => {
          await subject.invoke('authored.input@1', { fault: 'authored-control' });
        }),
      ],
    };
    const run = await runContractSuite(
      suite,
      Buffer.from('authored protocol control'),
      async () => ({
        transport: subjectServer({
          target: {
            id: 'authored-domain-control',
            kind: 'authored-fixture',
            pin: 'synthetic',
            bindingSha256: 'a'.repeat(64),
            operations: ['authored.input@1'],
            limitations: ['Authored control only; no vendor execution.'],
          },
          async invoke() {
            throw error;
          },
        }),
        finish: async () => ({
          processExit: 0,
          cleanup: 'authored-fixture-no-process',
          containers: 0,
          containerCleanup: 'authored-no-container',
        }),
      }),
    );
    assert.equal(run.cells[0]!.status, status);
    assert.equal(run.summary.pass, 0);
  }
});
