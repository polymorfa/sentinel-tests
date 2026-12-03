import test from 'node:test';
import assert from 'node:assert/strict';
import { createCipheriv, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import { bytes } from '../support/conformance/values.ts';
import {
  gcmSeal,
  hex,
  hkdf32,
  hmacSha256,
  messagingSuites,
  messagingProvenance,
  sha256,
  toHex,
  useCaseInfo,
  utf8,
  varint,
  type Value,
} from '../contracts/expansion-20261115/messaging/messaging.contract.ts';
import {
  referenceBinding,
  referenceOperations,
  type ReferenceMutation,
} from '../contracts/expansion-20261115/messaging/reference-subject.ts';

const contractPath = 'contracts/expansion-20261115/messaging/messaging.contract.ts';
const api = { contractTest, bytes };
const suites = messagingSuites.map((s) => ({ scope: s.scope, suite: s.create(api) }));
const source = await readFile(new URL('../' + contractPath, import.meta.url));
const run = (suite: (typeof suites)[number]['suite'], m: ReferenceMutation = {}, ops?: string[]) =>
  runContractSuite(suite, source, async () => referenceBinding(m, ops));
const statusOf = (result: Awaited<ReturnType<typeof run>>) =>
  Object.fromEntries(result.cells.map((c) => [c.testId, c.status]));

test('primitive oracles match published known answers', () => {
  // FIPS 180-4 examples.
  assert.equal(
    toHex(sha256(utf8('abc'))),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  assert.equal(
    toHex(sha256(new Uint8Array(0))),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  );
  // RFC 4231 test cases 1 and 2.
  assert.equal(
    toHex(hmacSha256(new Uint8Array(20).fill(0x0b), utf8('Hi There'))),
    'b0344c61d8db38535ca8afceaf0bf12b881dc200c9833da726e9376c2e32cff7',
  );
  assert.equal(
    toHex(hmacSha256(utf8('Jefe'), utf8('what do ya want for nothing?'))),
    '5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843',
  );
  // RFC 5869 test case 3 (empty salt and info): first 32 OKM bytes are the single expand block.
  assert.equal(
    toHex(hkdf32(new Uint8Array(22).fill(0x0b), new Uint8Array(0))),
    '8da4e775a563c18f715f802a063c5a31b8a11f5c5ee1879ec3454e5f3c738d2d',
  );
  // NIST GCM specification test cases 13 and 14 (AES-256, zero key and 96-bit zero IV).
  const zero = new Uint8Array(32);
  assert.equal(
    toHex(gcmSeal(zero, new Uint8Array(12), new Uint8Array(0), undefined)),
    '530f8afbc74536b9a963b4f1c4cb738b',
  );
  assert.equal(
    toHex(gcmSeal(zero, new Uint8Array(12), new Uint8Array(16), undefined)),
    'cea7403d4d606b6e074ec5d3baf39d18d0d1c8a799996bf0265b98b5d48ab919',
  );
});

test('GCM oracle matches NIST test cases 16-18 including 64-bit and 480-bit IVs', () => {
  const key = hex('feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308');
  const plain = hex(
    'd9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39',
  );
  const aad = hex('feedfacedeadbeeffeedfacedeadbeefabaddad2');
  const seal = (iv: Uint8Array) => {
    const c = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    c.setAAD(aad);
    return toHex(Buffer.concat([c.update(plain), c.final(), c.getAuthTag()]));
  };
  assert.equal(
    seal(hex('cafebabefacedbaddecaf888')),
    '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662' +
      '76fc6ece0f4e1768cddf8853bb2d551b',
  );
  assert.equal(
    seal(hex('cafebabefacedbad')),
    'c3762df1ca787d32ae47c13bf19844cbaf1ae14d0b976afac52ff7d79bba9de0feb582d33934a4f0954cc2363bc73f7862ac430e64abe499f47c9b1f' +
      '3a337dbf46a792c45e454913fe2ea8f2',
  );
  assert.equal(
    seal(
      hex(
        '9313225df88406e555909c5aff5269aa6a7a9538534f7da1e4c303d2a318a728c3c0c95156809539fcf0e2429a6b525416aedbf5a0de6a57a637b39b',
      ),
    ),
    '5a8def2f0c9e53f1f75d7853659e2a20eeb2b22aafde6419a058ab4f6f746bf40fc0c3b780f244452da3ebf1c5d82cdea2418997200ef82e44ae7e3f' +
      'a44a8266ee1c8eb0c8b5d4cf5ae9f19a',
  );
});

test('field encoding keeps per-field UTF-8 replacement and an unframed join', () => {
  assert.equal(toHex(useCaseInfo(['a\uD83D', '\uDE00b'])), '61efbfbdefbfbd62');
  assert.equal(toHex(utf8('a😀b')), '61f09f988062');
  assert.equal(toHex(useCaseInfo(['AB', 'C'])), toHex(useCaseInfo(['A', 'BC'])));
  assert.equal(toHex(varint(-1n)), 'ffffffffffffffffff01');
  assert.equal(toHex(varint(150n)), '9601');
});

test('runtime WebCrypto agrees with the oracle for every IV length the suite uses', async () => {
  for (const n of [1, 8, 12, 16, 60]) {
    const key = new Uint8Array(32).fill(n),
      iv = new Uint8Array(n).fill(7),
      plain = utf8('x'.repeat(n));
    const k = await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']);
    const web = new Uint8Array(
      await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: utf8('a') }, k, plain),
    );
    assert.equal(toHex(web), toHex(gcmSeal(key, iv, plain, 'a')), `iv ${n}`);
  }
});

