// Shared executable durable-state assertions for a library's real Signal session store.
// The oracle is an independent finite map model held by the runner. Adapters receive only the
// step list; they never receive expected records. Each scenario starts on a fresh empty store,
// and `reopen` must close every native handle and reopen the same persistent location.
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
  ): { id: string; run(context: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}

const operation = 'library.signal-session-store.sequence@1';
export const signalSessionStoreScope = {
  id: 'library.portability.signal-session-store-v1',
  version: 1,
  operations: [operation],
  stepGrammar: [
    'put {address,record:bytes} -> {op:put}',
    'get {address} -> {op:get,record:bytes|absent}',
    'has {address} -> {op:has,present:boolean}',
    'delete {address} -> {op:delete}',
    'get-many {addresses} -> {op:get-many,records:[{address,record:bytes|absent}]} in request order',
    'reopen {} -> {op:reopen} after closing every native handle and reopening the same location',
    'A native failure for one step is {op,error:{code,message}} and fails that step assertion.',
  ],
  model: {
    addresses: ['synthetic-a.0:1', 'synthetic-b.0:1'],
    records: ['empty', 'one zero byte', 'three bytes 01 02 03'],
    mutations: 'put(address,record) x6, delete(address) x2, reopen x1',
    observations:
      'get, has for both addresses and get-many of both after every mutation and initially',
    sequenceLengths: [1, 2, 3],
    sequences: 9 + 81 + 729,
    scenariosPerInvocation: 48,
  },
  properties: [
    'All 819 mutation sequences of length one to three over the finite model match the map oracle after every step.',
    'An empty record is present and distinct from a missing record through get, has and get-many.',
    'A record containing a zero byte is not truncated or treated as empty.',
    'Overwrite, delete and missing-delete effects survive durable reopen exactly.',
    'Addresses differing only by colon/dash/slash, case or Unicode normalization remain distinct keys.',
    'Large, all-byte-value and empty-string-address records round trip; 128 keys survive reopen.',
    'get-many preserves request order, duplicates and empty requests without inventing records.',
  ],
  gaps: [
    'DeleteAllSessions prefix semantics, PN-to-LID migration and Signal record contents are not exercised.',
    'Concurrent writers, crash during write, disk-full and storage corruption remain outside this profile.',
    'A store without durable reopen must report BindingUnavailable; an in-memory reinstantiation is not durability.',
    'WhatsApp Web IndexedDB storage is a different boundary owned by the workers-storage lane.',
  ],
} as const;

type Step =
  | { op: 'put'; address: string; record: Uint8Array }
  | { op: 'get' | 'has' | 'delete'; address: string }
  | { op: 'get-many'; addresses: string[] }
  | { op: 'reopen' };

export function signalSessionStoreSuite({ contractTest, bytes }: API) {
  const absent: Value = { $type: 'absent' };
  /** Independent oracle: a durable map; reopen is an identity transition. */
  function expected(steps: Step[]): Value {
    const map = new Map<string, Uint8Array>();
    const out: Value[] = [];
    for (const step of steps) {
      if (step.op === 'put') {
        map.set(step.address, step.record);
        out.push({ op: 'put' });
      } else if (step.op === 'delete') {
        map.delete(step.address);
        out.push({ op: 'delete' });
      } else if (step.op === 'get') {
        const record = map.get(step.address);
        out.push({ op: 'get', record: record ? bytes(record) : absent });
      } else if (step.op === 'has') out.push({ op: 'has', present: map.has(step.address) });
      else if (step.op === 'get-many')
        out.push({
          op: 'get-many',
          records: step.addresses.map((address) => {
            const record = map.get(address);
            return { address, record: record ? bytes(record) : absent };
          }),
        });
      else out.push({ op: 'reopen' });
    }
    return { steps: out };
  }
  const encode = (steps: Step[]): Value => ({
    steps: steps.map((step) =>
      step.op === 'put'
        ? { op: 'put', address: step.address, record: bytes(step.record) }
        : (step as unknown as Value),
    ),
  });
  const [a, b] = signalSessionStoreScope.model.addresses;
  const records = [new Uint8Array(0), Uint8Array.from([0]), Uint8Array.from([1, 2, 3])];
  const observe: Step[] = [
    { op: 'get', address: a },
    { op: 'get', address: b },
    { op: 'has', address: a },
    { op: 'has', address: b },
    { op: 'get-many', addresses: [a, b] },
  ];
  const mutations: Step[] = [
    ...[a, b].flatMap((address) => records.map((record): Step => ({ op: 'put', address, record }))),
    { op: 'delete', address: a },
    { op: 'delete', address: b },
    { op: 'reopen' },
  ];
  const sequences: Step[][] = [];
  for (let length = 1; length <= 3; length++) {
    const total = mutations.length ** length;
    for (let index = 0; index < total; index++) {
      const steps: Step[] = [...observe];
      let rest = index;
      for (let position = 0; position < length; position++) {
        steps.push(mutations[rest % mutations.length]!, ...observe);
        rest = Math.floor(rest / mutations.length);
      }
      sequences.push(steps);
    }
  }
  if (sequences.length !== signalSessionStoreScope.model.sequences)
    throw Error('Authored model cardinality changed');
  const tests = [];
  const size = signalSessionStoreScope.model.scenariosPerInvocation;
  for (let start = 0, batch = 0; start < sequences.length; start += size, batch++) {
    const scenarios = sequences.slice(start, start + size);
    tests.push(
      contractTest(
        `library.portability.signal-session-store/model-batch-${String(batch).padStart(2, '0')}@1`,
        async ({ subject, assert }) => {
          assert.equal(await subject.invoke(operation, { scenarios: scenarios.map(encode) }), {
            scenarios: scenarios.map(expected),
          });
        },
      ),
    );
  }
  const pattern = (length: number, salt: number) =>
    Uint8Array.from({ length }, (_, i) => (i * 131 + salt) & 255);
  const keys = (count: number) =>
    Array.from({ length: count }, (_, i) => `synthetic-${String(i).padStart(3, '0')}.0:1`);
  const targeted: { name: string; scenarios: Step[][] }[] = [
    {
      name: 'overwrite-delete-reopen',
      scenarios: [
        [
          { op: 'put', address: a, record: pattern(8, 1) },
          { op: 'put', address: a, record: pattern(9, 2) },
          { op: 'reopen' },
          { op: 'get', address: a },
          { op: 'delete', address: a },
          { op: 'delete', address: a },
          { op: 'reopen' },
          { op: 'has', address: a },
          { op: 'get', address: a },
          { op: 'reopen' },
          { op: 'reopen' },
          { op: 'get-many', addresses: [a] },
        ],
      ],
    },
    {
      name: 'address-separator-distinct',
      scenarios: [
        [
          ...['x:1', 'x-1', 'x/1', 'x__1', 'x.1', 'x 1'].map((address, i): Step => ({
            op: 'put',
            address,
            record: Uint8Array.from([i + 1]),
          })),
          { op: 'reopen' },
          { op: 'get-many', addresses: ['x:1', 'x-1', 'x/1', 'x__1', 'x.1', 'x 1', 'x'] },
        ],
      ],
    },
    {
      name: 'address-case-and-normalization-distinct',
      scenarios: [
        [
          ...['Aa.0:1', 'aa.0:1', 'AA.0:1', 'é.0:1', 'é.0:1', 'Å.0:1', 'Å.0:1'].map(
            (address, i): Step => ({ op: 'put', address, record: Uint8Array.from([i, i]) }),
          ),
          { op: 'reopen' },
          {
            op: 'get-many',
            addresses: ['Aa.0:1', 'aa.0:1', 'AA.0:1', 'é.0:1', 'é.0:1', 'Å.0:1', 'Å.0:1'],
          },
        ],
      ],
    },
    {
      name: 'address-unicode-and-empty',
      scenarios: [
        [
          { op: 'put', address: '', record: Uint8Array.from([7]) },
          { op: 'put', address: 'λ.0:1', record: Uint8Array.from([8]) },
          { op: 'put', address: '\u{1f600}.0:1', record: Uint8Array.from([9]) },
          { op: 'reopen' },
          { op: 'get', address: '' },
          { op: 'get', address: 'λ.0:1' },
          { op: 'get', address: '\u{1f600}.0:1' },
          { op: 'has', address: ' ' },
        ],
      ],
    },
    {
      name: 'large-and-all-byte-records',
      scenarios: [
        [
          { op: 'put', address: a, record: pattern(60000, 3) },
          { op: 'put', address: b, record: Uint8Array.from({ length: 256 }, (_, i) => i) },
          { op: 'reopen' },
          { op: 'get', address: a },
          { op: 'get', address: b },
        ],
      ],
    },
    {
      name: 'many-addresses-128-reopen',
      scenarios: [
        [
          ...keys(128).map((address, i): Step => ({
            op: 'put',
            address,
            record: pattern(i % 17, i),
          })),
          { op: 'reopen' },
          { op: 'get-many', addresses: keys(128) },
          ...keys(128)
            .filter((_, i) => i % 3 === 0)
            .map((address): Step => ({ op: 'delete', address })),
          { op: 'reopen' },
          { op: 'get-many', addresses: keys(128) },
        ],
      ],
    },
    {
      name: 'get-many-order-duplicates-empty',
      scenarios: [
        [
          { op: 'get-many', addresses: [] },
          { op: 'put', address: b, record: Uint8Array.from([2]) },
          { op: 'get-many', addresses: [b, a, b, a] },
          { op: 'put', address: a, record: new Uint8Array(0) },
          { op: 'get-many', addresses: [a, a, b] },
          { op: 'reopen' },
          { op: 'get-many', addresses: [] },
          { op: 'get-many', addresses: [b, a] },
        ],
      ],
    },
    {
      name: 'fresh-store-per-scenario',
      scenarios: [
        [
          { op: 'put', address: a, record: Uint8Array.from([1]) },
          { op: 'has', address: a },
        ],
        [
          { op: 'has', address: a },
          { op: 'get', address: a },
        ],
        [{ op: 'reopen' }, { op: 'get-many', addresses: [a, b] }],
      ],
    },
  ];
  for (const { name, scenarios } of targeted)
    tests.push(
      contractTest(
        `library.portability.signal-session-store/${name}@1`,
        async ({ subject, assert }) => {
          assert.equal(await subject.invoke(operation, { scenarios: scenarios.map(encode) }), {
            scenarios: scenarios.map(expected),
          });
        },
      ),
    );
  return { id: signalSessionStoreScope.id, version: signalSessionStoreScope.version, tests };
}
