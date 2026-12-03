import { criticalSignalV2PublishedInputs } from './critical-signal-v2.contract.ts';

type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: unknown): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): {
    id: string;
    run(context: Context): Promise<void>;
  };
}
export const signalSessionOperation = 'wa.signal.session-state@1';
export const signalSessionScope = {
  oracle:
    'Independently published legacy Signal Bob A/B ciphertext/plaintext known answers, plus precisely stated persistent-state invariants.',
  input:
    'Synthetic local keys and published ciphertext only; no account, network, or server traffic.',
  publication:
    'Selected native identity/session/prekey SQL rows and cold reopen after every transition. Core working-record state is a separate boundary.',
  finite: {
    knownMessages: 2,
    orders: 2,
    initialMACBits: 64,
    establishedMACBits: 64,
    truncations: [0, 1, 2, 8, 32, 128],
  },
  gaps: [
    'Original durable store/caller transaction is not interchangeable with core returned-state observations.',
    'Only selected legacy version3, one identity/device and two published messages; outgoing builder, key changes, PQXDH, raw provider/config domains and larger schedules remain open.',
    'No server eligibility, full account caller, statement/branch coverage, universal cryptographic proof, secure deletion or commit-outcome fault claim.',
  ],
} as const;
const { messages, ...keys } = criticalSignalV2PublishedInputs;
// Published WhisperTextProtocol field4 holds the211-byte Signal frame at [79,290).
// These offsets are independently fixed by the retained published schema/vector,
// not decoded by the tested native implementation.
const inner = (index: number) => messages[index]!.slice(158, 580);
const padded = (index: number) => '0a01' + (65 + index).toString(16) + '80' + '00'.repeat(155);
const flip = (hex: string, byte: number, bit: number) =>
  hex.slice(0, byte * 2) +
  (parseInt(hex.slice(byte * 2, byte * 2 + 2), 16) ^ (1 << bit)).toString(16).padStart(2, '0') +
  hex.slice(byte * 2 + 2);
type Step = { kind: 'prekey' | 'message'; wire: string } | { kind: 'reopen' };
const prekey = (index: number): Step => ({ kind: 'prekey', wire: messages[index]! });
const message = (index: number): Step => ({ kind: 'message', wire: inner(index) });
const reopen: Step = { kind: 'reopen' };
const record = (value: unknown): Record<string, any> => {
  if (value === null || typeof value !== 'object' || Array.isArray(value))
    throw Error('session-observation-object-required');
  return value as Record<string, any>;
};
export function criticalSignalSessionSuite({ contractTest }: API) {
  const tests: ReturnType<API['contractTest']>[] = [];
  const add = (id: string, steps: Step[], expected: (number | 'reject' | 'reopen')[]) =>
    tests.push(
      contractTest('wa.signal.session-state/' + id + '@1', async ({ subject, assert }) => {
        const value = record(
          await subject.invoke(signalSessionOperation, { ...keys, scenarios: [{ steps }] }),
        );
        assert.equal(value.scenarios.length, 1);
        const scenario = record(value.scenarios[0]);
        assert.equal(scenario.steps.length, expected.length);
        assert.equal(scenario.initial.session.rows, 0);
        assert.equal(scenario.initial.identity.rows, 0);
        assert.equal(scenario.initial.prekey.rows, 1);
        let previous = scenario.initial;
        for (let index = 0; index < expected.length; index++) {
          const observed = record(scenario.steps[index]);
          const wanted = expected[index]!;
          assert.equal(observed.before, previous);
          assert.equal(observed.after, observed.cold);
          assert.equal(observed.status, wanted === 'reject' ? 'rejected' : 'accepted');
          if (typeof wanted === 'number') {
            assert.equal(observed.plaintextHex, padded(wanted));
            assert.equal(observed.after.session.rows, 1);
            assert.equal(observed.after.identity.rows, 1);
            assert.equal(observed.after.prekey.rows, 0);
          } else {
            assert.equal(Object.hasOwn(observed, 'plaintextHex'), false);
            // Failure must publish neither a partial identity/session nor a consumed
            // prekey. A raw SQL digest change remains visible, even without plaintext.
            assert.equal(observed.after, observed.before);
          }
          previous = observed.cold;
        }
        assert.equal(scenario.final, previous);
      }),
    );
  for (const [first, second] of [
    [0, 1],
    [1, 0],
  ])
    add(
      'published-prekey-' + first + '-signal-' + second + '-replay-cold',
      [prekey(first!), reopen, message(second!), reopen, message(second!), message(first!), reopen],
      [first!, 'reopen', second!, 'reopen', 'reject', 'reject', 'reopen'],
    );
  for (let bit = 0; bit < 64; bit++) {
    add(
      'initial-mac-bit-' + bit + '-cold-recovery',
      [
        { kind: 'prekey', wire: flip(messages[0], 282 + Math.floor(bit / 8), bit % 8) },
        reopen,
        prekey(0),
        message(1),
      ],
      ['reject', 'reopen', 0, 1],
    );
    add(
      'established-mac-bit-' + bit + '-cold-recovery',
      [
        prekey(0),
        { kind: 'message', wire: flip(inner(1), 203 + Math.floor(bit / 8), bit % 8) },
        reopen,
        message(1),
        message(1),
      ],
      [0, 'reject', 'reopen', 1, 'reject'],
    );
  }
  for (const length of signalSessionScope.finite.truncations)
    add(
      'prekey-prefix-' + length + '-cold-recovery',
      [{ kind: 'prekey', wire: messages[0].slice(0, length * 2) }, reopen, prekey(0), message(1)],
      ['reject', 'reopen', 0, 1],
    );
  add(
    'normal-message-without-session-then-prekey-recovery',
    [message(0), reopen, prekey(0), message(1)],
    ['reject', 'reopen', 0, 1],
  );
  return { id: 'wa.signal.session-state', version: 1, tests };
}
