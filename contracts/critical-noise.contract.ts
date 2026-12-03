// Public independent Cacophony Noise vectors, frozen before target execution.
// Supplied DH contributions are input data. This does not exercise target X25519 or establish Noise security.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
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
const hex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
export const criticalNoiseProvenance = {
  url: 'https://raw.githubusercontent.com/haskell-cryptography/cacophony/8ee9d41e34a1a596cfa3ab12aa4069ff87dc1247/vectors/cacophony.txt',
  fileSha256: '3bde7c09a6f349ee11c825c50fcc02649f8f02a47c857a459206b357f9386cae',
  vector: 'Noise_XX_25519_AESGCM_SHA256, prologue John Galt, first three messages',
  derivation:
    'DH contributions prepared independently with native X25519 controlled against RFC7748 Alice/Bob values; target DH is unobserved',
} as const;
export const criticalNoiseScope = {
  operation: 'wa.noise.symmetric-sequence@1',
  properties: [
    'Published first-three-message symmetric transcript: exact authenticated plaintext/ciphertext with supplied DH contributions',
    'Changing transcript order rejects the independent authenticated server-static ciphertext, all six orders of three stated blocks',
    'Reject every proper prefix of the stated 48-byte ciphertext: lengths zero through47, no plaintext publication',
    'Reject selected ciphertext/tag bit flips and replay; same-state original retry rejects after failed-decrypt nonce consumption',
    'A fresh invocation after failure reconstructs the independent valid transcript',
  ],
  finiteDomains: {
    transcriptOrders: 6,
    properCiphertextPrefixes: 48,
    selectedBitFlips: 4,
    maxActions: 64,
    maxBytesPerAction: 4096,
  },
  gaps: [
    'No complete NoiseXX handshake, target X25519, peer identity/certificate authentication, transport split or Signal/session proof',
    'One published XX/AESGCM/SHA256 vector, bounded schedules and selected bit flips do not cover unbounded keys, messages or nonce overflow',
    'Original reference uses bounded exact matching bootstrap initialization; unresolved bootstrap provider paths and current WA qualification remain separate gaps',
    'No live network, account, server acceptance or cryptographic security proof',
  ],
} as const;
export function criticalNoiseSuite({ contractTest, bytes }: API) {
  const operation = criticalNoiseScope.operation,
    prologue = bytes(hex('4a6f686e2047616c74'));
  const ie = hex('ca35def5ae56cec33dc2036731ab14896bc4c75dbb07a61f879f8e3afa4c7944');
  const re = hex('95ebc60d2b1fa672c1f46a8aa265ef51bfe38e7ccb39ec5be34069f144808843');
  const payload1 = hex('4c756477696720766f6e204d69736573'),
    payload2 = hex('4d757272617920526f746862617264'),
    payload3 = hex('462e20412e20486179656b');
  const is = hex('6bc3822a2aa7f4e6981d6538692b3cdf3e6df9eea6ed269eb41d93c22757b75a'),
    rs = hex('31e0303fd6418d2f8c0e78b91f22e8caed0fbe48656dcf4767e4834f701b8f62');
  const ee = hex('934eec08e1e6aad416990e8efcc5aca54520a3ceb2fb2d8bd54ed2bfe4129e2f'),
    es = hex('fee9fdd40d7353f2eafbdb09e23c23890c30ad6c415dd5223f9e4185c2a9672e'),
    se = hex('fcdc0a32be181cc1336a7d41b7058486164839d50305d030af493b38146cc156');
  const message2 = hex(
    '95ebc60d2b1fa672c1f46a8aa265ef51bfe38e7ccb39ec5be34069f144808843757117acceb05bd7a45733bc22015c97a9d0cbaf41b80446d5988ff5127235d76b79eade70f473d6a4ef521fdcbeda5340d01e028ba793fc059f2724a83af05f12dda0448a7621a926b379a92477fd',
  );
  const message3 = hex(
    'c90f1cf77eba4e50edb038991565e36c9758943a989229b6051244dc4fbecb6946744b401af2ee1a5881b65fbb87fd07cb6a328ececc9ce6ce84c399dc332d4fd521fa4bb7f467ce909395',
  );
  const encryptedStatic = message2.slice(32, 80),
    encryptedPayload = message2.slice(80);
  const action = (op: string, data: Uint8Array) => ({ op, data: bytes(data) });
  const auth = [ie, payload1, re].map((b) => action('authenticate', b));
  const prefix = () => [...auth, action('mixKey', ee)];
  const full = () => [
    ...prefix(),
    action('decrypt', encryptedStatic),
    action('mixKey', es),
    action('decrypt', encryptedPayload),
    action('encrypt', is),
    action('mixKey', se),
    action('encrypt', payload3),
  ];
  const observe = async (ctx: Context, actions: Value[]) => {
    const result = (await ctx.subject.invoke(operation, { prologue, actions })) as {
      steps: { index: number; op: string; status: string; value: Value }[];
    };
    ctx.assert.equal(result.steps.length, actions.length);
    for (const [index, step] of result.steps.entries()) {
      ctx.assert.equal(step.index, index);
      ctx.assert.equal(step.op, (actions[index] as { op: string }).op);
    }
    return result.steps;
  };
  const valid = async (ctx: Context) => {
    const steps = await observe(ctx, full());
    ctx.assert.equal(
      steps.map((s) => s.status),
      Array.from({ length: 10 }, () => 'ok'),
    );
    for (const index of [0, 1, 2, 3, 5, 8]) ctx.assert.equal(steps[index]!.value, null);
    ctx.assert.bytesEqual(steps[4]!.value, rs);
    ctx.assert.bytesEqual(steps[6]!.value, payload2);
    ctx.assert.bytesEqual(steps[7]!.value, message3.slice(0, 48));
    ctx.assert.bytesEqual(steps[9]!.value, message3.slice(48));
  };
  const failedThenRetry = async (ctx: Context, bad: Uint8Array) => {
    const steps = await observe(ctx, [
      ...prefix(),
      action('decrypt', bad),
      action('decrypt', encryptedStatic),
    ]);
    ctx.assert.equal(
      steps.slice(0, 4).map((s) => s.status),
      ['ok', 'ok', 'ok', 'ok'],
    );
    ctx.assert.equal(
      steps.slice(4).map((s) => ({ status: s.status, value: s.value })),
      [
        { status: 'operation-error', value: null },
        { status: 'operation-error', value: null },
      ],
    );
  };
  return {
    id: 'wa.noise.symmetric-sequence',
    version: 1,
    tests: [
      contractTest('wa.noise.symmetric/published-transcript@1', valid),
      ...Array.from({ length: 48 }, (_, length) =>
        contractTest(`wa.noise.symmetric/reject-prefix-${length}@1`, (ctx) =>
          failedThenRetry(ctx, encryptedStatic.slice(0, length)),
        ),
      ),
      ...[0, 31, 32, 47].map((index) =>
        contractTest(`wa.noise.symmetric/reject-bitflip-${index}@1`, (ctx) => {
          const bad = encryptedStatic.slice();
          bad[index] = bad[index]! ^ 1;
          return failedThenRetry(ctx, bad);
        }),
      ),
      ...[
        [0, 1, 2],
        [0, 2, 1],
        [1, 0, 2],
        [1, 2, 0],
        [2, 0, 1],
        [2, 1, 0],
      ].map((order) =>
        contractTest(`wa.noise.symmetric/transcript-order-${order.join('')}@1`, async (ctx) => {
          const steps = await observe(ctx, [
            ...order.map((i) => auth[i]!),
            action('mixKey', ee),
            action('decrypt', encryptedStatic),
          ]);
          const accepted = order.join('') === '012';
          ctx.assert.equal(steps[4]!.status, accepted ? 'ok' : 'operation-error');
          if (accepted) ctx.assert.bytesEqual(steps[4]!.value, rs);
          else ctx.assert.equal(steps[4]!.value, null);
        }),
      ),
      contractTest('wa.noise.symmetric/reject-replay@1', async (ctx) => {
        const steps = await observe(ctx, [
          ...prefix(),
          action('decrypt', encryptedStatic),
          action('decrypt', encryptedStatic),
        ]);
        ctx.assert.equal(steps[4]!.status, 'ok');
        ctx.assert.bytesEqual(steps[4]!.value, rs);
        ctx.assert.equal(
          { status: steps[5]!.status, value: steps[5]!.value },
          { status: 'operation-error', value: null },
        );
      }),
      contractTest('wa.noise.symmetric/fresh-state-after-failure@1', async (ctx) => {
        const bad = encryptedStatic.slice();
        bad[47] = bad[47]! ^ 1;
        await failedThenRetry(ctx, bad);
        await valid(ctx);
      }),
    ],
  };
}
