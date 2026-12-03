// Published legacy-v3 receive vectors and bounded protocol-state assertions.
// The same source runs for every target. Durable storage is a separate operation.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
}
export const criticalSignalV2PublishedInputs = {
  identityPrivate: '58c9fb2ec2c6b13e279e7db57ce837c02aac1531504f71130d167cc8fb25a857',
  signedPrivate: '888b3f14aff80e36bb2d2cc26a72da2e1a99330962f5066c7c1dded1262ca665',
  oneTimePrivate: '88d9a12e7b03afdac42e49ec9d4e5488e1b1e6d48c6eef6029e45dec09a9d562',
  signedId: 14983230,
  oneTimeId: 4611143,
  messages: [
    '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271000180022a0013c5d070d1b75c418cef769bd7378a58969537a00e0ff60cbb99defb486fcfb43384264da4ea9821c1336f02d988da38944453331c4b30181704cbcec5a792ab87c5ccff256e0b4d61ba6a30a6964783875018882e66bfbd9445ac44fee9dc67edc2ad9de78adbe0eb7e9cb990272183ce5fac682ee5106f67d732cd16dfb731239590ba67dc827e849c49a9fb5ed8eed41d85d5e6de3294e74f3524c6489c2f25482ff52f9ea29c928b25030bec09207',
    '3308c7b899021221058a49fa8a94224aaa8f5873404e01710ff9ef02169a75f90af4fbbc600796e0521a21050a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a22372222d301330a2105883ab58b3eb6db93b32bf91899a5b5175e7b21e96fff2cec02c83dff16ba1b271001180022a001256aae85babf8c0808f75e08bf10a63f7f3aea97324c2583d777f609df493d7d45232c8883c3e1118fbc29b6318a3091ae57fed4f1c54458c6bb832fbb35f24933cb79765d00f4a161e2877a5a21a26592cdb0aa8a2f70f5fbe8c601ecdff0bef1b733d7fd0cb7b7d8fc1e45f79c016c8f90449239ca1a04b374538f2760eef43127ddc9a6439c6ceca5faf5962fb26d7248257d4d5ee3fe4cf8795acc555718558e5317f618828328b25030bec09207',
  ],
} as const;
export const criticalSignalV2Scope = {
  version: 2,
  operations: [
    'wa.signal.receive-sequence@1',
    'wa.signal.core-input-state@1',
    'wa.signal.durable-failure-state@1',
  ],
  migration: {
    priorSuite: 'wa.signal.receive',
    priorVersion: 1,
    priorSha256: '21af59caf1b69062a57c4319d8312bad2d9ba6512b2d01aed86faf6267cbc298',
    reason:
      'V1 tamper generator addressed outer metadata, not the inner Signal MAC. V1 source and failed receipts are retained unchanged; V2 corrects the authored input location using the independently published schema and literal vector wire lengths.',
  },
  oracle:
    'Independent signalapp/libsignal-protocol-javascript 4fbea5a8f8fa98d71cda2e0a25e222bd14cc07a5 published Bob receive vectors A/B; primary Double Ratchet classical receive and Sesame failure-discard invariants.',
  properties: [
    'Two independently published prekey ciphertexts decrypt to their exact raw padded PushMessageContent bytes.',
    'Both established delivery orders 0,1 and 1,0 produce the expected plaintexts; a skipped key is usable once and replay is rejected.',
    'All 64 single-bit MAC flips in the first published message and malformed/truncated wire inputs reject without plaintext, followed by recovery of the original known ciphertext.',
    'Actual original core input-state mutation/returned-state observations remain distinct from durable SQL session/identity/prekey publication and reopen.',
  ],
  finiteDomains: {
    messages: 2,
    permutations: 2,
    singleBitMacAssignments: 64,
    truncationLengths: [0, 1, 2, 8, 32, 128],
    maxActions: 18,
    generation: 'deterministic literal, permutation and single-bit enumeration; no random fuzz run',
  },
  gaps: [
    'Original durable storage/caller operation is unbound until genuine IndexedDB, rollout, caller and provider closure are executable.',
    'Original incoming setup uses the actual core Whitepaper API with explicit key inputs; full prekey-record builder, signed-key ID validation, identity trust store and caller publication remain unqualified.',
    'Native durable operation measures actual SQL identity/session/prekey state and close/reopen through the optional bufferedDecrypt wrapper; identity cache, commit-outcome faults, full decryptDM and caller event delivery remain unqualified.',
    'Original pure/core returned-state behavior does not establish durable atomicity; native failed working-record mutation is separate source characterization.',
    'Only selected legacy version3 receive state is tested; outgoing session creation, identity changes, sender-key, PQXDH/version4, entropy, secure deletion and full session lifecycle remain P0.',
    'Published vector context includes legacy PushMessageContent and application padding, not WhatsApp application payload acceptance.',
    'No server, account, network, full archived/browser bootstrap, current revision, all gate assignments, or universal cryptographic security claim.',
  ],
} as const;
export const criticalSignalV2Provenance = {
  vectorSource:
    'https://github.com/signalapp/libsignal-protocol-javascript/blob/4fbea5a8f8fa98d71cda2e0a25e222bd14cc07a5/test/testvectors.js',
  messageSchema:
    'https://github.com/signalapp/libsignal-protocol-javascript/blob/4fbea5a8f8fa98d71cda2e0a25e222bd14cc07a5/protos/WhisperTextProtocol.proto',
  messageSchemaSha256: '043e33a2a6010f684f2415a2a779ea2d40fd564834107ad4027a0be8e2706982',
  paddingSourceSha256: '167c40643e565092f0994119e5a3685f3a1393c1b09a88b7146b14fb6017f049',
  vectorSha256: '56a0a83ee7d72b763a946c8c8b5a6330d7f2396fdac50fc044c9ca140509ec09',
  paddingSource:
    'https://github.com/signalapp/libsignal-protocol-javascript/blob/4fbea5a8f8fa98d71cda2e0a25e222bd14cc07a5/test/SessionCipherTest.js',
  stateInvariants: [
    'https://signal.org/docs/specifications/doubleratchet/#double-ratchet',
    'https://signal.org/docs/specifications/sesame/',
  ],
} as const;
const raw = (letter: number) => '0a01' + letter.toString(16) + '80' + '00'.repeat(155);
const flip = (hex: string, byte: number, bit: number) =>
  hex.slice(0, byte * 2) +
  (parseInt(hex.slice(byte * 2, byte * 2 + 2), 16) ^ (1 << bit)).toString(16).padStart(2, '0') +
  hex.slice(byte * 2 + 2);
