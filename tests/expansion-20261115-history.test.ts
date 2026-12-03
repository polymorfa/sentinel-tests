import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  historyConfigSuite,
  historyOriginalSuite,
  historyLibrarySuite,
  historyDateSuite,
  historyDateContexts,
  historyOmissionSuite,
  historyOmissionContexts,
  type Value,
} from '../contracts/expansion-20261115/history/history.contract.ts';
const api = {
  contractTest: (
    id: string,
    run: Parameters<typeof historyConfigSuite>[0] extends {
      contractTest: (id: string, run: infer R) => unknown;
    }
      ? R
      : never,
  ) => ({ id, run }),
  bytes: (b: Uint8Array): Value => ({ $type: 'bytes', base64: Buffer.from(b).toString('base64') }),
};
const suites = () => [
  historyConfigSuite(api),
  historyOriginalSuite(api),
  historyLibrarySuite(api),
  ...historyDateContexts.map((context) => historyDateSuite(api, context)),
  ...historyOmissionContexts.map((context) => historyOmissionSuite(api, context)),
];
test('history metadata binds all immutable assertions and complete ordered test selections', async () => {
  const source = await readFile(
    new URL('../contracts/expansion-20261115/history/history.contract.ts', import.meta.url),
  );
  const metadata = JSON.parse(
    await readFile(
      new URL('../metadata/expansion-20261115/history/contracts.json', import.meta.url),
      'utf8',
    ),
  );
  assert.equal(metadata.length, suites().length);
  for (const [index, suite] of suites().entries()) {
    const row = metadata[index];
    assert.equal(row.id, suite.id);
    assert.equal(row.version, suite.version);
    assert.equal(row.contractSha256, createHash('sha256').update(source).digest('hex'));
    assert.deepEqual(
      row.testIds,
      suite.tests.map((test) => test.id),
    );
    assert.equal(new Set(row.testIds).size, row.testIds.length);
  }
});
test('every history row rejects changed observations and preserves infrastructure failures', async () => {
  for (const suite of suites())
    for (const row of suite.tests) {
      const assertion = {
        equal: (actual: unknown, expected: Value) => assert.deepEqual(actual, expected),
      };
      await assert.rejects(
        row.run({ subject: { invoke: async () => ({ incorrect: true }) }, assert: assertion }),
        row.id,
      );
      const infrastructure = new Error('synthetic infrastructure control');
      await assert.rejects(
        row.run({
          subject: {
            invoke: async () => {
              throw infrastructure;
            },
          },
          assert: assertion,
        }),
        (error) => error === infrastructure,
        row.id,
      );
    }
});
// Independent test-only byte codec. This exercises authored known answers, never WA/library code.
const fields: Record<string, [number, 'number' | 'bool' | 'string']> = {
  fullSyncDaysLimit: [1, 'number'],
  fullSyncSizeMbLimit: [2, 'number'],
  storageQuotaMb: [3, 'number'],
  inlineInitialPayloadInE2EeMsg: [4, 'bool'],
  recentSyncDaysLimit: [5, 'number'],
  onDemandReady: [16, 'bool'],
  completeOnDemandReady: [18, 'bool'],
  thumbnailSyncDaysLimit: [19, 'number'],
  initialSyncMaxMessagesPerChat: [20, 'number'],
  supportedBotChannelFbids: [23, 'string'],
  supportInlineContacts: [24, 'bool'],
};
function write(n: number): number[] {
  const out: number[] = [];
  while (n > 127) {
    out.push((n % 128) + 128);
    n = Math.floor(n / 128);
  }
  out.push(n);
  return out;
}
function encode(input: Record<string, Value>): Value {
  const out: number[] = [];
  for (const [key, [tag, type]] of Object.entries(fields).sort((a, b) => a[1][0] - b[1][0])) {
    if (!(key in input)) continue;
    if (type === 'string')
      for (const value of input[key] as string[]) {
        const encoded = Buffer.from(value);
        out.push(...write(tag * 8 + 2), ...write(encoded.length), ...encoded);
      }
    else out.push(...write(tag * 8), ...write(Number(input[key])));
  }
  return api.bytes(Uint8Array.from(out));
}
function decode(input: Value): Value {
  const bytes = Buffer.from((input as { base64: string }).base64, 'base64');
  let cursor = 0;
  const read = () => {
    let value = 0,
      shift = 1,
      next: number;
    do {
      next = bytes[cursor++]!;
      value += (next & 127) * shift;
      shift *= 128;
    } while (next & 128);
    return value;
  };
  const output: Record<string, Value> = {};
  while (cursor < bytes.length) {
    const wireTag = read(),
      descriptor = Object.entries(fields).find(
        ([, field]) => field[0] === Math.floor(wireTag / 8),
      )!;
    const [key, [, type]] = descriptor;
    if (type === 'string') {
      const length = read(),
        text = bytes.subarray(cursor, cursor + length).toString('utf8');
      cursor += length;
      (output[key] ??= [] as Value[]) as Value[];
      (output[key] as Value[]).push(text);
    } else {
      const value = read();
      output[key] = type === 'bool' ? !!value : value;
    }
  }
  return output;
}
test('config oracles pass independent arithmetic and fail false/default, repeated-order and tag mutations', async () => {
  const suite = historyConfigSuite(api);
  for (const row of suite.tests)
    await row.run({
      subject: {
        invoke: async (operation, input) => {
          const r = input as Record<string, Value>;
          return operation.includes('.encode')
            ? encode(r.fields as Record<string, Value>)
            : decode(r.wire!);
        },
      },
      assert: { equal: (actual, expected) => assert.deepEqual(actual, expected) },
    });
  assert.deepEqual(encode({ fullSyncDaysLimit: 150 }), api.bytes(Uint8Array.of(8, 150, 1)));
  assert.notDeepEqual(encode({ onDemandReady: false }), encode({}));
  assert.notDeepEqual(
    encode({ supportedBotChannelFbids: ['a', 'b'] }),
    encode({ supportedBotChannelFbids: ['b', 'a'] }),
  );
  let assertions = 0;
  const selected = suite.tests.filter(
    (row) => row.id.includes('capability-presence') || row.id.includes('boundaries'),
  );
  for (const row of selected) {
    await assert.rejects(
      row.run({
        subject: {
          invoke: async (operation) => {
            return operation.includes('.encode') ? api.bytes(Uint8Array.of(0)) : {};
          },
        },
        assert: {
          equal: (actual, expected) => {
            assertions++;
            assert.deepEqual(actual, expected);
          },
        },
      }),
    );
  }
  assert.ok(assertions >= selected.length);
});
