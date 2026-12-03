import {
  qualifySenderKeyOracle,
  senderKeyChainOracle,
  senderKeyCipherOracle,
  senderKeyHex,
  senderKeyPublished,
  senderKeySignatureOracle,
} from './critical-sender-key.contract.ts';

type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Dynamic = Record<string, any>;
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
const concat = (...parts: Uint8Array[]) => Uint8Array.from(Buffer.concat(parts));
const varint = (number: number) => {
  const result: number[] = [];
  for (let value = BigInt(number); ; value >>= 7n) {
    result.push(Number(value & 127n) | (value > 127n ? 128 : 0));
    if (value <= 127n) return Uint8Array.from(result);
  }
};
const scalar = (field: number, value: number) => concat(varint(field * 8), varint(value));
const blob = (field: number, value: Uint8Array) =>
  concat(varint(field * 8 + 2), varint(value.length), value);
const raw = (value: Dynamic) => Uint8Array.from(Buffer.from(value.base64, 'base64'));
interface Key {
  id: number;
  iteration: number;
  chain: Uint8Array;
  public: Uint8Array;
}
interface State {
  key: Key;
  counter: number;
  chain: Uint8Array;
  unused: number[];
}
type Action =
  | { kind: 'distribution'; key: Key; wire?: Uint8Array; reject?: true }
  | { kind: 'message'; key: Key; counter: number; text: Uint8Array; tamper?: true }
  | { kind: 'reload' };
const chain = (number: number) =>
  Uint8Array.from({ length: 32 }, (_, i) => (number * 47 + i * 13 + 19) & 255);
const key = (
  id: number,
  number = id,
  iteration = 0,
  publicKey: Uint8Array = senderKeyPublished.publicKey,
): Key => ({ id, iteration, chain: chain(number), public: publicKey });
const advance = (seed: Uint8Array, count: number) => {
  let current = seed;
  for (let i = 0; i < count; i++) current = senderKeyChainOracle(current).next;
  return current;
};
export const senderKeyLifecycleDistribution = (value: Key) =>
  concat(
    Uint8Array.of(0x33),
    scalar(1, value.id),
    scalar(2, value.iteration),
    blob(3, value.chain),
    blob(4, value.public),
  );
const body = (value: Key, counter: number, text: Uint8Array) =>
  concat(
    Uint8Array.of(0x33),
    scalar(1, value.id),
    scalar(2, counter),
    blob(
      3,
      senderKeyCipherOracle(advance(value.chain, counter - value.iteration), text).ciphertext,
    ),
  );
const text = (number: number) => Uint8Array.from([0, number, 255, number ^ 0xa5]);
const dist = (value: Key): Action => ({ kind: 'distribution', key: value });
const msg = (value: Key, counter = value.iteration, number = counter): Action => ({
  kind: 'message',
  key: value,
  counter,
  text: text(number),
});
function permutations(values: number[]): number[][] {
  return values.length === 0
    ? [[]]
    : values.flatMap((value, index) =>
        permutations(values.filter((_, i) => i !== index)).map((tail) => [value, ...tail]),
      );
}
export const criticalSenderKeyLifecycleScope = {
  version: 1,
  operations: ['wa.sender-key.sign@1', 'wa.sender-key.lifecycle@1'],
  oracleSourceSha256: '70de5f45b544208ed9e4a94fb7883cb26454e3419a43083d2d07965d2078a885',
  oracle:
    'Independent HMAC/HKDF/AES chain model and legacy signature conversion qualified by5 published primitive KATs and512 signature controls. No published whole sender-key lifecycle KAT or universal security proof.',
  policy:
    'Fixed versioned compatibility expectations, finite lifecycle inputs and publication/state integrity assertions. Source mappings and policy rationale are retained privately.',
  finiteDomains: {
    twoKeyTwoMessageOrders: 24,
    retainedStatePositions: 5,
    distinctDistributionCounts: [1, 2, 4, 5, 6, 7],
    sameIdDistributions: [2, 6],
    malformedDistributions: 10,
    scenariosPerInvocation: 24,
    stepsPerScenario: 32,
    totalSteps: 256,
    wireBytes: 8192,
    requestFrameBytes: 256000,
    responseFrameBytes: 512000,
  },
  gaps: [
    'Unsigned distribution input is not authenticated pairwise transport. Sender/group/device channel identity, membership authorization, distribution delivery and caller rotation triggers are outside scope.',
    'A fixed retention/selection compatibility requirement is not a universal published Signal security requirement.',
    'Adapters retain their actual functional, serialized or persistent boundaries; one boundary does not qualify another.',
    'Raw gate/provider/bootstrap domains, every ID/counter/sequence/schedule, full client liveness, entropy and cryptographic security remain unqualified.',
  ],
} as const;

