import {
  criticalSenderKeyCallerSuite,
  criticalSenderKeyCallerScope,
} from './critical-sender-key-callers.contract.ts';
import {
  senderKeyHex,
  senderKeyPublished,
  senderKeyCipherOracle,
  senderKeySignatureOracle,
} from './critical-sender-key.contract.ts';
type API = Parameters<typeof criticalSenderKeyCallerSuite>[0];
const hex = (v: Uint8Array) => Buffer.from(v).toString('hex');
const concat = (...parts: Uint8Array[]) => Uint8Array.from(Buffer.concat(parts));
export const criticalSenderKeyCallerV2Scope = {
  id: 'libsignal.sender-key-affected-callers-v2',
  version: 2,
  operations: [
    'libsignal.sender-key-affected-callers@1',
    'wa.sender-key.sign@1',
    'wa.sender-key.receive@1',
  ],
  priorSourceSha256: '22d419ede55b85a62a46a2c4a327ebba3c4ec02fb43470c909b8e8f4bfed4f7d',
  migration:
    'V1 incorrectly expected post-parse source-signature mutation to alter an already copied signature. V1 source and failed receipts remain unchanged. V2 preserves both CBC/provisioning rules, requires copied-source independence, and adds pre-parse tamper rejection/recovery through the actual group API.',
  sourceBasis: {
    repository: 'https://github.com/polymorfa/libsignal-protocol-go',
    commit: 'a2adef2e8a11152628464ea640d1edac0798eaa5',
    path: 'util/bytehelper/ByteHelper.go',
    firstLine: 50,
    lastLine: 68,
    sha256: '1a11d53154ada528c4f590c12b498ee95343f3075cff35e84ea6b859990c1a12',
  },
  domains: { ...criticalSenderKeyCallerScope.domains, preParseSignatureBitChanges: 1 },
  gaps: criticalSenderKeyCallerScope.gaps,
} as const;
export function criticalSenderKeyCallerV2Suite(api: API) {
  const prior = criticalSenderKeyCallerSuite(api);
  return {
    id: criticalSenderKeyCallerV2Scope.id,
    version: 2,
    tests: [
      ...prior.tests.slice(0, 2),
      api.contractTest(
        'libsignal.sender-key/copied-source-independence-live-ciphertext-and-preparse-authentication@2',
        async (c: any) => {
          const chain = Uint8Array.from({ length: 32 }, (_, i) => i + 1),
            cipher = senderKeyCipherOracle(chain, new Uint8Array());
          const body = concat(
            Uint8Array.of(0x30, 8, 42, 16, 0, 26, cipher.ciphertext.length),
            cipher.ciphertext,
            Uint8Array.of(0x98, 6, 1),
          );
          const signed = (await c.subject.invoke('wa.sender-key.sign@1', {
            key: {
              keyId: 42,
              iteration: 0,
              chainKey: api.bytes(chain),
              privateKey: api.bytes(senderKeyPublished.privateKey),
              publicKey: api.bytes(senderKeyPublished.publicKey),
            },
            messages: [api.bytes(body)],
          })) as any[];
          const signature = senderKeyHex(Buffer.from(signed[0].base64, 'base64').toString('hex'));
          c.assert.equal(
            senderKeySignatureOracle(senderKeyPublished.publicKey, body, signature),
            true,
          );
          const wire = concat(body, signature),
            distribution = concat(
              Uint8Array.of(0x33, 8, 42, 16, 0, 26, 32),
              chain,
              Uint8Array.of(34, 33),
              senderKeyPublished.publicKey,
            );
          const mutations = [
            'none',
            'ciphertext',
            'source-buffer',
            'source-signature',
            'returned-preimage',
          ];
          const result = (await c.subject.invoke('libsignal.sender-key-affected-callers@1', {
            cases: mutations.map((mutation) => ({
              kind: 'received-signature',
              mutation,
              bytesHex: hex(wire),
              publicHex: hex(senderKeyPublished.publicKey),
              distributionHex: hex(distribution),
            })),
          })) as any;
          c.assert.equal(result.observations.length, mutations.length);
          for (const [i, item] of result.observations.entries()) {
            const accepted = mutations[i] !== 'ciphertext';
            c.assert.equal(item.status, 'observed');
            c.assert.equal(item.infrastructureError ?? null, null);
            c.assert.equal(item.verified, accepted);
            c.assert.equal(item.groupAccepted, accepted);
            c.assert.equal(item.stateAfter, item.stateCold);
            c.assert.equal(item.hashAfter, item.hashCold);
            if (accepted) {
              c.assert.equal(item.plaintextHex, '');
              c.assert.equal(item.stateAfter.counter, 1);
              c.assert.equal(item.beforePreimageHex, item.afterPreimageHex);
            } else {
              c.assert.equal(item.stateBefore, item.stateAfter);
              c.assert.equal(item.hashBefore, item.hashAfter);
            }
          }
          const tampered = wire.slice();
          tampered[tampered.length - 1] ^= 1;
          const received = (await c.subject.invoke('wa.sender-key.receive@1', {
            distribution: api.bytes(distribution),
            messages: [api.bytes(tampered), api.bytes(wire)],
          })) as any;
          c.assert.equal(received.steps.length, 2);
          c.assert.equal(received.steps[0].status, 'rejected');
          c.assert.equal(received.steps[0].after, received.initial);
          c.assert.equal(received.steps[1].status, 'accepted');
          c.assert.equal(Buffer.from(received.steps[1].plaintext.base64, 'base64').length, 0);
          c.assert.equal(received.steps[1].after.counter, 1);
        },
      ),
    ],
  };
}
