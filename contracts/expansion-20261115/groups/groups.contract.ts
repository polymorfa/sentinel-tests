// Authored assertions only. No implementation source or account data belongs here.
export type GroupValue =
  null | boolean | number | string | GroupValue[] | { [key: string]: GroupValue };
interface Context {
  subject: { invoke(operation: string, input: GroupValue): Promise<GroupValue> };
  assert: { equal(actual: unknown, expected: GroupValue): void };
}
interface Test {
  id: string;
  run(context: Context): Promise<void>;
}
interface API {
  contractTest(id: string, run: Test['run']): Test;
}
export const groupKinds = [
  'DEFAULT',
  'COMMUNITY',
  'LINKED_SUBGROUP',
  'LINKED_ANNOUNCEMENT_GROUP',
  'LINKED_GENERAL_GROUP',
] as const;
export const groupRoles = ['absent', 'member', 'admin', 'superadmin'] as const;
export const groupOperations = {
  authority: 'wa.groups.local-authority@1',
  lifecycle: 'wa.groups.local-authority-history@1',
  type: 'wa.groups.type-history@1',
  link: 'wa.groups.invite-link-history@1',
  identity: 'wa.groups.mutation-identity@1',
  metadata: 'wa.groups.binary-metadata@1',
} as const;
export function authorityOracle(kind: string, role: string, flags: number): GroupValue {
  const member = role !== 'absent',
    admin = role === 'admin' || role === 'superadmin';
  const restricted = !!(flags & 1),
    support = !!(flags & 2),
    stopped = !!(flags & 12);
  const active = !stopped && !support;
  const community = kind === 'COMMUNITY',
    cag = kind === 'LINKED_ANNOUNCEMENT_GROUP';
  // Reviewed truth table, independent of model calls and target outputs.
  return {
    subject: active && !cag && (community ? admin : member && (admin || !restricted)),
    description: active && member && (admin || (!restricted && !community && !cag)),
    property: active && admin && !cag,
    ephemeral: active && member && (admin || (!restricted && !cag)),
  };
}
export function typeOracle(
  parent: GroupValue,
  community: GroupValue,
  announcement: GroupValue,
  general: GroupValue,
): string {
  const priority = [
    announcement === true,
    general === true,
    parent !== null,
    community === true,
    true,
  ];
  return [
    'LINKED_ANNOUNCEMENT_GROUP',
    'LINKED_GENERAL_GROUP',
    'LINKED_SUBGROUP',
    'COMMUNITY',
    'DEFAULT',
  ][priority.indexOf(true)]!;
}
const record = (value: GroupValue): Record<string, GroupValue> =>
  value as Record<string, GroupValue>;
