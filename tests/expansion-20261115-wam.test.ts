import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import {
  wamWireScope,
  wamWireRows,
  wamWireSuites,
  webExpected,
  coreExpected,
  streamExpected,
  decodeWam,
  sha256Hex,
  utf8,
  float64,
  jsNumber,
  jsString,
  jsNull,
  jsBool,
  type WebWrite,
  type CoreCase,
  type StreamInput,
} from '../contracts/expansion-20261115/wam/wam-wire.contract.ts';
import { copyValue } from '../support/conformance/values.ts';

type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
const contractPath = 'contracts/expansion-20261115/wam/wam-wire.contract.ts';
const api = {
  contractTest: (id: string, run: (c: any) => Promise<void>) => ({ id, run }),
  bytes: (v: Uint8Array): Value => ({ $type: 'bytes', base64: Buffer.from(v).toString('base64') }),
};
const portable = (v: number[] | Uint8Array): Value => api.bytes(Uint8Array.from(v));
const strictAssert = {
  equal: (a: unknown, b: Value) => assert.deepStrictEqual(JSON.parse(JSON.stringify(a)), b),
  bytesEqual: (a: unknown, b: Uint8Array) => {
    assert.deepStrictEqual(a, api.bytes(b));
  },
};
const w = (fn: WebWrite['fn'], id: number, value: WebWrite['value'], flag = false): WebWrite => ({
  fn,
  id: jsNumber(id),
  value,
  flag,
});

test('oracle matches hand-written WAM literal vectors', () => {
  const cases: [WebWrite[], number[]][] = [
    [[w('global', 47, jsNumber(0))], [0x10, 47]],
    [[w('global', 300, jsNumber(1))], [0x28, 0x2c, 0x01]],
    [[w('global', 5, jsNumber(-1))], [0x30, 5, 0xff]],
    [[w('global', 5, jsNumber(200))], [0x40, 5, 0xc8, 0x00]],
    [[w('global', 5, jsNumber(70000))], [0x50, 5, 0x70, 0x11, 0x01, 0x00]],
    [[w('global', 5, jsNull)], [0x00, 5]],
    [[w('event', 5, jsNull, true)], []],
    [[w('event', 4358, jsNumber(-1), true)], [0x39, 0x06, 0x11, 0xff]],
    [[w('event', 4358, jsNumber(-1), false)], [0x3d, 0x06, 0x11, 0xff]],
    [[w('field', 2, jsString('ab'), false)], [0x86, 2, 2, 0x61, 0x62]],
    [[w('field', 2, jsNumber(0.5), true)], [0x72, 2, 0, 0, 0, 0, 0, 0, 0xe0, 0x3f]],
    [[w('global', 9, jsNumber(2147483648))], [0x70, 9, 0, 0, 0, 0, 0, 0, 0xe0, 0x41]],
    [[w('global', 9, jsBool(true))], []],
    [[w('global', 9, { js: 'number', special: '-0' })], [0x10, 9]],
  ];
  for (const [writes, bytes] of cases)
    assert.deepEqual(webExpected(writes), { bytes, thrown: null });
  assert.deepEqual(webExpected([w('global', 65536, jsNumber(7))]), {
    bytes: [0x38],
    thrown: {
      index: 0,
      name: 'Error',
      message: 'TypeError WriteError: 65536 is not a valid uint16',
    },
  });
  assert.deepEqual(
    webExpected([{ fn: 'global', id: jsString('5'), value: jsNumber(7), flag: false }]).thrown,
    {
      index: 0,
      name: 'Error',
      message: 'TyperError WriteError: string "5" is not a valid uint8',
    },
  );
  const core = (c: Partial<CoreCase>) =>
    coreExpected({
      channel: jsString('regular'),
      streamId: jsNumber(1),
      sequence: jsNumber(7),
      initialGlobals: [],
      writes: [],
      ...c,
    });
  assert.deepEqual(core({}).bytes, [0x57, 0x41, 0x4d, 5, 1, 7, 0, 0]);
  assert.deepEqual(
    core({ channel: jsString('realtime'), sequence: jsNumber(0x1234) }).bytes,
    [0x57, 0x41, 0x4d, 5, 1, 0x34, 0x12, 1],
  );
  assert.deepEqual(
    core({ writes: [{ fn: 'global', id: jsNumber(5), value: jsNumber(2 ** 31) }] }).bytes!.slice(8),
    [0x60, 5, 0, 0, 0, 0x80, 0, 0, 0, 0],
  );
  assert.deepEqual(
    core({
      writes: [
        { fn: 'global', id: jsNumber(5), value: { js: 'number', decimal: '-9223372036854775808' } },
      ],
    }).bytes!.slice(8),
    [0x60, 5, 0, 0, 0, 0, 0, 0, 0, 0x80],
  );
  const half = core({ writes: [{ fn: 'global', id: jsNumber(5), value: jsNumber(0.5) }] });
  assert.deepEqual(
    [half.bytes!.slice(8), half.thrown],
    [
      [0x30, 5],
      { index: 0, name: 'Error', message: 'TypeError WriteError: 0.5 is not a valid signed int8' },
    ],
  );
  assert.deepEqual(
    core({
      writes: [
        {
          fn: 'event',
          commitTimeMs: jsNumber(1999),
          id: 4358,
          value: jsNumber(-1),
          fields: [
            { id: 1, type: jsNumber(0), value: jsNumber(3) },
            { id: 2, type: jsNumber(0), value: jsNull },
          ],
        },
      ],
    }).bytes!.slice(8),
    [0x20, 47, 0x39, 0x06, 0x11, 0xff, 0x36, 1, 3],
  );
  assert.deepEqual(
    core({
      writes: [
        {
          fn: 'event',
          commitTimeMs: jsNumber(0),
          id: 4,
          value: jsNumber(-1),
          fields: [{ id: 1, type: jsNumber(2), value: jsNumber(12) }],
        },
      ],
    }).bytes!.slice(8),
    [0x10, 47, 0x31, 4, 0xff, 0x86, 1, 0],
  );
  const s: StreamInput = {
    protocolVersion: 5,
    streamId: 1,
    channel: 'regular',
    sequence: 0x0102,
    events: [
      {
        globals: [{ id: 21, value: { t: 'bool', v: true } }],
        commitTimeMs: 1000,
        id: 854,
        weight: 1,
        fields: [
          { id: 6, value: { t: 'int', v: 2 } },
          { id: 4, value: { t: 'bool', v: false } },
        ],
      },
    ],
  };
  assert.deepEqual(
    streamExpected(s),
    [
      0x57, 0x41, 0x4d, 5, 1, 0x02, 0x01, 0, 0x20, 21, 0x20, 47, 0x39, 0x56, 0x03, 0xff, 0x32, 6, 2,
      0x16, 4,
    ],
  );
  assert.deepEqual(utf8([0xd800]), [0xef, 0xbf, 0xbd]);
  assert.deepEqual(utf8([0xd83d, 0xde00]), [0xf0, 0x9f, 0x98, 0x80]);
  assert.deepEqual(utf8([0xdc00, 0xd800]), [0xef, 0xbf, 0xbd, 0xef, 0xbf, 0xbd]);
  assert.deepEqual(float64(-0), [0, 0, 0, 0, 0, 0, 0, 0x80]);
});

