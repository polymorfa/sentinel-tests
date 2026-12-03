// Authored shared assertions. Expected bytes/strings come from the stated finite grammar,
// never a target encoder, a roundtrip, dictionary data or retained target output.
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
  ): {
    id: string;
    run(context: Context): Promise<void>;
  };
  bytes(value: Uint8Array): Value;
}
export type PackedCaseScope = 'literal-grammar' | 'rejection-policy-characterization';
export interface PackedBreadthCase {
  id: string;
  scope: PackedCaseScope;
  family: string;
  wire: number[];
  tag?: string;
  encode?: boolean;
  rejected?: boolean;
}
const numeric = '0123456789-.',
  hex = '0123456789ABCDEF';
const frame = (token: number, header: number, data: number[]) => [
  0,
  248,
  1,
  token,
  header,
  ...data,
];
const raw = (text: string) => [
  0,
  248,
  1,
  252,
  text.length,
  ...Array.from(text, (c) => c.charCodeAt(0)),
];
const packed = (text: string, token: number, alphabet: string) => {
  const data: number[] = [];
  for (let index = 0; index < text.length; index += 2) {
    const high = alphabet.indexOf(text[index]!);
    const low = index + 1 === text.length ? 15 : alphabet.indexOf(text[index + 1]!);
    if (high < 0 || low < 0) throw Error('authored-packed-model-domain');
    data.push(high * 16 + low);
  }
  return frame(token, Math.ceil(text.length / 2) + (text.length % 2 ? 128 : 0), data);
};
export const criticalWirePackedScope = {
  id: 'wa.wire.packed-grammar-v1',
  version: 1,
  operations: ['wa.node.encode@1', 'wa.node.decode@1'],
  domain: {
    evenSelectorCells: 2 * 16 * 2,
    oddPaddingCells: 2 * 16,
    automaticPackingLengthValues: [126, 127, 128, 129, 254, 255],
    automaticPackingAlphabets: 2,
    maximumPackedHeaders: [127, 255],
    malformedShapesPerAlphabet: 5,
    properPrefixesOfFixedEightByteFrame: 8,
    trailingOctetValues: [0, 1, 255],
    maxInputBytes: 260,
    maxObservedTagCharacters: 255,
    seed: null,
  },
  oracle: {
    valid:
      'Manual WAP list/raw/packed token literals and high/low four-bit alphabet model; no target output supplies an expected value.',
    characterization:
      'Reserved numeric selectors, noncanonical odd padding and trailing-frame consumption use explicitly authored strict rejection policy. A disagreement is a local decoder policy observation, not established invalid server traffic or a security defect.',
    canonicalPadding:
      'The encoder grammar writes low nibble15 when the header odd bit removes one character; decoder acceptance of other low nibbles is recorded separately.',
  },
  gaps: [
    'The complete byte-pair Cartesian product is not enumerated: each selector is varied in one position with the other fixed to zero.',
    'Arbitrary packed strings, child lists, multi-attribute maps, dictionary contents, JID bindings, compression and general depth/resource exhaustion remain separate.',
    'Only stated framing and packing length boundaries are checked, not all lengths or uint32 values.',
    'Provider/bootstrap/caller and raw gate/environment domains are context-specific; source registration does not establish their execution.',
    'Current primary bootstrap, browser-selected variants, server acceptance, statement/branch coverage and security/formal guarantees are unqualified.',
  ],
} as const;