test('suites are bounded, uniquely identified and use only declared operations', () => {
  const all = new Set<string>();
  for (const { scope, suite } of suites) {
    assert.equal(suite.id, scope.id);
    assert.equal(suite.version, 1);
    assert.ok(suite.tests.length > 0 && suite.tests.length <= 256, scope.id);
    for (const t of suite.tests) {
      assert.ok(t.id.startsWith(scope.id + '/') && t.id.endsWith('@1'), t.id);
      assert.ok(!all.has(t.id), t.id);
      all.add(t.id);
    }
    for (const op of scope.operations) assert.ok(referenceOperations.includes(op), op);
  }
  assert.equal(new Set(suites.flatMap((s) => s.scope.operations)).size, referenceOperations.length);
});

test('green control: the authored reference passes every messaging contract test', async () => {
  for (const { suite } of suites) {
    const result = await run(suite);
    const failed = result.cells.filter((c) => c.status !== 'pass');
    assert.deepEqual(
      failed.map((c) => [c.testId, c.status, c.reason]),
      [],
      suite.id,
    );
    assert.equal(result.summary.pass, suite.tests.length);
    for (const cell of result.cells) {
      assert.ok(cell.assertions.length > 0 && cell.observations.length > 0, cell.testId);
      for (const o of cell.observations)
        assert.ok(
          suites.some(
            (s) => s.scope.id === suite.id && s.scope.operations.includes(o.operation as never),
          ),
        );
    }
  }
});