test('authored primitives agree with independent platform references', () => {
  assert.equal(
    sha256Hex(Buffer.from('abc')),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
  assert.equal(sha256Hex([]), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  for (const n of [0, 55, 56, 63, 64, 65, 1000, 65542]) {
    const b = Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) & 255);
    assert.equal(sha256Hex(b), createHash('sha256').update(b).digest('hex'));
  }
  for (const text of ['', 'a', 'é€😀', '\u0000\u007f\u0080߿ࠀ￿', '􏿿', 'x\ud800y\udfffz'])
    assert.deepEqual(
      utf8(Array.from({ length: text.length }, (_, i) => text.charCodeAt(i))),
      Array.from(Buffer.from(text, 'utf8')),
    );
});

test('independent decoder projects literal records without throwing on malformed input', () => {
  assert.deepEqual(decodeWam(Uint8Array.from([0x39, 0x06, 0x11, 0xff, 0x86, 2, 1, 0x61]), false), {
    header: null,
    records: [
      {
        kind: 'event',
        last: false,
        extendedId: true,
        id: 4358,
        value: { type: 'int8', decimal: '-1' },
      },
      {
        kind: 'field',
        last: true,
        extendedId: false,
        id: 2,
        value: { type: 'str8', bytes: 1, hex: '61' },
      },
    ],
    error: null,
    offset: 8,
  });
  assert.equal(
    (decodeWam(Uint8Array.from([0x50, 5, 1]), false) as { error: string }).error,
    'truncated',
  );
  assert.equal(
    (decodeWam(Uint8Array.from([0xb0, 5]), false) as { error: string }).error,
    'reserved-value-type-11',
  );
  assert.equal(
    (decodeWam(Uint8Array.from([0x57, 0x41]), true) as { error: string }).error,
    'truncated',
  );
});

