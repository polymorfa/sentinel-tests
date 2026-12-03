import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  criticalWireUnsignedLengthSuite,
  criticalWireUnsignedLengthScope,
} from '../contracts/critical-wire-unsigned-length.contract.ts';

const api: Parameters<typeof criticalWireUnsignedLengthSuite>[0] = {
  contractTest: (id, run) => ({ id, run }),
  bytes: (value: Uint8Array) => ({ $type: 'bytes', base64: Buffer.from(value).toString('base64') }),
};
// This is a metadata/assertion admission control, not a target implementation.
function metadataMatches(metadata: unknown, expected: Record<string, unknown>) {
  assert.deepEqual(metadata, expected);
}

test('unsigned length metadata pins exact shared source, selection, finite domains and open obligations', async () => {
  const suite = criticalWireUnsignedLengthSuite(api);
  const source = await readFile(
    new URL('../contracts/critical-wire-unsigned-length.contract.ts', import.meta.url),
  );
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/contracts/critical-wire-unsigned-length.json', import.meta.url),
      'utf8',
    ),
  );
  const expected = {
    schemaVersion: 1,
    id: suite.id,
    version: suite.version,
    title: 'Bounded unsigned binary content-length contracts',
    file: 'tests/critical-wire-unsigned-length.test.ts',
    contractFile: 'contracts/critical-wire-unsigned-length.contract.ts',
    contractSha256: createHash('sha256').update(source).digest('hex'),
    operations: criticalWireUnsignedLengthScope.operations,
    testIds: suite.tests.map((row) => row.id),
    properties: criticalWireUnsignedLengthScope.properties,
    inputDomains: criticalWireUnsignedLengthScope.inputDomains,
    gaps: criticalWireUnsignedLengthScope.gaps,
  };
  metadataMatches(metadata, expected);
  assert.equal(suite.tests.length, 41);
  assert.equal(new Set(suite.tests.map((row) => row.id)).size, 41);
  assert.deepEqual(
    criticalWireUnsignedLengthScope.inputDomains.uint32LengthBackgrounds,
    [0, 1, 2147483646, 2147483647, 2147483648, 2147483649, 4294967294, 4294967295],
  );
  assert.deepEqual(
    criticalWireUnsignedLengthScope.inputDomains.properLengthHeaderPrefixWidths,
    [0, 1, 2, 3],
  );
  for (const delta of [
    { contractSha256: '0'.repeat(64) },
    { version: 2 },
    { contractFile: '/foreign/path' },
    { testIds: metadata.testIds.slice(1) },
    { testIds: [...metadata.testIds, metadata.testIds[0]] },
    { operations: ['wa.crypto.all@1'] },
    { inputDomains: { uint32Exhaustive: true } },
    { gaps: [] },
    { shell: 'unapproved command' },
  ])
    assert.throws(() => metadataMatches({ ...metadata, ...delta }, expected));
});

test('every row detects an authored wrong observation rather than deriving its expectation from a target', async () => {
  const suite = criticalWireUnsignedLengthSuite(api);
  for (const row of suite.tests) {
    await assert.rejects(
      row.run({
        subject: { invoke: async () => ({ incorrect: true }) },
        assert: { equal: (actual, expected) => assert.deepEqual(actual, expected) },
      }),
    );
  }
});

test('provider, unavailable binding, bootstrap and unclassified failures propagate before assertions', async () => {
  for (const row of criticalWireUnsignedLengthSuite(api).tests)
    for (const status of ['execution-error', 'binding-unavailable', 'unclassified']) {
      const fault = Object.assign(new Error('authored unit fault'), { status });
      await assert.rejects(
        row.run({
          subject: {
            invoke: async () => {
              throw fault;
            },
          },
          assert: { equal: () => assert.fail('A provider/bootstrap fault reached an assertion') },
        }),
        (error) => error === fault,
      );
    }
});

test('literal high-bit lengths and all proper header prefixes are retained as synthetic inputs', async () => {
  const inputs: number[][] = [];
  for (const row of criticalWireUnsignedLengthSuite(api).tests) {
    await row
      .run({
        subject: {
          invoke: async (_operation, input) => {
            const packed = (input as { bytes: { base64: string } }).bytes;
            inputs.push([...Buffer.from(packed.base64, 'base64')]);
            throw Object.assign(new Error('authored native-rejection plumbing control'), {
              status: 'operation-error',
            });
          },
        },
        assert: { equal: () => {} },
      })
      .catch((error) => {
        if (
          !error ||
          typeof error !== 'object' ||
          !('status' in error) ||
          error.status !== 'operation-error'
        )
          throw error;
      });
  }
  assert.deepEqual(inputs[4], [0, 248, 2, 252, 1, 113, 254, 128, 0, 0, 0]);
  assert.deepEqual(inputs[6], [0, 248, 2, 252, 1, 113, 254, 255, 255, 255, 254]);
  assert.deepEqual(inputs[7], [0, 248, 2, 252, 1, 113, 254, 255, 255, 255, 255]);
  assert.deepEqual(inputs[40], [0, 248, 2, 252, 1, 113, 254, 0, 0, 0, 1, 165]);
  for (let background = 0; background < 8; background++)
    for (let prefix = 0; prefix < 4; prefix++) {
      const frame = inputs[8 + background * 4 + prefix]!;
      assert.deepEqual(frame, inputs[background]!.slice(0, 7 + prefix));
    }
});
