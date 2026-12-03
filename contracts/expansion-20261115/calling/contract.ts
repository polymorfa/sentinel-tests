// Authored source-characterization contracts. No vendor code, engine or source executes here.
export type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
export interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
}
export interface Test {
  id: string;
  run(context: Context): Promise<void>;
}
export interface API {
  contractTest(id: string, run: Test['run']): Test;
}
export const missing: Value = { $type: 'absent' };
export const callStates = Array.from({ length: 16 }, (_, n) => n);
export const videoStates = [...Array.from({ length: 12 }, (_, n) => n), 20];
export const operations = {
  state: 'wa.calling.state-predicates@1',
  video: 'wa.calling.video-predicates@1',
  initialVideo: 'wa.calling.initial-video@1',
  url: 'wa.calling.link-url@1',
  json: 'wa.calling.native-json@1',
  offer: 'wa.calling.offer-placeholder@1',
  build: 'library.calling.build-stanza@1',
  latency: 'library.calling.encode-latency@1',
} as const;
export const scope = {
  qualification: 'source-characterization-only',
  seed: 0x15ca11,
  gaps: [
    'No actual original or library execution until admitted sandbox, exact source/provider/runtime pins and runtime lease exist.',
    'Predicates classify supplied states; timelines do not execute a call state machine or establish valid network transitions.',
    'Source-exact offer parsing depends on original JID/parser/provider closure. Missing closure is infrastructure, never a null observation.',
    'C1/C3 engine, matching WASM/glue/imports, sixteen workers, browser realms, codecs, devices and media delivery remain unqualified.',
    'Full caller/bootstrap/gate/provider closure and unknown or unbounded assignment domains remain open; no observed server/cohort claim.',
    'Native stanza construction is library-only characterization; no server/peer acceptance, signaling transport or library lifecycle claim.',
  ],
};
export const stateColumns = [
  'isCallOutgoing',
  'isCallIncoming',
  'isCallScreening',
  'isCallIncomingForRole',
  'isCallOutgoingForRole',
  'isCallConnecting',
  'isCallActive',
  'isCallConnected',
  'isCallTerminal',
  'isCallRinging',
];
export const videoColumns = [
  'isVideoStateInactiveForCallMode',
  'isVideoInactive',
  'isVideoPaused',
  'isVideoMuted',
  'shouldShowVideo',
  'isVideoEnabled',
];
// Independent truth tables by numeric enum, rather than calling target helpers as an oracle.
export function stateAnswer(s: Value, role: Value): Value {
  const outgoing = s === 1 || s === 2,
    incoming = s === 3 || s === 8,
    screening = s === 15;
  return [
    outgoing,
    incoming,
    screening,
    incoming || (role === false && screening),
    outgoing || (role === true && screening),
    s === 4,
    s === 6,
    s === 6 || s === 11,
    s === 0 || s === 7 || s === 13,
    outgoing || incoming,
  ];
}
export function videoAnswer(s: Value): Value {
  const inactive = [0, 6, 10].includes(s as number),
    paused = s === 2;
  return [
    s === null ||
      JSON.stringify(s) === JSON.stringify(missing) ||
      [0, 5, 6, 7, 8, 9, 20].includes(s as number),
    inactive,
    paused,
    inactive || paused,
    [1, 2, 4].includes(s as number),
    s === 1,
  ];
}
function check(api: API, id: string, operation: string, input: Value, expected: Value): Test {
  return api.contractTest(id + '@1', async (ctx) =>
    ctx.assert.equal(await ctx.subject.invoke(operation, input), expected),
  );
}
export function callingStateSuite(api: API) {
  const tests: Test[] = [];
  const states: Value[] = [...callStates, -1, 16, 255, null, missing, '6'];
  const roles: Value[] = [false, true, null, missing, 0, 1];
  // One obligation per enum state, with every declared role in the same observation.
  for (const [i, state] of states.entries())
    tests.push(
      check(
        api,
        `calling.state/truth-table-${i}`,
        operations.state,
        { rows: roles.map((role) => ({ state, role })) },
        roles.map((role) => stateAnswer(state, role)),
      ),
    );
  for (const [i, state] of [...videoStates, -1, 12, 255, null, missing, '1'].entries())
    tests.push(
      check(api, `calling.video/truth-table-${i}`, operations.video, { states: [state] }, [
        videoAnswer(state),
      ]),
    );
  for (const video of [false, true])
    for (const stopped of [false, true])
      tests.push(
        check(
          api,
          `calling.video/initial-${video}-${stopped}`,
          operations.initialVideo,
          { rows: [{ video, stopped }] },
          [video ? (stopped ? 6 : 1) : 0],
        ),
      );
  // All ordered state pairs; results characterize pure helper re-reads, not engine transitions.
  tests.push(
    check(
      api,
      'calling.state/all-ordered-pairs-role-reversal',
      operations.state,
      {
        rows: callStates.flatMap((state) =>
          callStates.flatMap((next) => [
            { state, role: false },
            { state: next, role: true },
          ]),
        ),
      },
      callStates.flatMap((state) =>
        callStates.flatMap((next) => [stateAnswer(state, false), stateAnswer(next, true)]),
      ),
    ),
  );
  for (const [name, states] of Object.entries({
    outgoing: [0, 1, 2, 5, 6, 13, 0],
    incoming: [0, 8, 3, 4, 6, 13, 0],
    reject: [0, 3, 13, 0, 3],
    timeout: [0, 1, 13, 0, 1],
    rejoin: [6, 9, 11, 6, 13],
    screen: [3, 15, 4, 6, 7, 0],
  }))
    tests.push(
      check(
        api,
        `calling.state/classify-trace-${name}`,
        operations.state,
        { rows: states.map((state) => ({ state, role: false })) },
        states.map((state) => stateAnswer(state, false)),
      ),
    );
  return { id: 'wa.calling.state-v1', version: 1, tests };
}
export function callingBoundarySuite(api: API) {
  const tests: Test[] = [];
  const tokens: Value[] = [
    missing,
    null,
    '',
    'A',
    'A_b012',
    'λ',
    'a/b',
    'a?x=1',
    'a#b',
    '%00',
    ' '.repeat(8),
    'x'.repeat(4096),
  ];
  for (const [i, token] of tokens.entries())
    for (const video of [false, true])
      tests.push(
        check(api, `calling.link/url-${i}-${video}`, operations.url, { rows: [{ token, video }] }, [
          token === null || token === missing || token === ''
            ? null
            : `https://call.whatsapp.com/${video ? 'video' : 'voice'}/${token}`,
        ]),
      );
  const valid: Value[] = [
    null,
    false,
    true,
    0,
    1,
    -1,
    '',
    'λ\u0000',
    [],
    {},
    [0, null, false],
    { callId: 'synthetic', state: 0, participant: null },
    { n: 9007199254740991 },
    { n: 0 },
  ];
  for (const [i, value] of valid.entries())
    tests.push(
      check(
        api,
        `calling.bridge/json-value-${i}`,
        operations.json,
        { texts: [JSON.stringify(value)] },
        [value],
      ),
    );
  const invalid = [
    '',
    'undefined',
    '[',
    '{',
    '{"x":}',
    '{"x":1,}',
    '[1,]',
    'NaN',
    'Infinity',
    '01',
    '+1',
    'true false',
    'null\u0000',
    '"\n"',
    '"\\uZZZZ"',
  ];
  for (const [i, text] of invalid.entries())
    tests.push(
      check(api, `calling.bridge/malformed-${i}`, operations.json, { texts: [text] }, [null]),
    );
  tests.push(
    check(
      api,
      'calling.bridge/duplicate-key-last-value',
      operations.json,
      { texts: ['{"state":1,"state":0}', '{"x":null,"x":false}'] },
      [{ state: 0 }, { x: false }],
    ),
  );
  tests.push(
    check(
      api,
      'calling.bridge/reject-then-recover',
      operations.json,
      { texts: ['{', '{"state":0}', '[', 'false', 'null'] },
      [null, { state: 0 }, null, false, null],
    ),
  );
  let seed = scope.seed;
  const values: Value[] = Array.from({ length: 256 }, (_, index) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return {
      index,
      callId: `synthetic-${seed.toString(16)}`,
      state: seed % 16,
      participants: [`${seed % 99999}@s.whatsapp.net`],
      optional: index % 2 ? null : false,
    };
  });
  tests.push(
    check(
      api,
      'calling.bridge/generated-structure-preservation',
      operations.json,
      { texts: values.map((v) => JSON.stringify(v)) },
      values,
    ),
  );
  return { id: 'wa.calling.boundaries-v1', version: 1, tests };
}
export type Node = { tag: string; attrs: { [key: string]: Value }; content: Value };
export const node = (tag: string, attrs: Node['attrs'] = {}, content: Value = null): Node => ({
  tag,
  attrs,
  content,
});
export const jid = (text: string): Value => ({ kind: 'jid', text });
export const blob = (base64: string): Value => ({ $type: 'bytes', base64 });
export const creator = '10001@s.whatsapp.net',
  peer = '10002:3@s.whatsapp.net';