test(
  'metadata binds exact assertions, ordered ids, scopes and finite products',
  { timeout: 180000 },
  async () => {
    const source = await readFile(new URL('../' + contractPath, import.meta.url));
    const rows = wamWireRows();
    for (const suite of wamWireSuites(api)) {
      const metadata = JSON.parse(
        await readFile(
          new URL(`../metadata/expansion-20261115/wam/${suite.id}.json`, import.meta.url),
          'utf8',
        ),
      );
      const suiteRows = rows.filter((r) => r.suite === suite.id);
      const expected = {
        schemaVersion: 1,
        id: suite.id,
        version: suite.version,
        title: metadata.title,
        file: 'tests/expansion-20261115-wam.test.ts',
        contractFile: contractPath,
        contractSha256: createHash('sha256').update(source).digest('hex'),
        factory: metadata.factory,
        operations: [...new Set(suiteRows.map((r) => r.operation))],
        testIds: suite.tests.map((t) => t.id),
        caseScopes: suiteRows.map((r) => ({
          testId: r.id,
          scope: r.scope,
          family: r.family,
          probes: r.probes,
        })),
        inputDomains: wamWireScope.domains,
        oracle: wamWireScope.oracle,
        gaps: wamWireScope.gaps,
      };
      assert.deepEqual(metadata, expected);
      assert.equal(typeof metadata.title, 'string');
      assert.ok(Buffer.byteLength(JSON.stringify(metadata)) < 128 * 1024);
      for (const delta of [
        { contractSha256: '0'.repeat(64) },
        { testIds: metadata.testIds.slice(1) },
        { gaps: [] },
        { inputDomains: { exhaustive: true } },
      ])
        assert.throws(() => assert.deepEqual({ ...metadata, ...delta }, expected));
    }
    const count = (family: string) => rows.filter((r) => r.family === family).length;
    assert.equal(count('core-header-product'), 15);
    assert.equal(
      rows.filter((r) => r.family === 'core-header-product').reduce((n, r) => n + r.probes, 0),
      75,
    );
    assert.equal(count('core-field-type-product'), 78);
    assert.equal(count('core-last-field-null-mask'), 16);
    assert.equal(count('web-record-id-guard'), 18);
    assert.equal(count('stream-gkx-weight-injection'), 4);
    assert.equal(rows.length, 456);
    for (const row of rows) assert.doesNotThrow(() => copyValue(row.input), row.id);
    assert.equal(new Set(rows.map((r) => r.id)).size, rows.length);
    assert.ok(wamWireSuites(api).every((s) => s.tests.length <= 256));
  },
);

/** Authored fixture subject: reference control only, never WhatsApp or library qualification. */
function referenceSubject(
  mutate: (operation: string, input: any, value: any) => any = (_o, _i, v) => v,
) {
  return {
    invoke: async (operation: string, input: any): Promise<Value> => {
      let value: any;
      if (operation === wamWireScope.operations.webProtocol)
        value = {
          results: input.sequences.map((s: { writes: WebWrite[] }) => {
            const r = webExpected(s.writes);
            return { bytes: portable(r.bytes), size: r.bytes.length, thrown: r.thrown };
          }),
        };
      else if (operation === wamWireScope.operations.coreBuffer)
        value = {
          results: input.cases.map((c: CoreCase) => {
            const r = coreExpected(c);
            return { ...r, bytes: r.bytes ? portable(r.bytes) : null };
          }),
        };
      else value = { bytes: portable(streamExpected(input)), thrown: null };
      return mutate(operation, input, value);
    },
  };
}
const runAll = async (subject: ReturnType<typeof referenceSubject>) => {
  const failed: string[] = [];
  for (const suite of wamWireSuites(api))
    for (const row of suite.tests)
      try {
        await row.run({ subject, assert: strictAssert });
      } catch {
        failed.push(row.id);
      }
  return failed;
};

test(
  'green control: the authored reference subject satisfies every row',
  { timeout: 180000 },
  async () => {
    assert.deepEqual(await runAll(referenceSubject()), []);
  },
);

test('every row rejects an authored wrong observation', { timeout: 180000 }, async () => {
  for (const suite of wamWireSuites(api))
    for (const row of suite.tests)
      await assert.rejects(
        row.run({
          subject: { invoke: async () => ({ authoredIncorrect: true }) },
          assert: strictAssert,
        }),
      );
});