export function criticalSenderKeyLifecycleSuite({ contractTest, bytes }: API) {
  qualifySenderKeyOracle();
  const view = (state: State) => ({
    keyId: state.key.id,
    counter: state.counter,
    chainKey: bytes(state.chain),
    publicKey: bytes(state.key.public),
    unusedCounters: [...state.unused].sort((a, b) => a - b),
  });
  const orderedSet = (states: Dynamic[]) =>
    states
      .map((state) =>
        JSON.stringify([
          state.keyId,
          state.counter,
          state.chainKey?.base64,
          state.publicKey?.base64,
          state.unusedCounters,
        ]),
      )
      .sort();
  const execute = async (context: Context, scripts: Action[][], nativeOrder = false) => {
    const messageActions = scripts
      .flat()
      .filter(
        (action): action is Extract<Action, { kind: 'message' }> => action.kind === 'message',
      );
    const bodies = messageActions.map((action) => body(action.key, action.counter, action.text));
    const signatures: Dynamic[] = [];
    for (let offset = 0; offset < bodies.length; offset += 32) {
      const values = (await context.subject.invoke('wa.sender-key.sign@1', {
        key: {
          keyId: 42,
          iteration: 0,
          chainKey: bytes(chain(42)),
          privateKey: bytes(senderKeyPublished.privateKey),
          publicKey: bytes(senderKeyPublished.publicKey),
        },
        messages: bodies.slice(offset, offset + 32).map(bytes),
      })) as Dynamic[];
      context.assert.equal(values.length, Math.min(32, bodies.length - offset));
      signatures.push(...values);
    }
    let signedIndex = 0;
    const scenarios = scripts.map((script) => ({
      steps: script.map((action): Value => {
        if (action.kind === 'reload') return { kind: 'reload' };
        if (action.kind === 'distribution')
          return {
            kind: 'distribution',
            data: bytes(action.wire ?? senderKeyLifecycleDistribution(action.key)),
          };
        const index = signedIndex++;
        const signature = raw(signatures[index]!);
        context.assert.equal(
          senderKeySignatureOracle(senderKeyPublished.publicKey, bodies[index]!, signature),
          true,
        );
        const wire = concat(bodies[index]!, signature);
        if (action.tamper) wire[wire.length - 1] = wire[wire.length - 1]! ^ 1;
        return { kind: 'message', data: bytes(wire) };
      }),
    }));
    const result = (await context.subject.invoke('wa.sender-key.lifecycle@1', {
      scenarios,
    })) as Dynamic;
    context.assert.equal(result.scenarios.length, scripts.length);
    for (const [scenarioIndex, script] of scripts.entries()) {
      const observed = result.scenarios[scenarioIndex];
      context.assert.equal(observed.initial, []);
      context.assert.equal(observed.steps.length, script.length);
      const states: State[] = [];
      for (const [index, action] of script.entries()) {
        const step = observed.steps[index];
        const before = states.map(view);
        let status = 'accepted';
        let plaintext: Uint8Array | undefined;
        if (action.kind === 'distribution') {
          if (action.reject) status = 'rejected';
          else {
            states.push({
              key: action.key,
              counter: action.key.iteration,
              chain: action.key.chain,
              unused: [],
            });
            if (states.length > 5) states.shift();
          }
        } else if (action.kind === 'message') {
          const selected = states.find((state) => state.key.id === action.key.id);
          const wrongIdentity =
            selected &&
            Buffer.compare(
              Buffer.from(selected.key.public),
              Buffer.from(senderKeyPublished.publicKey),
            ) !== 0;
          if (
            !selected ||
            wrongIdentity ||
            action.tamper ||
            (action.counter < selected.counter && !selected.unused.includes(action.counter))
          )
            status = 'rejected';
          else {
            if (action.counter < selected.counter)
              selected.unused = selected.unused.filter((counter) => counter !== action.counter);
            else {
              for (let counter = selected.counter; counter < action.counter; counter++)
                selected.unused.push(counter);
              selected.chain = advance(selected.chain, action.counter - selected.counter + 1);
              selected.counter = action.counter + 1;
            }
            plaintext = action.text;
          }
        }
        context.assert.equal(step.kind, action.kind);
        context.assert.equal(step.status, status);
        context.assert.equal(step.panic, false);
        if (plaintext !== undefined) context.assert.bytesEqual(step.plaintext, plaintext);
        else context.assert.equal(Object.hasOwn(step, 'plaintext'), false);
        // Check every state/key/counter/chain/skipped counter while retaining actual native order in raw observations.
        context.assert.equal(orderedSet(step.before), orderedSet(before));
        context.assert.equal(orderedSet(step.after), orderedSet(states.map(view)));
        context.assert.equal(orderedSet(step.afterReload), orderedSet(states.map(view)));
        if (nativeOrder) context.assert.equal(step.after, states.map(view));
        if (status === 'rejected') context.assert.equal(step.storeUnchanged, true);
      }
      context.assert.equal(orderedSet(observed.final), orderedSet(states.map(view)));
    }
  };
  const a = key(42),
    b = key(43),
    c = key(42, 99),
    all = Array.from({ length: 7 }, (_, i) => key(100 + i));
  const tests = [
    contractTest('wa.sender-key-lifecycle/all24-two-key-two-message-orders@1', (context) =>
      execute(
        context,
        permutations([0, 1, 2, 3]).map((order) => [
          dist(a),
          dist(b),
          ...order.map((index) => msg(index < 2 ? a : b, index % 2, index)),
        ]),
      ),
    ),
    contractTest('wa.sender-key-lifecycle/physical-native-state-order-compatibility@1', (context) =>
      execute(context, [[dist(a), dist(b), msg(a), { kind: 'reload' }]], true),
    ),
    contractTest(
      'wa.sender-key-lifecycle/rotation-retained-skipped-key-reopen-and-replay@1',
      (context) =>
        execute(context, [
          [
            dist(a),
            msg(a, 2),
            dist(b),
            { kind: 'reload' },
            msg(a, 0),
            msg(b),
            msg(a, 1),
            msg(a, 0),
            msg(b, 1),
          ],
        ]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/distinct-rotation-counts-retained-window-boundaries@1',
      (context) =>
        execute(
          context,
          [1, 2, 4, 5, 6, 7].map((count) => [
            ...all.slice(0, count).map(dist),
            ...all.slice(0, count).map((value) => msg(value)),
          ]),
        ),
    ),
    contractTest(
      'wa.sender-key-lifecycle/all5-retained-state-positions-decrypt-after-rotation@1',
      (context) =>
        execute(context, [
          [
            ...all.slice(0, 5).map(dist),
            ...all.slice(0, 5).map((value) => msg(value)),
            { kind: 'reload' },
          ],
        ]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/eviction-rejects-old-key-without-damaging-current@1',
      (context) =>
        execute(context, [
          [...all.slice(0, 6).map(dist), msg(all[0]!), msg(all[5]!), msg(all[1]!), msg(all[5]!, 1)],
        ]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/repeated-distribution-after-advance-stable-selection@1',
      (context) =>
        execute(context, [[dist(a), msg(a), dist(a), { kind: 'reload' }, msg(a), msg(a, 1)]]),
    ),
    contractTest('wa.sender-key-lifecycle/repeated-distribution-retention-boundary@1', (context) =>
      execute(context, [
        [dist(a), msg(a), ...Array.from({ length: 5 }, () => dist(a)), msg(a), msg(a, 1)],
      ]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/same-id-changed-chain-stable-first-selection@1',
      (context) =>
        execute(context, [[dist(a), msg(a), dist(c), msg(c), msg(a, 1), { kind: 'reload' }]]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/same-id-changed-signing-key-stable-first-selection@1',
      (context) =>
        execute(context, [
          [
            dist(a),
            dist(
              key(
                42,
                42,
                0,
                senderKeyHex('05de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f'),
              ),
            ),
            msg(a),
            msg(a, 1),
          ],
        ]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/wrong-signing-key-rejects-across-rotation-with-recovery@1',
      (context) =>
        execute(context, [
          [
            dist(a),
            dist(
              key(
                44,
                44,
                0,
                senderKeyHex('05de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f'),
              ),
            ),
            msg(key(44)),
            msg(a),
            dist(b),
            msg(b),
            msg(a, 1),
          ],
        ]),
    ),
    contractTest(
      'wa.sender-key-lifecycle/tampered-message-cannot-publish-any-retained-state@1',
      (context) =>
        execute(context, [
          [
            dist(a),
            dist(b),
            { ...msg(a, 2), tamper: true } as Action,
            msg(b),
            msg(a, 2),
            { kind: 'reload' },
            msg(a, 0),
            msg(a, 1),
          ],
        ]),
    ),
  ];
  const valid = senderKeyLifecycleDistribution(a);
  const malformed = [
    new Uint8Array(0),
    Uint8Array.of(0x23),
    Uint8Array.of(0x43),
    Uint8Array.of(0x33, 0x80),
    concat(Uint8Array.of(0x33), scalar(1, a.id), scalar(2, 0), blob(4, a.public)),
    concat(Uint8Array.of(0x33), scalar(1, a.id), scalar(2, 0), blob(3, a.chain)),
    concat(Uint8Array.of(0x33), scalar(2, 0), blob(3, a.chain), blob(4, a.public)),
    concat(Uint8Array.of(0x33), scalar(1, a.id), blob(3, a.chain), blob(4, a.public)),
    concat(
      Uint8Array.of(0x33),
      scalar(1, a.id),
      scalar(2, 0),
      blob(3, a.chain.subarray(0, 31)),
      blob(4, a.public),
    ),
    valid.subarray(0, -1),
  ];
  tests.push(
    contractTest(
      'wa.sender-key-lifecycle/all10-malformed-distributions-no-publication-and-recovery@1',
      (context) =>
        execute(
          context,
          malformed.map((wire) => [
            dist(a),
            msg(a, 2),
            { kind: 'distribution', key: b, wire, reject: true },
            { kind: 'reload' },
            msg(a, 0),
            dist(b),
            msg(b),
          ]),
        ),
    ),
  );
  return { id: 'wa.sender-key-lifecycle', version: 1, profile: 'offline-stateless@1', tests };
}