const node = (
  tag: string,
  attrs: Record<string, GroupValue> = {},
  content: GroupValue = null,
): GroupValue => ({ tag, attrs, content });
const present = (value: GroupValue): GroupValue => ({ kind: 'value', value });
const undef = (): GroupValue => ({ kind: 'undefined' });
export const metadataFields = [
  'id',
  'subject',
  'size',
  'restrict',
  'announce',
  'isCommunity',
  'isCommunityAnnounce',
  'joinApprovalMode',
  'memberAddMode',
  'linkedParent',
  'ephemeralDuration',
  'participants',
] as const;
const jid = (n: number) => `1555000${String(n).padStart(4, '0')}@s.whatsapp.net`;
export function metadataInput(
  flags: number,
  roles: string[],
  ids = roles.map((_, n) => jid(n + 1)),
): GroupValue {
  const tags = [
    'locked',
    'announcement',
    'parent',
    'default_sub_group',
    'membership_approval_mode',
  ];
  const children: GroupValue[] = tags.flatMap((tag, bit) =>
    flags & (1 << bit) ? [node(tag)] : [],
  );
  if (flags & 32) children.push(node('member_add_mode', {}, 'all_member_add'));
  children.push(
    ...roles.map((role, i) =>
      node('participant', { jid: ids[i]!, ...(role === 'member' ? {} : { type: role }) }),
    ),
  );
  return node('iq', {}, [
    node(
      'group',
      { id: '123456789-42', subject: 'Synthetic café🙂', creation: '0', s_t: '0' },
      children,
    ),
  ]);
}
export function metadataOracle(
  flags: number,
  roles: string[],
  ids = roles.map((_, n) => jid(n + 1)),
): GroupValue {
  return {
    status: 'value',
    fields: {
      id: present('123456789-42@g.us'),
      subject: present('Synthetic café🙂'),
      size: present(roles.length),
      restrict: present(!!(flags & 1)),
      announce: present(!!(flags & 2)),
      isCommunity: present(!!(flags & 4)),
      isCommunityAnnounce: present(!!(flags & 8)),
      joinApprovalMode: present(!!(flags & 16)),
      memberAddMode: present(!!(flags & 32)),
      linkedParent: undef(),
      ephemeralDuration: undef(),
      participants: present(
        roles.map((role, i) => ({
          id: present(ids[i]!),
          phoneNumber: undef(),
          lid: undef(),
          username: undef(),
          admin: role === 'member' ? { kind: 'null' } : present(role),
        })),
      ),
    },
  };
}
export function groupsSuites({ contractTest }: API) {
  const authority: Test[] = [],
    lifecycle: Test[] = [],
    types: Test[] = [],
    links: Test[] = [],
    identity: Test[] = [],
    metadata: Test[] = [];
  const add = (
    tests: Test[],
    family: string,
    id: string,
    operation: string,
    input: GroupValue,
    expected: GroupValue,
  ) => {
    tests.push(
      contractTest(`wa.groups.${family}/${id}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, input), expected);
      }),
    );
  };
  for (const kind of groupKinds)
    for (const role of groupRoles) {
      authority.push(
        contractTest(`wa.groups.authority/${kind}-${role}@1`, async ({ subject, assert }) => {
          for (let flags = 0; flags < 16; flags++)
            assert.equal(
              await subject.invoke(groupOperations.authority, { kind, role, flags }),
              authorityOracle(kind, role, flags),
            );
        }),
      );
      // Every directed role edge plus duplicate delivery and recovery through removal.
      const roles = [role, ...groupRoles.flatMap((next) => [next, next, 'absent', role])];
      for (const flags of [0, 1, 2, 4, 8])
        add(
          lifecycle,
          'authority-history',
          `${kind}-${role}-${flags}`,
          groupOperations.lifecycle,
          { kind, roles, flags },
          roles.map((r) => authorityOracle(kind, r, flags)),
        );
    }
  const values: GroupValue[] = [null, false, true];
  for (let p = 0; p < 3; p++)
    for (let c = 0; c < 3; c++)
      for (let a = 0; a < 3; a++)
        for (let g = 0; g < 3; g++) {
          const parent = [null, '', '111-222@g.us'][p]!;
          const state = {
            parentGroup: parent,
            isParentGroup: values[c]!,
            defaultSubgroup: values[a]!,
            generalSubgroup: values[g]!,
          };
          add(types, 'type', `${p}${c}${a}${g}`, groupOperations.type, { states: [state] }, [
            typeOracle(parent, values[c]!, values[a]!, values[g]!),
          ]);
        }
  const states = [
    { parentGroup: null, isParentGroup: false, defaultSubgroup: false, generalSubgroup: false },
    { parentGroup: null, isParentGroup: true, defaultSubgroup: false, generalSubgroup: false },
    {
      parentGroup: '111-222@g.us',
      isParentGroup: true,
      defaultSubgroup: false,
      generalSubgroup: false,
    },
    {
      parentGroup: '111-222@g.us',
      isParentGroup: true,
      defaultSubgroup: false,
      generalSubgroup: true,
    },
    {
      parentGroup: '111-222@g.us',
      isParentGroup: true,
      defaultSubgroup: true,
      generalSubgroup: true,
    },
  ];
  for (let start = 0; start < states.length; start++)
    for (let end = 0; end < states.length; end++) {
      const history = [states[start]!, states[end]!, states[end]!, states[start]!];
      add(
        types,
        'type',
        `transition-${start}-${end}`,
        groupOperations.type,
        { states: history },
        history.map((s) =>
          typeOracle(s.parentGroup, s.isParentGroup, s.defaultSubgroup, s.generalSubgroup),
        ),
      );
    }
  const codes: GroupValue[] = [
    { $type: 'absent' },
    null,
    '',
    'A',
    'abcDEF012_-',
    'opaque+/=',
    'é🙂',
    'x'.repeat(2048),
  ];
  for (let a = 0; a < codes.length; a++)
    for (let b = 0; b < codes.length; b++) {
      const sequence = [codes[a]!, codes[b]!, codes[b]!, codes[a]!];
      add(
        links,
        'invite-link',
        `${a}-${b}`,
        groupOperations.link,
        { codes: sequence },
        sequence.map((code) =>
          typeof code === 'string' && code.length ? `https://chat.whatsapp.com/${code}` : null,
        ),
      );
    }
  for (const enabled of [false, true])
    for (const allowUsername of [false, true])
      for (const phoneNumber of [null, jid(1)])
        for (const username of [null, '', 'alice.123']) {
          // LID input makes identifier selection independent of the contact-map lookup.
          const input = { enabled, allowUsername, id: '123456789@lid', phoneNumber, username };
          const expected: GroupValue =
            enabled && allowUsername
              ? username !== null
                ? { status: 'value', identity: { lid: '123456789@lid', username } }
                : phoneNumber !== null
                  ? { status: 'value', identity: { lid: '123456789@lid', phoneNumber } }
                  : { status: 'error', name: 'ActionError' }
              : phoneNumber !== null
                ? { status: 'value', identity: { phoneNumber } }
                : { status: 'error', name: 'ActionError' };
          add(
            identity,
            'identity',
            `${Number(enabled)}-${Number(allowUsername)}-${phoneNumber === null ? 'missing-pn' : 'pn'}-${username === null ? 'null' : username === '' ? 'empty' : 'name'}`,
            groupOperations.identity,
            input,
            expected,
          );
        }
  for (let flags = 0; flags < 64; flags++)
    add(
      metadata,
      'metadata',
      `flags-${flags}`,
      groupOperations.metadata,
      metadataInput(flags, ['member', 'admin', 'superadmin']),
      metadataOracle(flags, ['member', 'admin', 'superadmin']),
    );
  // Exhaust all ordered role words up to length four, including duplicate identities.
  for (let length = 0; length <= 4; length++)
    for (let word = 0; word < 3 ** length; word++) {
      const roles = Array.from(
        { length },
        (_, i) => ['member', 'admin', 'superadmin'][Math.floor(word / 3 ** i) % 3]!,
      );
      const ids = roles.map((_, i) => jid((i % 2) + 1));
      add(
        metadata,
        'metadata',
        `participants-${length}-${word}`,
        groupOperations.metadata,
        metadataInput(0, roles, ids),
        metadataOracle(0, roles, ids),
      );
    }
  for (const [name, input, expected] of [
    ['missing-group', node('iq'), { status: 'error', code: 500 }],
    ['missing-id', node('iq', {}, [node('group')]), { status: 'error', code: 500 }],
    [
      'server-denied',
      node('iq', {}, [node('error', { code: '403', text: 'synthetic denial' })]),
      { status: 'error', code: 403 },
    ],
  ] as [string, GroupValue, GroupValue][])
    add(metadata, 'metadata', name, groupOperations.metadata, input, expected);
  for (let seed = 1; seed <= 16; seed++) {
    metadata.push(
      contractTest(`wa.groups.metadata/generated-${seed}@1`, async ({ subject, assert }) => {
        let state = seed;
        for (const length of [0, 1, 2, 7, 31, 127]) {
          const roles = Array.from({ length }, () => {
            state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
            return ['member', 'admin', 'superadmin'][state % 3]!;
          });
          const flags = state % 64;
          assert.equal(
            await subject.invoke(groupOperations.metadata, metadataInput(flags, roles)),
            metadataOracle(flags, roles),
          );
        }
      }),
    );
  }
  // Literal decoder observations: byte/string bodies, zero, missing and parent bindings.
  for (const [name, mutate, change] of [
    [
      'explicit-zero-size',
      (g: Record<string, GroupValue>) => {
        record(g.attrs!).size = '0';
      },
      { size: present(0) },
    ],
    [
      'parent',
      (g: Record<string, GroupValue>) => {
        (g.content as GroupValue[]).push(node('linked_parent', { jid: '111-222@g.us' }));
      },
      { linkedParent: present('111-222@g.us') },
    ],
    [
      'ephemeral-zero',
      (g: Record<string, GroupValue>) => {
        (g.content as GroupValue[]).push(node('ephemeral', { expiration: '0' }));
      },
      { ephemeralDuration: present(0) },
    ],
    [
      'ephemeral-duration',
      (g: Record<string, GroupValue>) => {
        (g.content as GroupValue[]).push(node('ephemeral', { expiration: '86400' }));
      },
      { ephemeralDuration: present(86400) },
    ],
    [
      'qualified-id',
      (g: Record<string, GroupValue>) => {
        record(g.attrs!).id = '123456789-42@g.us';
      },
      {},
    ],
    [
      'unknown-child',
      (g: Record<string, GroupValue>) => {
        (g.content as GroupValue[]).push(node('future', { enabled: 'true' }));
      },
      {},
    ],
  ] as [string, (group: Record<string, GroupValue>) => void, Record<string, GroupValue>][]) {
    const input = metadataInput(0, ['member']),
      root = record(input),
      group = record((root.content as GroupValue[])[0]!);
    mutate(group);
    const expected = record(metadataOracle(0, ['member']));
    Object.assign(record(expected.fields!), change);
    add(metadata, 'metadata', name, groupOperations.metadata, input, expected);
  }
  for (const [name, attrs, expectedFields] of [
    [
      'lid-pn',
      { jid: '123456789@lid', phone_number: jid(1), participant_username: 'alice' },
      {
        id: present('123456789@lid'),
        phoneNumber: present(jid(1)),
        lid: undef(),
        username: present('alice'),
        admin: { kind: 'null' },
      },
    ],
    [
      'pn-lid',
      { jid: jid(1), lid: '123456789@lid', username: 'legacy' },
      {
        id: present(jid(1)),
        phoneNumber: undef(),
        lid: present('123456789@lid'),
        username: present('legacy'),
        admin: { kind: 'null' },
      },
    ],
    [
      'no-invented-pn',
      { jid: '123456789@lid', phone_number: 'other@lid' },
      {
        id: present('123456789@lid'),
        phoneNumber: undef(),
        lid: undef(),
        username: undef(),
        admin: { kind: 'null' },
      },
    ],
    [
      'no-invented-lid',
      { jid: jid(1), lid: jid(2) },
      {
        id: present(jid(1)),
        phoneNumber: undef(),
        lid: undef(),
        username: undef(),
        admin: { kind: 'null' },
      },
    ],
    [
      'username-precedence',
      { jid: jid(1), participant_username: 'primary', username: 'fallback' },
      {
        id: present(jid(1)),
        phoneNumber: undef(),
        lid: undef(),
        username: present('primary'),
        admin: { kind: 'null' },
      },
    ],
    [
      'empty-username-fallback',
      { jid: jid(1), participant_username: '', username: 'fallback' },
      {
        id: present(jid(1)),
        phoneNumber: undef(),
        lid: undef(),
        username: present('fallback'),
        admin: { kind: 'null' },
      },
    ],
    [
      'unknown-role',
      { jid: jid(1), type: 'future-role' },
      {
        id: present(jid(1)),
        phoneNumber: undef(),
        lid: undef(),
        username: undef(),
        admin: present('future-role'),
      },
    ],
    [
      'missing-jid',
      {},
      {
        id: undef(),
        phoneNumber: undef(),
        lid: undef(),
        username: undef(),
        admin: { kind: 'null' },
      },
    ],
  ] as [string, Record<string, GroupValue>, GroupValue][]) {
    const input = metadataInput(0, []),
      group = record((record(input).content as GroupValue[])[0]!);
    group.content = [node('participant', attrs)];
    const expected = record(metadataOracle(0, [])),
      fields = record(expected.fields!);
    fields.size = present(1);
    fields.participants = present([expectedFields]);
    add(metadata, 'metadata', name, groupOperations.metadata, input, expected);
  }
  for (const [size, expectedSize] of [
    ['-1', -1],
    ['1', 1],
    ['9007199254740991', 9007199254740991],
    ['NaN', { $type: 'float64', value: 'nan' }],
    ['Infinity', { $type: 'float64', value: 'infinity' }],
    ['-0', { $type: 'float64', value: '-0' }],
  ] as [string, GroupValue][]) {
    const input = metadataInput(0, []),
      group = record((record(input).content as GroupValue[])[0]!);
    record(group.attrs!).size = size;
    const expected = record(metadataOracle(0, []));
    record(expected.fields!).size = present(expectedSize);
    add(metadata, 'metadata', `numeric-size-${size}`, groupOperations.metadata, input, expected);
  }
  return [
    { id: 'wa.groups.authority-v1', version: 1, tests: authority },
    { id: 'wa.groups.authority-history-v1', version: 1, tests: lifecycle },
    { id: 'wa.groups.type-v1', version: 1, tests: types },
    { id: 'wa.groups.invite-link-v1', version: 1, tests: links },
    {
      id: 'wa.groups.identity-disabled-v1',
      version: 1,
      tests: identity.filter((t) => t.id.startsWith('wa.groups.identity/0-')),
    },
    {
      id: 'wa.groups.identity-enabled-v1',
      version: 1,
      tests: identity.filter((t) => t.id.startsWith('wa.groups.identity/1-')),
    },
    { id: 'wa.groups.metadata-v1', version: 1, tests: metadata },
  ];
}