const mutationControls: {
  mutation: ReferenceMutation;
  suite: string;
  mustFail: string[];
  mustPass: string[];
}[] = [
  {
    mutation: { framedInfo: true },
    suite: 'wa.message.addon-crypto-v1',
    mustFail: [
      'secret/info-concatenation-is-unframed',
      'secret/label-known-answer/poll-vote',
      'seal/kind-known-answer/reaction',
      'poll-vote-open/known-answer',
    ],
    mustPass: ['labels/exact-members', 'open/tag-bitflips-128'],
  },
  {
    mutation: { lowercaseLabel: true },
    suite: 'wa.message.addon-crypto-v1',
    mustFail: [
      'secret/label-is-exact-bytes',
      'secret/label-known-answer/enc-reaction',
      'event-response-open/each-response-value',
    ],
    mustPass: ['labels/exact-members'],
  },
  {
    mutation: { swapSenders: true },
    suite: 'wa.message.addon-crypto-v1',
    mustFail: [
      'secret/sender-order-sensitive',
      'open/known-answer-all-kinds',
      'poll-vote-open/lid-identities',
    ],
    mustPass: ['open/secret-bitflips-256'],
  },
  {
    mutation: { ignoreAad: true },
    suite: 'wa.message.addon-crypto-v1',
    mustFail: [
      'open/aad-binding',
      'poll-vote-open/aad-required',
      'seal/kind-known-answer/poll-vote',
      'seal/kind-known-answer/event-response',
    ],
    mustPass: ['seal/kind-known-answer/reaction', 'seal/kind-known-answer/message-edit'],
  },
  {
    mutation: { truncatedTag: true },
    suite: 'wa.message.addon-crypto-v1',
    mustFail: [
      'seal/kind-known-answer/comment',
      'seal/plaintext-lengths',
      'open/known-answer-all-kinds',
    ],
    mustPass: ['secret/generated-shard-0'],
  },
  {
    mutation: { defaultFillEventFields: true },
    suite: 'wa.message.addon-crypto-v1',
    mustFail: ['event-response-open/presence-absent-versus-zero'],
    mustPass: ['poll-vote-open/empty-vote'],
  },
  {
    mutation: { normalizeOptionNames: true },
    suite: 'wa.message.poll-votes-v1',
    mustFail: ['hash/no-unicode-normalization'],
    mustPass: ['hash/known-names', 'hash/published-fips-180-vectors'],
  },
  {
    mutation: { emptySelectionAsList: true },
    suite: 'wa.message.poll-votes-v1',
    mustFail: [
      'encode-selection/empty-is-null',
      'encode-selection/all-16-subsets',
      'roundtrip/encode-then-resolve-all-subsets',
    ],
    mustPass: ['encode-selection/single', 'encode-selection/all-6-orders'],
  },
  {
    mutation: { unresolvedAlwaysPresent: true },
    suite: 'wa.message.poll-votes-v1',
    mustFail: ['resolve/unresolved-field-absent-when-all-known', 'resolve/known-hashes'],
    mustPass: ['resolve/allowed-unknown-split', 'resolve/strict-unknown-rejected'],
  },
  {
    mutation: { latestArrivalWins: true },
    suite: 'wa.message.poll-votes-v1',
    mustFail: [
      'tally/out-of-order-older-vote-ignored',
      'tally/retraction-then-late-older-vote',
      'tally/exhaustive-length-2',
    ],
    mustPass: [
      'tally/equal-timestamp-later-arrival-wins',
      'tally/exhaustive-length-1',
      'tally/independent-voters',
    ],
  },
  {
    mutation: { strictPadding: true },
    suite: 'wa.message.envelope-policy-v1',
    mustFail: ['unpad/pad-bytes-not-checked', 'unpad/exhaustive-final-byte-32'],
    mustPass: ['unpad/full-padding-lengths-1-20', 'pad/roundtrip-through-unpad'],
  },
  {
    mutation: { rejectZeroPad: true },
    suite: 'wa.message.envelope-policy-v1',
    mustFail: ['unpad/zero-final-byte-identity', 'unpad/exhaustive-one-byte-inputs'],
    mustPass: ['unpad/empty-rejected'],
  },
  {
    mutation: { padSeventeen: true },
    suite: 'wa.message.envelope-policy-v1',
    mustFail: ['pad/range-and-form-64-lengths', 'pad/large-message-4096'],
    mustPass: ['pad/roundtrip-through-unpad'],
  },
  {
    mutation: { allowThirtyDays: true },
    suite: 'wa.message.envelope-policy-v1',
    mustFail: ['ephemeral/common-unlisted'],
    mustPass: ['ephemeral/listed-durations', 'ephemeral/tagged-floats'],
  },
  {
    mutation: { caseInsensitiveWebPrefix: true },
    suite: 'wa.message.envelope-policy-v1',
    mustFail: ['stanza-platform/web-prefix'],
    mustPass: ['stanza-platform/all-32-bit-patterns'],
  },
  {
    mutation: { receiptStatusMapOnly: true },
    suite: 'wa.message.envelope-policy-v1',
    mustFail: [
      'receipt-ack/source-enum-types',
      'receipt-ack/inherited-keys-unknown',
      'receipt-ack/lid-feature-incapable-downgrade',
      'receipt-ack/unknown-and-case',
    ],
    mustPass: ['receipt-ack/absent-type', 'constants/ack-levels'],
  },
];

for (const control of mutationControls)
  test(`red control ${Object.keys(control.mutation).join('+')} fails its targeted obligations`, async () => {
    const { suite } = suites.find((s) => s.scope.id === control.suite)!;
    const status = statusOf(await run(suite, control.mutation));
    const full = (n: string) => `${control.suite}/${n}@1`;
    for (const name of control.mustFail) assert.equal(status[full(name)], 'assertion-failed', name);
    for (const name of control.mustPass) assert.equal(status[full(name)], 'pass', name);
    assert.ok(!Object.values(status).includes('execution-error'));
  });