export function callingOfferSuite(api: API) {
  const tests: Test[] = [];
  for (const video of [false, true])
    for (const group of [false, true])
      for (const timestamp of [false, true]) {
        const attrs: Node['attrs'] = { 'call-id': 'synthetic-call', 'call-creator': jid(creator) };
        if (group) attrs['group-jid'] = jid('100-200@g.us');
        const offer = node('offer', attrs, video ? [node('video')] : []);
        tests.push(
          check(
            api,
            `calling.offer/fields-${video}-${group}-${timestamp}`,
            operations.offer,
            { nodes: [node('call', timestamp ? { t: '42' } : {}, [offer])] },
            [
              {
                callId: 'synthetic-call',
                callCreator: creator,
                groupJid: group ? '100-200@g.us' : null,
                isVideoCall: video,
                t: timestamp ? 42 : 0,
              },
            ],
          ),
        );
      }
  const good = node('offer', { 'call-id': 'synthetic-call', 'call-creator': jid(creator) }, []);
  const bad: [string, Node][] = [
    ['wrong-envelope', node('message', {}, [good])],
    ['empty', node('call', {}, [])],
    ['reject', node('call', {}, [node('reject')])],
    ['terminate', node('call', {}, [node('terminate')])],
    ['nonfirst-offer', node('call', {}, [node('reject'), good])],
    ['missing-id', node('call', {}, [node('offer', { 'call-creator': jid(creator) }, [])])],
    ['missing-creator', node('call', {}, [node('offer', { 'call-id': 'id' }, [])])],
  ];
  for (const [name, n] of bad)
    tests.push(
      check(api, `calling.offer/reject-${name}`, operations.offer, { nodes: [n] }, [null]),
    );
  tests.push(
    check(
      api,
      'calling.offer/repeat-reject-recover',
      operations.offer,
      { nodes: [good, node('call', {}, [good]), node('call', {}, []), node('call', {}, [good])] },
      [
        null,
        {
          callId: 'synthetic-call',
          callCreator: creator,
          groupJid: null,
          isVideoCall: false,
          t: 0,
        },
        null,
        {
          callId: 'synthetic-call',
          callCreator: creator,
          groupJid: null,
          isVideoCall: false,
          t: 0,
        },
      ],
    ),
  );
  return { id: 'wa.calling.offer-v1', version: 1, tests };
}
const wrap = (action: Node, id?: string): Node =>
  node('call', id === undefined ? { to: jid(peer) } : { to: jid(peer), id }, [action]);