/** Complete finite selector/position and padding products; remaining lengths/shapes are bounded probes. */
export function criticalWirePackedCases(): PackedBreadthCase[] {
  const cases: PackedBreadthCase[] = [];
  for (const [name, token, alphabet] of [
    ['numeric', 255, numeric],
    ['hex', 251, hex],
  ] as const) {
    for (let selector = 0; selector < 16; selector++)
      for (const position of ['high', 'low'] as const) {
        const valid = selector < alphabet.length;
        const tag = position === 'high' ? alphabet[selector] + '0' : '0' + alphabet[selector];
        cases.push({
          id: `selector-${name}-${position}-${selector}`,
          scope: valid ? 'literal-grammar' : 'rejection-policy-characterization',
          family: 'selector-position',
          wire: frame(token, 1, [position === 'high' ? selector * 16 : selector]),
          ...(valid ? { tag } : { rejected: true }),
        });
      }
    for (let padding = 0; padding < 16; padding++)
      cases.push({
        id: `odd-padding-${name}-${padding}`,
        scope: padding === 15 ? 'literal-grammar' : 'rejection-policy-characterization',
        family: 'odd-padding',
        wire: frame(token, 129, [16 + padding]),
        ...(padding === 15 ? { tag: '1' } : { rejected: true }),
      });
    for (const length of criticalWirePackedScope.domain.automaticPackingLengthValues) {
      // The two-character prefix rules out dictionary/single-character token ambiguity.
      const tag = (name === 'numeric' ? '12' : 'AB').repeat(Math.ceil(length / 2)).slice(0, length);
      cases.push({
        id: `automatic-${name}-length-${length}`,
        scope: 'literal-grammar',
        family: 'automatic-packing-boundary',
        tag,
        encode: true,
        wire: length < 128 ? packed(tag, token, alphabet) : raw(tag),
      });
    }
    for (const odd of [false, true])
      cases.push({
        id: `maximum-header-${name}-${odd ? 'odd' : 'even'}`,
        scope: 'literal-grammar',
        family: 'maximum-packed-header',
        wire: frame(
          token,
          odd ? 255 : 127,
          Array.from({ length: 127 }, (_, index) => (odd && index === 126 ? 31 : 17)),
        ),
        tag: odd ? '1'.repeat(253) : '1'.repeat(254),
      });
    for (const [id, header, data] of [
      ['missing-data', 1, []],
      ['short-two', 2, [17]],
      ['short-maximum-even', 127, Array.from({ length: 126 }, () => 17)],
      ['short-maximum-odd', 255, Array.from({ length: 126 }, () => 17)],
      ['odd-with-zero-data-count', 128, []],
    ] as const)
      cases.push({
        id: `malformed-${name}-${id}`,
        scope: 'rejection-policy-characterization',
        family: 'malformed-packed-header',
        wire: frame(token, header, [...data]),
        rejected: true,
      });
  }
  const complete = [0, 248, 1, 255, 131, 18, 52, 95];
  for (let end = 0; end < complete.length; end++)
    cases.push({
      id: `proper-prefix-${end}`,
      scope: 'rejection-policy-characterization',
      family: 'proper-prefix',
      wire: complete.slice(0, end),
      rejected: true,
    });
  for (const trailing of criticalWirePackedScope.domain.trailingOctetValues)
    cases.push({
      id: `trailing-octet-${trailing}`,
      scope: 'rejection-policy-characterization',
      family: 'complete-frame-consumption',
      wire: [...complete, trailing],
      rejected: true,
    });
  return cases;
}
export function criticalWirePackedSuite({ contractTest, bytes }: API) {
  const tests = criticalWirePackedCases().map((entry) =>
    contractTest(
      `${criticalWirePackedScope.id}/${entry.scope}/${entry.id}@1`,
      async ({ subject, assert }: Context) => {
        const wire = Uint8Array.from(entry.wire),
          input = { bytes: bytes(wire) };
        if (entry.rejected) {
          let rejected = false;
          try {
            await subject.invoke('wa.node.decode@1', input);
          } catch (error) {
            // Loader/provider/native panic/timeout/unknown errors cannot supply rejection evidence.
            if (
              !error ||
              typeof error !== 'object' ||
              !('status' in error) ||
              error.status !== 'operation-error'
            )
              throw error;
            rejected = true;
          }
          assert.equal(rejected, true);
        } else {
          const node: Value = { tag: entry.tag!, attrs: [], content: null };
          if (entry.encode)
            assert.bytesEqual(await subject.invoke('wa.node.encode@1', { node }), wire);
          assert.equal(await subject.invoke('wa.node.decode@1', input), node);
        }
      },
    ),
  );
  return { id: criticalWirePackedScope.id, version: 1, tests };
}