export const criticalSignalV2Groups = [
  {
    id: 'published-and-finite-session-receive',
    operation: 'wa.signal.receive-sequence@1',
    assertions:
      'Known raw padded plaintext, delivery permutations, replay and one-use skipped keys, all64MACsinglebit rejection/recovery, selected truncation/recovery',
    targetBoundary:
      'Original core input/returned-state versus native public SessionCipher with real SQLStore; no common durable-publication claim',
  },
  {
    id: 'original-core-input-preservation',
    operation: 'wa.signal.core-input-state@1',
    assertions:
      'Actual original core input remains byte-equivalent and failed call returns no state/plaintext',
    targetBoundary: 'Core API only; native operation unbound',
  },
  {
    id: 'native-sql-durable-auth-failure',
    operation: 'wa.signal.durable-failure-state@1',
    assertions:
      'Actual optional client transaction wrapper leaves selected SQL rows unchanged and reopen agrees after authentication failure',
    targetBoundary: 'Native actual SQLStore only; original durable operation unbound',
  },
] as const;
export function criticalSignalV2Suite({ contractTest }: API) {
  const tests = [];
  const { messages: m, ...initial } = criticalSignalV2PublishedInputs;
  const run = (name: string, actions: string[], expected: Value) =>
    tests.push(
      contractTest('wa.signal-v2/' + name + '@1', async ({ subject, assert }) =>
        assert.equal(
          await subject.invoke('wa.signal.receive-sequence@1', {
            ...initial,
            actions,
          }),
          expected,
        ),
      ),
    );
  run('published-A', [m[0]], { steps: [{ accepted: true, plaintextHex: raw(65) }] });
  run('published-B-first', [m[1]], { steps: [{ accepted: true, plaintextHex: raw(66) }] });
  for (const order of [
    [0, 1],
    [1, 0],
  ])
    run(
      'order-' + order.join('-'),
      order.map((i) => m[i]!),
      { steps: order.map((i) => ({ accepted: true, plaintextHex: raw(65 + i) })) },
    );
  for (const i of [0, 1])
    run('replay-' + i, [m[i]!, m[i]!], {
      steps: [
        { accepted: true, plaintextHex: raw(65 + i) },
        { accepted: false, plaintextHex: null },
      ],
    });
  run('skipped-key-one-use', [m[1], m[0], m[0], m[1]], {
    steps: [
      { accepted: true, plaintextHex: raw(66) },
      { accepted: true, plaintextHex: raw(65) },
      { accepted: false, plaintextHex: null },
      { accepted: false, plaintextHex: null },
    ],
  });
  // Published field4 inner Signal bytes are [79,290); its MAC is [282,290). Outer metadata follows. Every bit in the 8-byte tag is independently flipped exactly once.
  for (let i = 0; i < 64; i++)
    run('mac-bit-' + i + '-recovery', [flip(m[0], 289 - Math.floor(i / 8), i % 8), m[0]], {
      steps: [
        { accepted: false, plaintextHex: null },
        { accepted: true, plaintextHex: raw(65) },
      ],
    });
  for (const length of criticalSignalV2Scope.finiteDomains.truncationLengths)
    run('truncated-' + length + '-recovery', [m[0].slice(0, length * 2), m[0]], {
      steps: [
        { accepted: false, plaintextHex: null },
        { accepted: true, plaintextHex: raw(65) },
      ],
    });
  tests.push(
    contractTest('wa.signal-v2/original-core-input-preservation@1', async ({ subject, assert }) =>
      assert.equal(
        await subject.invoke('wa.signal.core-input-state@1', {
          ...initial,
          actions: [flip(m[0], 289, 0)],
        }),
        { inputUnchanged: true, returnedState: false, plaintextPublished: false },
      ),
    ),
  );
  tests.push(
    contractTest('wa.signal-v2/durable-auth-failure-reopen@1', async ({ subject, assert }) =>
      assert.equal(
        await subject.invoke('wa.signal.durable-failure-state@1', {
          ...initial,
          actions: [flip(m[0], 289, 0)],
        }),
        {
          sessionUnchanged: true,
          identityUnchanged: true,
          prekeyUnchanged: true,
          plaintextPublished: false,
          reopenUnchanged: true,
        },
      ),
    ),
  );
  return { id: 'wa.signal.receive-v2', version: 2, tests };
}