test(
  'infrastructure and binding faults propagate without reaching assertions',
  { timeout: 180000 },
  async () => {
    for (const suite of wamWireSuites(api))
      for (const row of suite.tests)
        for (const status of ['execution-error', 'binding-unavailable']) {
          const fault = Object.assign(new Error('authored unit fault'), { status });
          await assert.rejects(
            row.run({
              subject: {
                invoke: async () => {
                  throw fault;
                },
              },
              assert: {
                equal: () => assert.fail('reached assertion'),
                bytesEqual: () => assert.fail('reached assertion'),
              },
            }),
            (e) => e === fault,
          );
        }
  },
);

/** Independent mutant encoders: each must be killed by at least one row and only within its family. */
const recode = (bytes: number[], header: boolean, f: (flag: number, kind: number) => number) => {
  const out = [...bytes];
  let at = header ? 8 : 0;
  while (at < out.length) {
    const flag = out[at]!,
      type = flag >> 4,
      idWidth = flag & 8 ? 2 : 1;
    out[at] = f(flag, flag & 3);
    at += 1 + idWidth;
    if (type >= 3 && type <= 6) at += [1, 2, 4, 8][type - 3]!;
    else if (type === 7) at += 8;
    else if (type >= 8) {
      const w = [1, 2, 4][type - 8]!;
      let n = 0;
      for (let i = w - 1; i >= 0; i--) n = n * 256 + out[at + i]!;
      at += w + n;
    }
  }
  return out;
};
const streamMutant = (transform: (b: number[], input: StreamInput) => number[] | 'throw') =>
  referenceSubject((operation, input, value) => {
    if (operation !== wamWireScope.operations.stream) return value;
    const t = transform(streamExpected(input), input);
    return t === 'throw'
      ? { bytes: null, thrown: { index: -1, name: 'string', message: 'missing' } }
      : { bytes: portable(t), thrown: null };
  });
test(
  'mutation controls: independent mutants are killed by their families',
  { timeout: 180000 },
  async () => {
    const mutants: [string, ReturnType<typeof referenceSubject>, RegExp][] = [
      [
        'non-last-field-flag-1',
        streamMutant((b) =>
          recode(b, true, (flag, kind) => (kind === 2 && !(flag & 4) ? (flag & ~3) | 1 : flag)),
        ),
        /stream-portable/,
      ],
      [
        'big-endian-sequence',
        streamMutant((b) => [...b.slice(0, 5), b[6]!, b[5]!, ...b.slice(7)]),
        /stream-portable-v1\/wire-grammar\/(sequence-(1|255|256|4660)|generated-seed)/,
      ],
      [
        'null-field-throws',
        streamMutant((b, i) =>
          i.events.some((e) => e.fields.some((f) => f.value.t === 'null')) ? 'throw' : b,
        ),
        /stream-portable-v1\/wire-grammar\/null-/,
      ],
      [
        'web-booleans-written-as-integers',
        referenceSubject((op, input, value) => {
          if (op !== wamWireScope.operations.webProtocol) return value;
          return {
            results: input.sequences.map((s: { writes: WebWrite[] }) => {
              const r = webExpected(
                s.writes.map((x) =>
                  x.value.js === 'boolean' ? { ...x, value: jsNumber(x.value.value ? 1 : 0) } : x,
                ),
              );
              return { bytes: portable(r.bytes), size: r.bytes.length, thrown: r.thrown };
            }),
          };
        }),
        /web-record-text-v1\/source-characterization\/(global|event|field)-(true|false)/,
      ],
      [
        'core-header-channel-collapse',
        referenceSubject((op, _input, value) =>
          op !== wamWireScope.operations.coreBuffer
            ? value
            : {
                results: value.results.map((r: any) =>
                  r.bytes
                    ? {
                        ...r,
                        bytes: portable(
                          Buffer.from(r.bytes.base64, 'base64').map((x, j) => (j === 7 ? 0 : x)),
                        ),
                      }
                    : r,
                ),
              },
        ),
        /core-buffer-v1\/(wire-grammar|source-characterization)\/header-(realtime|private|uppercase|undefined)/,
      ],
    ];
    for (const [name, subject, family] of mutants) {
      const failed = await runAll(subject);
      assert.ok(failed.length > 0, name + ' survived');
      assert.ok(
        failed.some((id) => family.test(id)),
        name + ' killed outside its family',
      );
    }
  },
);