test('undeclared operations remain visible binding gaps, never passes', async () => {
  const { suite } = suites.find((s) => s.scope.id === 'wa.message.poll-votes-v1')!;
  const status = statusOf(
    await run(
      suite,
      {},
      referenceOperations.filter((op) => op !== 'wa.message.poll-vote.tally@1'),
    ),
  );
  const tally = Object.entries(status).filter(([id]) => id.includes('/tally/'));
  assert.ok(tally.length >= 39);
  assert.ok(tally.every(([, s]) => s === 'binding-unavailable'));
  assert.ok(Object.entries(status).some(([id, s]) => id.includes('/hash/') && s === 'pass'));
});

test('absent, null, empty and zero expectations stay distinct', async () => {
  // Records the runner-side expected values through a recording assert; no target compares here.
  const seen = new Set<string>();
  const walk = (v: Value) => {
    if (v === null) seen.add('null');
    else if (Array.isArray(v)) {
      if (!v.length) seen.add('empty');
      v.forEach(walk);
    } else if (typeof v === 'object') {
      if ((v as Record<string, Value>).$type === 'absent') seen.add('absent');
      Object.values(v).forEach(walk);
    } else if (v === 0) seen.add('zero');
  };
  for (const { suite } of suites)
    for (const t of suite.tests) {
      const expected: Value[] = [];
      await t.run({
        subject: {
          invoke: async (op: string, input: Value) =>
            (await referenceBinding().invoke(op, input, new AbortController().signal)).value!,
        },
        assert: {
          equal: (_a: unknown, e: Value) => void expected.push(e),
          bytesEqual: () => {},
        },
      });
      expected.forEach(walk);
    }
  assert.deepEqual([...seen].sort(), ['absent', 'empty', 'null', 'zero']);
});

test('metadata manifests bind contract bytes, complete test order and declared scope', async () => {
  const contractSha256 = createHash('sha256').update(source).digest('hex');
  for (const { scope, suite } of suites) {
    const manifest = JSON.parse(
      await readFile(
        new URL(`../metadata/expansion-20261115/messaging/${scope.id}.json`, import.meta.url),
        'utf8',
      ),
    );
    assert.equal(manifest.schemaVersion, 1);
    assert.equal(manifest.id, scope.id);
    assert.equal(manifest.version, scope.version);
    assert.equal(manifest.file, 'tests/expansion-20261115-messaging.test.ts');
    assert.equal(manifest.contractFile, contractPath);
    assert.equal(manifest.contractSha256, contractSha256);
    assert.deepEqual(
      manifest.testIds,
      suite.tests.map((t) => t.id),
    );
    assert.deepEqual(manifest.operations, scope.operations);
    assert.deepEqual(manifest.properties, scope.properties);
    assert.deepEqual(manifest.gaps, scope.gaps);
    assert.deepEqual(manifest.oracleProvenance, messagingProvenance);
    assert.equal(
      manifest.coverage.uniqueAuthoredTests + manifest.coverage.generatedShardTests,
      suite.tests.length,
    );
    assert.equal(manifest.qualification.originalExecuted, false);
    assert.equal(manifest.qualification.libraryExecuted, false);
    for (const forged of [
      { ...manifest, contractSha256: '0'.repeat(64) },
      { ...manifest, testIds: manifest.testIds.slice(1) },
    ])
      assert.notDeepEqual(forged, manifest);
  }
});

test('CLI catalog fragment and reference adapter compose with the shared runner', async () => {
  const { messagingCliCatalog } =
    await import('../contracts/expansion-20261115/messaging/cli-catalog-fragment.ts');
  const { createContractTransport } =
    await import('../contracts/expansion-20261115/messaging/reference-adapter.ts');
  assert.deepEqual(
    messagingCliCatalog.map((e) => [e.id, e.path]),
    suites.map((s) => [s.scope.id, contractPath]),
  );
  const entry = messagingCliCatalog.find((e) => e.id === 'wa.message.envelope-policy-v1')!;
  const result = await runContractSuite(entry.createSuite(), source, () =>
    createContractTransport(),
  );
  assert.equal(result.summary.pass, 38);
  assert.ok(result.cells.every((c) => c.broker?.cleanup === 'in-process-authored-reference'));
});
