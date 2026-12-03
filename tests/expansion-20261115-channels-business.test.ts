import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  suiteFactories,
  type Value,
} from '../contracts/expansion-20261115/channels-business/channels-business.contract.ts';
import { controlModel } from '../fixtures/expansion-20261115/channels-business/control-model.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import { BindingUnavailable, type Binding } from '../support/conformance/protocol.ts';
import { bytes } from '../support/conformance/values.ts';
const api = { contractTest, bytes };
const suites = suiteFactories.map((f) => f(api));
const source = readFileSync(
  new URL(
    '../contracts/expansion-20261115/channels-business/channels-business.contract.ts',
    import.meta.url,
  ),
);
const factory = (
  invoke: (op: string, input: Value) => Promise<Value>,
  operations: string[],
): Binding => ({
  target: {
    id: 'channels-business-authored-control',
    kind: 'authored-fixture',
    pin: 'unit-control@1',
    bindingSha256: 'a'.repeat(64),
    operations,
    limitations: ['Synthetic oracle/mutation control only; no original or library execution.'],
  },
  async invoke(op, input) {
    return { value: await invoke(op, input), evidence: { synthetic: true } };
  },
});
const operations = [
  'wa.channels.chat@1',
  'wa.channels.status-metadata@1',
  'wa.channels.role@1',
  'wa.channels.muted@1',
  'wa.channels.picture-url@1',
  'wa.business.catalog-validate@1',
  'wa.business.numeric@1',
  'wa.business.attachment@1',
  'wa.business.bid-ceiling@1',
  'wa.business.order-status@1',
  'wa.business.payment-info@1',
  'wa.business.tracking@1',
  'wa.broadcast.secret@1',
  'library.baileys.product-node@1',
  'library.baileys.order-node@1',
  'wa.status.mention-parse@1',
  'wa.status.normalize-id@1',
];
test('stable seven suites have unique complete IDs and fit existing runner admission', () => {
  assert.equal(suites.length, 7);
  assert.equal(new Set(suites.map((s) => s.id)).size, 7);
  for (const suite of suites) {
    assert.ok(suite.tests.length > 0 && suite.tests.length <= 256);
    assert.equal(new Set(suite.tests.map((t) => t.id)).size, suite.tests.length);
  }
});
for (const suite of suites)
  test(`independent synthetic control passes ${suite.id}`, async () => {
    const report = await runContractSuite(suite, source, async () =>
      factory(controlModel(!suite.id.includes('disabled')), operations),
    );
    assert.deepEqual(report.summary, {
      pass: suite.tests.length,
      'assertion-failed': 0,
      'binding-unavailable': 0,
      'execution-error': 0,
    });
    assert.ok(
      report.cells.every((c) => c.target?.kind === 'authored-fixture' && c.assertions.length > 0),
    );
  });
for (const [label, prefix, mutate] of [
  ['overgrant follower', 'wa.channels.role', () => true],
  ['collapse zero into null', 'wa.channels.status-metadata', () => null],
  [
    'omit country validation',
    'wa.business.catalog-validate',
    () => ({ hasBlockingError: false, nameValid: true, imagesValid: true }),
  ],
  ['accept signed numeric', 'wa.business.numeric', () => true],
  ['permit audio attachment', 'wa.business.attachment', () => true],
  ['allow canceled tracking', 'wa.business.tracking', () => true],
  ['drop order states', 'wa.business.order-status', () => null],
  ['erase raw payment false', 'wa.business.payment-info', () => null],
  ['skip secret injection', 'wa.broadcast.secret', () => ({ injected: false })],
  [
    'lose native zero price',
    'library.baileys.product-node',
    () => ({ tag: 'product', attrs: {}, content: [] }),
  ],
  [
    'discard order products',
    'library.baileys.order-node',
    () => ({ products: [], price: { total: 0, currency: 'USD' } }),
  ],
  ['route mentions to absent', 'wa.status.mention-parse', () => ({ $type: 'absent' })],
] as const)
  test(`mutation is rejected: ${label}`, async () => {
    const family = prefix.startsWith('library')
      ? 'library.'
      : prefix.includes('status.mention')
        ? 'mention-enabled'
        : prefix.startsWith('wa.channels')
          ? 'channels-v1'
          : prefix.startsWith('wa.broadcast')
            ? 'broadcast-v1'
            : ['catalog', 'numeric', 'attachment'].some((k) => prefix.includes(k))
              ? 'catalog-v1'
              : 'orders-v1';
    const suite = suites.find((s) => s.id.includes(family))!;
    const model = controlModel();
    const report = await runContractSuite(suite, source, async () =>
      factory(
        async (op, input) => (op.startsWith(prefix) ? mutate() : model(op, input)),
        operations,
      ),
    );
    assert.ok(report.summary['assertion-failed'] > 0, label);
    assert.equal(report.summary['execution-error'], 0);
  });
test('unbound bindings remain gaps, and ordinary adapter faults remain execution errors', async () => {
  const suite = { ...suites[0]!, tests: suites[0]!.tests.slice(0, 1) };
  const gap = await runContractSuite(suite, source, async () =>
    factory(async () => {
      throw new BindingUnavailable('runtime-lease-not-granted');
    }, operations),
  );
  assert.equal(gap.summary['binding-unavailable'], 1);
  const fault = await runContractSuite(suite, source, async () =>
    factory(async () => {
      throw Error('native-export-missing');
    }, operations),
  );
  assert.equal(fault.summary['execution-error'], 1);
  assert.equal(fault.summary.pass, 0);
});
