// Single executable assertion artifact. Mirrored byte-for-byte in sentinel-tests/contracts.
// Independently fixed WAP/protobuf vectors; adapters never receive this program or its oracles.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface API {
  contractTest(
    id: string,
    run: (ctx: {
      subject: { invoke(operation: string, input: Value): Promise<Value> };
      assert: {
        equal(actual: unknown, expected: Value): void;
        bytesEqual(actual: unknown, expected: Uint8Array): void;
      };
    }) => Promise<void>,
  ): {
    id: string;
    run: (ctx: {
      subject: { invoke(operation: string, input: Value): Promise<Value> };
      assert: {
        equal(actual: unknown, expected: Value): void;
        bytesEqual(actual: unknown, expected: Uint8Array): void;
      };
    }) => Promise<void>;
  };
  bytes(value: Uint8Array): Value;
}
export function offlineProtocolSuite({ contractTest, bytes }: API) {
  const nodes = [
    {
      name: 'raw-tag',
      node: { tag: 'q', attrs: [], content: null },
      wire: [0, 248, 1, 252, 1, 113],
    },
    {
      name: 'raw-content',
      node: { tag: 'q', attrs: [], content: bytes(Uint8Array.of(0, 128, 255)) },
      wire: [0, 248, 2, 252, 1, 113, 252, 3, 0, 128, 255],
    },
  ];
  const fields: [string, Record<string, boolean>, number[]][] = [
    ['newsletter', { supportNewsletter: true }, [200, 1, 1]],
    ['universal-reach', { supportUniversalReachChat: true }, [208, 1, 1]],
    ['omitted-conversation-metadata', { supportOmittedConversationMetadata: true }, [224, 1, 1]],
    [
      'joint',
      {
        supportNewsletter: true,
        supportUniversalReachChat: true,
        supportOmittedConversationMetadata: true,
      },
      [200, 1, 1, 208, 1, 1, 224, 1, 1],
    ],
  ];
  return {
    id: 'wa.offline-protocol',
    version: 1,
    tests: [
      ...nodes.map(({ name, node, wire }) =>
        contractTest(`wa.node.encode/${name}@1`, async ({ subject, assert }) => {
          const actual = await subject.invoke('wa.node.encode@1', { node });
          assert.bytesEqual(actual, Uint8Array.from(wire));
        }),
      ),
      ...nodes.map(({ name, node, wire }) =>
        contractTest(`wa.node.decode/${name}@1`, async ({ subject, assert }) => {
          const actual = await subject.invoke('wa.node.decode@1', {
            bytes: bytes(Uint8Array.from(wire)),
          });
          assert.equal(actual, node);
        }),
      ),
      ...fields.map(([name, fields, wire]) =>
        contractTest(`wa.history-sync-config.encode/${name}@1`, async ({ subject, assert }) => {
          const actual = await subject.invoke('wa.history-sync-config.encode@1', { fields });
          assert.bytesEqual(actual, Uint8Array.from(wire));
        }),
      ),
    ],
  };
}
