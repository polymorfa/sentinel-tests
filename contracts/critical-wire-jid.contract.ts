// Authored literal byte grammar, never a target-generated round-trip oracle.
// Generic token grammar is published by sigalor/whatsapp-web-reveng and Baileys WABinary/constants.ts.
// Explicit source-characterization rows are not normative server/caller acceptance requirements.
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
const hex = (s: string) => Uint8Array.from(s.match(/../g) ?? [], (x) => parseInt(x, 16));
const header = '00f803fc027a7afc027a7a',
  user = 'fc027521',
  generic = 'fc0f6578616d706c652e696e76616c6964';
const u16 = (v: number) => v.toString(16).padStart(4, '0');
const frame = (body: string) => hex(header + body);
const servers: Record<number, string> = {
  0: 's.whatsapp.net',
  1: 'lid',
  128: 'hosted',
  129: 'hosted.lid',
};
export const criticalWireJidScope = {
  operations: ['wa.node-jid.encode@1', 'wa.node-jid.decode@1'],
  properties: [
    'Independent literal JID_PAIR, AD_JID, FB_JID and INTEROP_JID bytes inside a fixed one-attribute stanza',
    'Preserve null versus empty pair users, UTF-8/raw/numeric-packed users, domain selectors and one/two-byte device and integrator framing',
    'All256 one-byte device values for each of four stated AD domains, with exact independent byte expectations',
    'Reject every proper prefix of one stated valid frame from each of four JID wire types',
    'Explicit source-characterization of all256 domain bytes, native display strings and AD overflow behavior; not normative caller/server policy',
  ],
  domains: {
    domainSelectors: [0, 1, 128, 129],
    deviceByteValues: 256,
    uint16Boundaries: [0, 1, 256, 65535],
    domainCharacterizationBytes: 256,
    maxCases: 256,
    maxFrameBytes: 4096,
  },
  gaps: [
    'Original reference is historical; no current-revision, routing, caller validation or server acceptance claim',
    'Native constructor representation and display policy differences remain visible failed cells, never coerced into parity',
    'Alias/rejection domain behavior, Interop suffix requirements and same-width overflow are source characterization, not protocol security findings',
    'Other node shapes, all token dictionaries, compression, unbounded users/servers and resource-exhaustion domains remain unqualified',
    'Finite exhaustive byte domains and literal known answers are not formal or security proofs',
  ],
} as const;
export function criticalWireJidSuite({ contractTest, bytes }: API) {
  const observe = async (ctx: Context, operation: string, input: Value) => {
    const r = (await ctx.subject.invoke(operation, input)) as {
      results: { status: string; value: Value }[];
    };
    return r.results;
  };
  const projected = (r: { status: string; value: Value }[]) =>
    r.map((x) => ({ status: x.status, value: x.value }));
  const vectors: {
    name: string;
    jid: Value;
    body: string;
    text: string;
    characterization?: boolean;
  }[] = [
    {
      name: 'pair-null',
      jid: { kind: 'pair', user: null, server: 'example.invalid' },
      body: 'fa00' + generic,
      text: 'example.invalid',
    },
    {
      name: 'pair-empty',
      jid: { kind: 'pair', user: '', server: 'example.invalid' },
      body: 'fafc00' + generic,
      text: '@example.invalid',
      characterization: true,
    },
    {
      name: 'pair-raw',
      jid: { kind: 'pair', user: 'u!', server: 'example.invalid' },
      body: 'fa' + user + generic,
      text: 'u!@example.invalid',
    },
    {
      name: 'pair-utf8',
      jid: { kind: 'pair', user: 'λ', server: 'example.invalid' },
      body: 'fafc02cebb' + generic,
      text: 'λ@example.invalid',
    },
    {
      name: 'pair-numeric',
      jid: { kind: 'pair', user: '12345', server: 'example.invalid' },
      body: 'faff8312345f' + generic,
      text: '12345@example.invalid',
    },
    ...[0, 1, 256, 65535].map((device) => ({
      name: `messenger-${device}`,
      jid: { kind: 'messenger', user: 'u!', device },
      body: 'f6' + user + u16(device) + 'cc',
      text: `u!:${device}@msgr`,
      characterization: device === 0,
    })),
    ...[0, 1, 65535].flatMap((device) =>
      [0, 1, 65535].map((integrator) => ({
        name: `interop-${device}-${integrator}`,
        jid: { kind: 'interop', user: 'u!', device, integrator },
        body: 'f5' + user + u16(device) + u16(integrator) + 'fc07696e7465726f70',
        text: `${integrator}-u!:${device}@interop`,
        characterization: true,
      })),
    ),
  ];
  const tests = [];
  for (const v of vectors) {
    tests.push(
      contractTest(
        `wa.node-jid/${v.characterization ? 'source-characterization-' : ''}encode-${v.name}@1`,
        async (ctx) => {
          const r = await observe(ctx, 'wa.node-jid.encode@1', { jids: [v.jid] });
          ctx.assert.equal(
            r.map((x) => x.status),
            ['ok'],
          );
          ctx.assert.bytesEqual(r[0]!.value, frame(v.body));
        },
      ),
    );
    tests.push(
      contractTest(
        `wa.node-jid/${v.characterization ? 'source-characterization-' : ''}decode-${v.name}@1`,
        async (ctx) => {
          const r = await observe(ctx, 'wa.node-jid.decode@1', { frames: [bytes(frame(v.body))] });
          ctx.assert.equal(projected(r), [{ status: 'ok', value: { type: 'jid', text: v.text } }]);
        },
      ),
    );
  }
  for (const domain of [0, 1, 128, 129]) {
    tests.push(
      contractTest(`wa.node-jid/exhaustive-device-encode-domain-${domain}@1`, async (ctx) => {
        const jids = Array.from({ length: 256 }, (_, device) => ({
          kind: 'device',
          user: 'u!',
          domain,
          device,
        }));
        const actual = await observe(ctx, 'wa.node-jid.encode@1', { jids });
        ctx.assert.equal(
          projected(actual),
          jids.map((j) => ({
            status: 'ok',
            value: bytes(
              frame(
                'f7' +
                  domain.toString(16).padStart(2, '0') +
                  j.device.toString(16).padStart(2, '0') +
                  user,
              ),
            ),
          })),
        );
      }),
    );
    tests.push(
      contractTest(`wa.node-jid/exhaustive-device-decode-domain-${domain}@1`, async (ctx) => {
        const frames = Array.from({ length: 256 }, (_, d) =>
          bytes(
            frame(
              'f7' + domain.toString(16).padStart(2, '0') + d.toString(16).padStart(2, '0') + user,
            ),
          ),
        );
        ctx.assert.equal(
          projected(await observe(ctx, 'wa.node-jid.decode@1', { frames })),
          frames.map((_, d) => ({
            status: 'ok',
            value: { type: 'jid', text: `u!${d ? ':' + d : ''}@${servers[domain]}` },
          })),
        );
      }),
    );
  }
  tests.push(
    contractTest('wa.node-jid/source-characterization-uint8-overflow@1', async (ctx) => {
      const r = await observe(ctx, 'wa.node-jid.encode@1', {
        jids: [256, 65535].map((device) => ({ kind: 'device', user: 'u!', domain: 0, device })),
      });
      ctx.assert.equal(projected(r), [
        { status: 'operation-error', value: null },
        { status: 'operation-error', value: null },
      ]);
    }),
  );
  tests.push(
    contractTest('wa.node-jid/source-characterization-domain-byte-policy@1', async (ctx) => {
      const frames = Array.from({ length: 256 }, (_, d) =>
        bytes(frame('f7' + d.toString(16).padStart(2, '0') + '01' + user)),
      );
      const expected = frames.map((_, d) => {
        const domain =
          d === 0
            ? 0
            : d === 1
              ? 1
              : (d & 1) === 0 && (d & 128) !== 0
                ? 128
                : d === 129
                  ? 129
                  : null;
        return domain === null
          ? { status: 'operation-error', value: null }
          : { status: 'ok', value: { type: 'jid', text: `u!:1@${servers[domain]}` } };
      });
      ctx.assert.equal(projected(await observe(ctx, 'wa.node-jid.decode@1', { frames })), expected);
    }),
  );
  for (const [name, body] of [
    ['pair', 'fa' + user + generic],
    ['device', 'f70001' + user],
    ['messenger', 'f6' + user + 'ffffcc'],
    ['interop', 'f5' + user + 'fffffffffc07696e7465726f70'],
  ] as const) {
    const valid = frame(body);
    tests.push(
      contractTest(
        `wa.node-jid/${name === 'interop' ? 'source-characterization-' : ''}reject-all-proper-prefixes-${name}@1`,
        async (ctx) => {
          const frames = Array.from({ length: valid.length }, (_, n) => bytes(valid.slice(0, n)));
          ctx.assert.equal(
            projected(await observe(ctx, 'wa.node-jid.decode@1', { frames })),
            frames.map(() => ({ status: 'operation-error', value: null })),
          );
        },
      ),
    );
  }
  for (const [name, body] of [
    ['pair-null-server', 'fa' + user + '00'],
    ['device-null-user', 'f7000100'],
    ['messenger-null-user', 'f6000001cc'],
    ['interop-null-user', 'f50000010001fc07696e7465726f70'],
  ] as const)
    tests.push(
      contractTest(`wa.node-jid/reject-${name}@1`, async (ctx) =>
        ctx.assert.equal(
          projected(await observe(ctx, 'wa.node-jid.decode@1', { frames: [bytes(frame(body))] })),
          [{ status: 'operation-error', value: null }],
        ),
      ),
    );
  return { id: 'wa.critical-wire-jid', version: 1, tests };
}
