// Ordinary executable assertions. Adapters receive only operations and synthetic inputs.
export type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
export interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
export interface Test {
  id: string;
  run(context: Context): Promise<void>;
}
export interface API {
  contractTest(id: string, run: Test['run']): Test;
}
export interface Suite {
  id: string;
  version: number;
  tests: Test[];
}
export const absent: Value = { $type: 'absent' };
export const nan: Value = { $type: 'float64', value: 'nan' };
export const negativeZero: Value = { $type: 'float64', value: '-0' };
export const rawValues: Value[] = [
  absent,
  null,
  false,
  true,
  0,
  -7,
  1.5,
  '',
  '0',
  'false',
  '雪\u0000λ',
  [],
  {},
  [0, false, null],
  nan,
  negativeZero,
];
export const operations = {
  parser: 'wa.config.parse@1',
  provider: 'wa.config.provider-history@1',
  worker: 'wa.config.worker-history@1',
  storage: 'wa.config.storage-history@1',
  url: 'wa.config.url-lookup@1',
  library: 'library.config.props-dictionary@1',
  libraryLifetime: 'library.config.props-cache-lifetime@1',
} as const;
function add(
  api: API,
  tests: Test[],
  id: string,
  operation: string,
  input: Value,
  expected: Value,
) {
  tests.push(
    api.contractTest(id + '@1', async ({ subject, assert }) => {
      assert.equal(await subject.invoke(operation, input), expected);
    }),
  );
}
export function parserSuite(api: API): Suite {
  const tests: Test[] = [];
  // Literal spelling oracle: no case folding, trimming or truthiness conversion.
  const spellings = [
    '1',
    'True',
    'true',
    '0',
    'False',
    'false',
    'TRUE',
    ' true',
    'true ',
    '',
    '01',
    '1x',
    '雪',
  ];
  for (const [index, value] of [...spellings, 1, true, false, 0, [], {}].entries())
    add(
      api,
      tests,
      `config.parser/bool-${index}`,
      operations.parser,
      { value, type: 'bool', fallback: 91 },
      ['1', 'True', 'true'].includes(value as string),
    );
  for (const value of [null, absent])
    for (const type of ['bool', 'int', 'float', 'str', null, absent])
      for (const [index, fallback] of [false, 0, '', null, absent].entries())
        add(
          api,
          tests,
          `config.parser/nullish-${value === null ? 'null' : 'absent'}-${String(type)}-${index}`,
          operations.parser,
          { value, type, fallback },
          fallback,
        );
  for (const type of [null, absent])
    for (const [index, value] of [false, 0, '', 'True', []].entries())
      add(
        api,
        tests,
        `config.parser/null-type-${type === null ? 'null' : 'absent'}-${index}`,
        operations.parser,
        { value, type, fallback: 73 },
        73,
      );
  for (const type of ['str', 'BOOL', 'integer', '', 'unknown'])
    for (const [index, value] of [false, 0, '', '0012', [1, null], { nested: true }].entries())
      add(
        api,
        tests,
        `config.parser/passthrough-${type}-${index}`,
        operations.parser,
        { value, type, fallback: false },
        value,
      );
  const numeric: [string, Value, Value][] = [
    ['-0', negativeZero, negativeZero],
    ['-0.75', negativeZero, -0.75],
    ['+12e2', 12, 1200],
    ['0x10', 0, 0],
    ['.5', nan, 0.5],
    ['1e+', 1, 1],
    ['  -23.75tail', -23, -23.75],
    ['Infinity', nan, { $type: 'float64', value: 'infinity' }],
    ['', nan, nan],
    ['雪12', nan, nan],
    ['1_000', 1, 1],
  ];
  for (const [index, [value, integer, float]] of numeric.entries())
    for (const type of ['int', 'float'])
      add(
        api,
        tests,
        `config.parser/numeric-${index}-${type}`,
        operations.parser,
        { value, type, fallback: 999 },
        type === 'int' ? integer : float,
      );
  // Full finite 9 × 3 × 2 product, not random samples of arbitrary strings.
  for (let n = -4; n <= 4; n++)
    for (const [index, prefix] of ['', ' ', '\t\n'].entries())
      for (const type of ['int', 'float'])
        add(
          api,
          tests,
          `config.parser/decimal-${n}-${index}-${type}`,
          operations.parser,
          { value: `${prefix}${n}.5suffix`, type, fallback: 999 },
          type === 'int' ? (n === 0 ? 0 : n) : n < 0 ? n - 0.5 : n + 0.5,
        );
  return { id: 'wa.config.parser-expansion-v1', version: 1, tests };
}
export function providerSuite(api: API): Suite {
  const tests: Test[] = [];
  for (const provider of ['gkx', 'qex', 'knobs'])
    for (const [index, first] of rawValues.entries())
      for (const preRead of [false, true])
        add(
          api,
          tests,
          `config.provider/${provider}-${index}-${preRead}`,
          operations.provider,
          { provider, first, second: rawValues[(index + 3) % rawValues.length]!, preRead },
          {
            before: preRead
              ? { error: provider === 'gkx' ? '11797' : provider === 'qex' ? '11799' : '47458' }
              : absent,
            first,
            duplicate: first,
            other: rawValues[(index + 3) % rawValues.length]!,
            metrics: { entry: 3, dup_entry: 1 },
          },
        );
  return { id: 'wa.config.provider-expansion-v1', version: 1, tests };
}
export function urlSuite(api: API): Suite {
  const tests: Test[] = [];
  for (const name of ['web_image_max_edge', 'web_design_refresh']) {
    const code = name === 'web_image_max_edge' ? '3042' : '6665';
    const rows: [string, string, Value][] = [
      ['missing', '', null],
      ['code', `abprop_${code}=7`, '7'],
      ['name', `${name}=8`, '8'],
      ['precedence', `${name}=0&abprop_${code}=9`, '0'],
      ['empty-shadows', `${name}=&abprop_${code}=9`, ''],
      ['name-first', `${name}=first&${name}=last`, 'first'],
      ['code-first', `abprop_${code}=first&abprop_${code}=last`, 'first'],
      ['escaped', `${name}=%E9%9B%AA%00%2B+`, '雪\u0000+ '],
      ['wrong-case', `${name.toUpperCase()}=1`, null],
    ];
    for (const [label, query, expected] of rows)
      add(api, tests, `config.url/${name}-${label}`, operations.url, { name, query }, expected);
  }
  return { id: 'wa.config.url-expansion-v1', version: 1, tests };
}
export function workerSuite(api: API): Suite {
  const tests: Test[] = [];
  // No transport fake: adapter requires an already authentically initialized worker.
  for (const awaiting of [false, true])
    for (const [index, initial] of [null, false, 0, 17, ''].entries())
      for (const [next, replacement] of [null, false, 0, 23, 'rollback'].entries())
        add(
          api,
          tests,
          `config.worker/${awaiting}-${index}-${next}`,
          operations.worker,
          { initial, replacement, awaiting },
          {
            first: initial ?? 1600,
            repeated: initial ?? 1600,
            afterEmpty: initial ?? 1600,
            updated: replacement ?? 1600,
            replayed: initial ?? 1600,
          },
        );
  return { id: 'wa.config.worker-lifetime-expansion-v1', version: 1, tests };
}
export function storageSuite(api: API): Suite {
  const tests: Test[] = [];
  const refreshes: Value[] = [
    absent,
    null,
    -1,
    0,
    599,
    600,
    601,
    604799,
    604800,
    604801,
    1.5,
    86400,
  ];
  for (const [index, refresh] of refreshes.entries())
    for (const abKey of [null, '', 'next'])
      for (const hash of [null, '', 'h2']) {
        // Independent clamp oracle over the explicitly listed numeric domain.
        const clamped =
          refresh === absent || refresh === null
            ? '1234'
            : String(Math.max(600, Math.min(604800, refresh as number)));
        add(
          api,
          tests,
          `config.storage/clamp-${index}-${String(abKey)}-${String(hash)}`,
          operations.storage,
          {
            initial: { abKey: 'old', hash: 'h1', refresh: '1234', lastSyncTime: 4 },
            update: { abKey, hash, refresh, currentTime: 10 },
          },
          { abKey: abKey ?? 'old', hash: hash ?? 'h1', refresh: clamped, lastSyncTime: 10 },
        );
      }
  return { id: 'wa.config.storage-lifetime-expansion-v1', version: 1, tests };
}
export function librarySuite(api: API): Suite {
  const tests: Test[] = [];
  // Baileys native reducer used by fetchProps. This is library characterization,
  // separate from WA bool parsing (Baileys accepts different spellings downstream).
  for (const [index, value] of [null, '', '0', '1', 'True', 'false', '雪'].entries())
    for (const useName of [false, true])
      for (const duplicate of [false, true]) {
        const attrs: { [key: string]: Value } = { config_code: '3042', config_value: 'fallback' };
        if (value !== null) attrs.value = value;
        if (useName) attrs.name = 'web_image_max_edge';
        const nodes: Value[] = [
          { tag: 'ignored', attrs: { name: 'unrelated', value: 'no' } },
          { tag: 'prop', attrs },
        ];
        if (duplicate) nodes.push({ tag: 'prop', attrs: { ...attrs, value: 'last' } });
        add(
          api,
          tests,
          `config.library/reducer-${index}-${useName}-${duplicate}`,
          operations.library,
          { nodes },
          { [useName ? 'web_image_max_edge' : '3042']: duplicate ? 'last' : value || 'fallback' },
        );
      }
  // Native getBinaryNodeChildren caches its index by node identity. Append/replay
  // does not rebuild that index; existing child attribute mutations stay visible.
  for (const [index, initial] of ['0', '1', 'True', 'false', '', '雪'].entries())
    add(
      api,
      tests,
      `config.library/cache-lifetime-${index}`,
      'library.config.props-cache-lifetime@1',
      { initial, appended: 'later', mutated: 'changed' },
      {
        first: { k: initial || 'fallback' },
        afterAppend: { k: initial || 'fallback' },
        afterMutation: { k: 'changed' },
        freshNode: { k: 'later' },
      },
    );
  return { id: 'library.config.props-dictionary-expansion-v1', version: 1, tests };
}
export function gateSuites(api: API): Suite[] {
  return [
    parserSuite(api),
    providerSuite(api),
    urlSuite(api),
    workerSuite(api),
    storageSuite(api),
    librarySuite(api),
  ];
}
export const coverageLimits = {
  serverAssignmentsObserved: false,
  originalGateDomainsClosed: false,
  fullQualification: 0,
  temporalModel:
    'fixed before-read, duplicate, empty-update, replace and replay checkpoints; arbitrary schedules excluded',
  exclusions: [
    'full browser bootstrap',
    'main/worker propagation',
    'account switch and persistence restart',
    'server/cohort assignments',
    'exposure delivery',
    'arbitrary numeric/string/temporal domains',
    'formal/security proof',
  ],
};
