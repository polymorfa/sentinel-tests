// Authored synthetic grammar controls. Identical executable assertions are shared by all adapters.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): {
    id: string;
    run(ctx: Context): Promise<void>;
  };
  bytes(value: Uint8Array): Value;
}
export const criticalWireUnsignedLengthScope = {
  version: 1,
  operations: ['wa.node.decode@1'],
  inputDomains: {
    uint32LengthBackgrounds: [
      0, 1, 0x7ffffffe, 0x7fffffff, 0x80000000, 0x80000001, 0xfffffffe, 0xffffffff,
    ],
    properLengthHeaderPrefixWidths: [0, 1, 2, 3],
    selectedLengthAndPrefixPairs: 32,
    availablePayloadLengths: [0, 1],
    validContentBytes: [165],
    maximumFrameBytes: 12,
  },
  properties: [
    'Decode explicit four-byte zero and one-byte content lengths without losing empty content presence',
    'Reject seven selected nonzero unsigned length declarations when no content bytes are available',
    'Reject every proper four-byte length-header prefix for each of the eight selected backgrounds',
    'Propagate unavailable bindings and infrastructure/provider faults instead of treating them as input rejection',
  ],
  gaps: [
    'Eight selected uint32 backgrounds and their finite prefixes are bounded evidence, not exhaustive uint32 verification or formal proof',
    'Large valid payloads, arbitrary available lengths, recursive nodes, compression and resource exhaustion remain unqualified',
    'Alternative token tables, native options, providers, runtimes, bootstrap and caller gate assignments require separate exact execution context',
    'Server acceptance, account/network callers and protocol security are not established',
    'Native adapters must distinguish actual data rejection from loader/provider failures; source availability is not execution',
  ],
} as const;

// Synthetic q stanza, two list elements and explicit BINARY_32 content framing.
const header = [0, 248, 2, 252, 1, 113, 254];
function lengthBytes(length: number): number[] {
  return [24, 16, 8, 0].map((shift) => Math.floor(length / 2 ** shift) % 256);
}
async function rejects(context: Context, input: Value) {
  let rejected = false;
  try {
    await context.subject.invoke('wa.node.decode@1', input);
  } catch (error) {
    if (
      !error ||
      typeof error !== 'object' ||
      !('status' in error) ||
      error.status !== 'operation-error'
    )
      throw error;
    rejected = true;
  }
  context.assert.equal(rejected, true);
}
export function criticalWireUnsignedLengthSuite({ contractTest, bytes }: API) {
  const tests = criticalWireUnsignedLengthScope.inputDomains.uint32LengthBackgrounds.map((length) =>
    contractTest(`wa.wire.unsigned-length-v1/declared-${length}-available-0@1`, async (context) => {
      const input = { bytes: bytes(Uint8Array.from([...header, ...lengthBytes(length)])) };
      if (length === 0) {
        context.assert.equal(await context.subject.invoke('wa.node.decode@1', input), {
          tag: 'q',
          attrs: [],
          content: bytes(new Uint8Array()),
        });
        return;
      }
      await rejects(context, input);
    }),
  );
  for (const length of criticalWireUnsignedLengthScope.inputDomains.uint32LengthBackgrounds)
    for (const width of criticalWireUnsignedLengthScope.inputDomains.properLengthHeaderPrefixWidths)
      tests.push(
        contractTest(
          `wa.wire.unsigned-length-v1/declared-${length}-length-prefix-${width}@1`,
          async (context) => {
            await rejects(context, {
              bytes: bytes(Uint8Array.from([...header, ...lengthBytes(length).slice(0, width)])),
            });
          },
        ),
      );
  tests.push(
    contractTest(
      'wa.wire.unsigned-length-v1/declared-1-available-1@1',
      async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke('wa.node.decode@1', {
            bytes: bytes(Uint8Array.from([...header, 0, 0, 0, 1, 165])),
          }),
          { tag: 'q', attrs: [], content: bytes(Uint8Array.of(165)) },
        );
      },
    ),
  );
  return { id: 'wa.wire.unsigned-length-v1', version: 1, tests };
}