const identity = { 'call-id': 'synthetic-call', 'call-creator': jid(creator) };
const audio = (rate: string) => node('audio', { enc: 'opus', rate });
// Library-only wire construction obligations. These do not assert WA engine behavior.
export function callingLibrarySuite(api: API) {
  const tests: Test[] = [];
  for (const [name, value] of [
    ['zero', 0],
    ['one', 1],
    ['below-wrap', 0xfdffffff],
    ['wrap', 0xfe000000],
    ['max', 0xffffffff],
  ] as const)
    tests.push(
      check(
        api,
        `calling.library/latency-${name}`,
        operations.latency,
        { rtt: value },
        String((33554432 + value) >>> 0),
      ),
    );
  for (const method of ['reject', 'heartbeat', 'mute', 'terminate', 'transport'] as const) {
    const attrs: Node['attrs'] = { ...identity };
    let content: Value = null;
    if (method === 'mute') attrs['mute-state'] = '0';
    if (method === 'transport') content = [node('net', { medium: '2', protocol: '0' })];
    const tag = method === 'mute' ? 'mute_v2' : method;
    let expected = wrap(node(tag, attrs, content));
    if (method === 'heartbeat')
      expected = node('call', { to: 'synthetic-call@call', id: 'request' }, [node(tag, attrs)]);
    tests.push(
      check(
        api,
        `calling.library/${method}`,
        operations.build,
        { method, callId: 'synthetic-call', creator, peer, id: 'request', muteState: '0' },
        expected,
      ),
    );
  }
  for (const reason of [null, '', 'timeout', 'rejected'])
    for (const devices of [
      [],
      ['10003:2@s.whatsapp.net'],
      ['10003:2@s.whatsapp.net', '10004:0@s.whatsapp.net'],
    ]) {
      const attrs: Node['attrs'] = { ...identity };
      if (reason !== null) attrs.reason = reason;
      const children = devices.length
        ? [
            node(
              'destination',
              {},
              // Pinned HyperMeow JID.String omits a zero device suffix (types/jid.go:216-227).
              devices.map((d) =>
                node('to', {
                  jid: jid(d === '10004:0@s.whatsapp.net' ? '10004@s.whatsapp.net' : d),
                }),
              ),
            ),
          ]
        : null;
      tests.push(
        check(
          api,
          `calling.library/terminate-${reason === null ? 'absent' : reason || 'empty'}-${devices.length}`,
          operations.build,
          { method: 'terminate', callId: 'synthetic-call', creator, peer, reason, devices },
          wrap(node('terminate', attrs, children)),
        ),
      );
    }
  for (const type of [null, '', '0', '9', '09'])
    for (const relay of [null, '', 'AQID']) {
      const attrs: Node['attrs'] = { ...identity };
      if (type !== null) attrs['transport-message-type'] = type;
      const children: Value[] = [];
      if (relay !== null) children.push(node('te', { priority: '1' }, blob(relay)));
      children.push(node('net', type === '9' ? { medium: '2' } : { medium: '2', protocol: '0' }));
      tests.push(
        check(
          api,
          `calling.library/transport-${type === null ? 'absent' : type || 'empty'}-${relay === null ? 'absent' : relay || 'empty'}`,
          operations.build,
          {
            method: 'transport',
            callId: 'synthetic-call',
            creator,
            peer,
            transportType: type,
            relay,
          },
          wrap(node('transport', attrs, children)),
        ),
      );
    }
  for (const mask of Array.from({ length: 32 }, (_, i) => i)) {
    const video = Boolean(mask & 1),
      privacy = Boolean(mask & 2),
      capability = Boolean(mask & 4),
      deviceIdentity = Boolean(mask & 8),
      multi = Boolean(mask & 16);
    const input: Value = {
      method: 'offer',
      callId: 'synthetic-call',
      creator,
      peer,
      video,
      privacy: privacy ? 'AQI=' : null,
      capability: capability ? 'AQX3CeC7Ew==' : null,
      deviceIdentity: deviceIdentity ? 'BAU=' : null,
      devices: multi
        ? ['10003:2@s.whatsapp.net', '10004@s.whatsapp.net']
        : ['10003:2@s.whatsapp.net'],
    };
    const children: Value[] = [];
    if (privacy) children.push(node('privacy', {}, blob('AQI=')));
    children.push(audio('8000'), audio('16000'));
    if (video)
      children.push(
        node('video', {
          enc: 'h.264',
          dec: 'H264',
          screen_width: '1920',
          screen_height: '1080',
          device_orientation: '0',
        }),
      );
    children.push(node('net', { medium: '3' }));
    if (capability)
      children.push(
        node('capability', { ver: '1' }, blob(video ? 'AQX3CeD6Ew==' : 'AQX3CeC7Ew==')),
      );
    const enc = () => node('enc', { v: '2', type: 'msg', count: '0' }, blob('Bgc='));
    children.push(
      multi
        ? node(
            'destination',
            {},
            ['10003:2@s.whatsapp.net', '10004@s.whatsapp.net'].map((d) =>
              node('to', { jid: jid(d) }, [enc()]),
            ),
          )
        : enc(),
    );
    children.push(node('encopt', { keygen: '2' }));
    if (deviceIdentity) children.push(node('device-identity', {}, blob('BAU=')));
    tests.push(
      check(
        api,
        `calling.library/offer-options-${mask}`,
        operations.build,
        input,
        wrap(node('offer', identity, children)),
      ),
    );
  }
  for (const video of [false, true])
    for (const rates of [[], ['8000'], ['8000', '16000']]) {
      const children: Value[] = rates.map(audio);
      if (video)
        children.push(
          node('video', {
            dec: 'H264',
            device_orientation: '0',
            screen_width: '0',
            screen_height: '0',
          }),
        );
      children.push(
        node('encopt', { keygen: '2' }),
        node('capability', { ver: '1' }, blob(video ? 'AQX3CeC7Ew==' : 'AQX3CeC7Bw==')),
      );
      tests.push(
        check(
          api,
          `calling.library/preaccept-${video}-${rates.length}`,
          operations.build,
          {
            method: 'preaccept',
            callId: 'synthetic-call',
            creator,
            peer,
            id: 'request',
            video,
            rates,
          },
          wrap(node('preaccept', identity, children), 'request'),
        ),
      );
    }
  return { id: 'library.calling.signaling-v1', version: 1, tests };
}
export const callingSuites = (api: API) => [
  callingStateSuite(api),
  callingBoundarySuite(api),
  callingOfferSuite(api),
  callingLibrarySuite(api),
  callingControlSuite(api),
  callingAcceptSuite(api),
];

