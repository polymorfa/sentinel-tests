// Authored assertion artifact mirrored byte-for-byte in sentinel-tests/contracts.
// Attribute values are strings. Empty string is present; null/absence are different inputs.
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
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
export const criticalWireAttributeScope = {
  version: 1,
  operations: ['wa.node.encode@1', 'wa.node.decode@1'],
  properties: [
    'A present empty-string attribute survives exact encoding and decoding',
    'Attribute presence is independent of null, empty-byte and nonempty-byte content',
    'One raw UTF-8, numeric-nibble and hexadecimal-nibble string attribute has literal known answers',
  ],
  gaps: [
    'One attribute only; multi-attribute map ordering is not qualified',
    'This operation preserves input presence; live-server acceptance and library policy intent remain unobserved',
    'JID values, unknown tokens, nested children, all strings and latest-revision behavior remain unverified',
  ],
} as const;
export function criticalWireAttributeSuite({ contractTest, bytes }: API) {
  const vectors: {
    name: string;
    value: string;
    content: number[] | null;
    encodedValue: number[];
  }[] = [
    { name: 'empty-null-content', value: '', content: null, encodedValue: [252, 0] },
    { name: 'empty-empty-content', value: '', content: [], encodedValue: [252, 0] },
    { name: 'empty-byte-content', value: '', content: [0, 128, 255], encodedValue: [252, 0] },
    { name: 'utf8-value', value: 'λ', content: null, encodedValue: [252, 2, 206, 187] },
    { name: 'numeric-value', value: '12345', content: null, encodedValue: [255, 131, 18, 52, 95] },
    {
      name: 'hex-value',
      value: 'DEADBEEF',
      content: null,
      encodedValue: [251, 4, 222, 173, 190, 239],
    },
  ];
  return {
    id: 'wa.critical-wire-attributes',
    version: 1,
    tests: vectors.flatMap(({ name, value, content, encodedValue }) => {
      const node: Value = {
        tag: 'q',
        attrs: [['zq', value]],
        content: content === null ? null : bytes(Uint8Array.from(content)),
      };
      const wire = Uint8Array.from([
        0,
        248,
        content === null ? 3 : 4,
        252,
        1,
        113,
        252,
        2,
        122,
        113,
        ...encodedValue,
        ...(content === null ? [] : [252, content.length, ...content]),
      ]);
      return [
        contractTest(
          `wa.critical-wire-attributes.encode/${name}@1`,
          async ({ subject, assert }) => {
            assert.bytesEqual(await subject.invoke('wa.node.encode@1', { node }), wire);
          },
        ),
        contractTest(
          `wa.critical-wire-attributes.decode/${name}@1`,
          async ({ subject, assert }) => {
            assert.equal(await subject.invoke('wa.node.decode@1', { bytes: bytes(wire) }), node);
          },
        ),
      ];
    }),
  };
}