export const parseControlOperation = 'library.calling.parse-control@1';
export const parseLinkOperation = 'library.calling.parse-link-create@1';
export function callingControlSuite(api: API) {
  const tests: Test[] = [];
  for (const state of ['0', '1', '2', '', 'true']) {
    const n = node('user_action', { ...identity, action: 'raise_hand' }, [
      node('raise_hand', { 'raise-hand-state': state }),
    ]);
    tests.push(
      check(
        api,
        `calling.control/raise-hand-${state || 'empty'}`,
        parseControlOperation,
        { kind: 'raise-hand', node: n },
        state === '0' || state === '1'
          ? { status: 'ok', raised: state === '1' }
          : { status: 'rejected' },
      ),
    );
  }
  const raise = node('user_action', { ...identity, action: 'raise_hand' }, [
    node('raise_hand', { 'raise-hand-state': '1' }),
  ]);
  for (const [name, n] of [
    ['wrong-tag', node('call', raise.attrs, raise.content)],
    ['missing-child', node('user_action', raise.attrs, [])],
    [
      'missing-id',
      node('user_action', { 'call-creator': jid(creator), action: 'raise_hand' }, raise.content),
    ],
    ['wrong-action', node('user_action', { ...identity, action: 'unknown' }, raise.content)],
  ] as const)
    tests.push(
      check(
        api,
        `calling.control/raise-hand-${name}`,
        parseControlOperation,
        { kind: 'raise-hand', node: n },
        { status: 'rejected' },
      ),
    );
  for (const state of [1, 2])
    for (const version of [0, 1, 2, 4294967295])
      for (const id of [null, 0, 1, 4294967295]) {
        const attrs: Node['attrs'] = { screenshare_state: String(state), version: String(version) };
        if (id !== null) attrs.screen_share_id = String(id);
        tests.push(
          check(
            api,
            `calling.control/screen-${state}-${version}-${id ?? 'absent'}`,
            parseControlOperation,
            { kind: 'screen', node: node('screen_share', attrs) },
            { status: 'ok', state, version, hasId: id !== null, id: id ?? 0 },
          ),
        );
      }
  for (const [field, value] of [
    ['screenshare_state', '0'],
    ['screenshare_state', '3'],
    ['screenshare_state', '-1'],
    ['screenshare_state', 'x'],
    ['version', '-1'],
    ['version', '4294967296'],
    ['version', 'x'],
    ['screen_share_id', '-1'],
    ['screen_share_id', '4294967296'],
    ['screen_share_id', 'x'],
  ] as const)
    tests.push(
      check(
        api,
        `calling.control/screen-reject-${field}-${value}`,
        parseControlOperation,
        {
          kind: 'screen',
          node: node('screen_share', { screenshare_state: '1', version: '2', [field]: value }),
        },
        { status: 'rejected' },
      ),
    );
  for (const media of ['audio', 'video', 'voice', '', 'VIDEO'])
    for (const token of ['synthetic', '']) {
      const n = node('ack', { class: 'call', type: 'link_create' }, [
        node('link_create', { media, token }),
      ]);
      tests.push(
        check(
          api,
          `calling.link/create-ack-${media || 'empty'}-${token || 'empty'}`,
          parseLinkOperation,
          { node: n },
          (media === 'audio' || media === 'video') && token !== ''
            ? { status: 'ok', media, token }
            : { status: 'rejected' },
        ),
      );
    }
  for (const [name, n] of [
    ['wrong-tag', node('call', { class: 'call', type: 'link_create' }, [])],
    ['wrong-class', node('ack', { class: 'message', type: 'link_create' }, [])],
    ['wrong-type', node('ack', { class: 'call', type: 'link_query' }, [])],
    ['missing-child', node('ack', { class: 'call', type: 'link_create' }, [])],
  ] as const)
    tests.push(
      check(
        api,
        `calling.link/create-ack-${name}`,
        parseLinkOperation,
        { node: n },
        { status: 'rejected' },
      ),
    );
  return { id: 'library.calling.control-v1', version: 1, tests };
}

export function callingAcceptSuite(api: API) {
  const tests: Test[] = [];
  for (const mask of Array.from({ length: 64 }, (_, i) => i))
    for (const rates of [[], ['16000'], ['8000', '16000']]) {
      const video = Boolean(mask & 1),
        relay = Boolean(mask & 2),
        capability = Boolean(mask & 4),
        metadata = Boolean(mask & 8),
        rte = Boolean(mask & 16),
        settings = Boolean(mask & 32);
      const input: Value = {
        method: 'accept',
        callId: 'synthetic-call',
        creator,
        peer,
        video,
        rates,
        relay: relay ? 'AQI=' : null,
        capability: capability ? 'AwQ=' : null,
        metadata: metadata ? { synthetic: '1' } : null,
        rte: rte ? 'BQY=' : null,
        voipSettings: settings ? 'Bwg=' : null,
      };
      const children: Value[] = rates.map(audio);
      if (video) children.push(node('video', { dec: 'H264', device_orientation: '0' }));
      if (relay) children.push(node('te', { priority: '2' }, blob('AQI=')));
      children.push(node('net', { medium: '2' }), node('encopt', { keygen: '2' }));
      if (capability) children.push(node('capability', { ver: '1' }, blob('AwQ=')));
      if (metadata) children.push(node('metadata', { synthetic: '1' }));
      if (rte) children.push(node('rte', {}, blob('BQY=')));
      if (settings) children.push(node('voip_settings', { uncompressed: '1' }, blob('Bwg=')));
      tests.push(
        check(
          api,
          `calling.library/accept-options-${mask}-rates-${rates.length}`,
          operations.build,
          input,
          wrap(node('accept', identity, children)),
        ),
      );
    }
  return { id: 'library.calling.accept-v1', version: 1, tests };
}
