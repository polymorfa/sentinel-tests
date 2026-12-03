// MEX fatal-extension selection breadth. Synthetic inputs and executable assertions only.
// Reuses the admitted operation wa.graphql.mex-fatal-error.select@1; expected values stay here.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
}
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
}
const operation = 'wa.graphql.mex-fatal-error.select@1';
export const mexFatalSelectScope = {
  id: 'wa.mex-x.fatal-select',
  version: 1,
  operations: [operation],
  properties: [
    'A summary marker without any error code still outranks every coded error, at any position.',
    'error_code:null is uncoded; only null/undefined codes are skipped (false, 0, empty string and objects are coded).',
    'With neither summary nor non-null code, only errors[0].extensions.error_code becomes 500; sibling fields and other errors stay unchanged.',
    'Selection short-circuits: malformed elements after the winning element are never inspected; malformed elements before it reject.',
    'Non-object extensions on errors[0] are not coerced and produce no fallback write in the observed sloppy-mode selector.',
    'Non-array errors containers follow length/find semantics: empty-length values select nothing, other non-arrays reject.',
  ],
  finiteDomains: {
    orderedKinds: ['plain', 'null-code', 'coded', 'summary-uncoded'],
    orderedLengths: [1, 2, 3],
    orderedAssignments: 84,
    codeValueCases: 7,
    shortCircuitCases: 9,
    extensionTypeCases: 5,
    containerCases: 8,
    fallbackPreservationCases: 3,
    maxErrors: 8,
  },
  oracle:
    'Independent decision procedure written from the stated selection rule (summary === true first, then first non-nullish error_code, else index 0 receives 500). Source characterization of WAWebMexRelayEnvironment parseFatalExtensionError at 1052834804 and 1054085650; not a server or GraphQL-specification oracle.',
  gaps: [
    'Input domain is a finite shape model, not all JSON values or error arrays.',
    'Array-valued extensions are excluded because returnByValue observation cannot show a non-index property write.',
    'Selection does not establish server error semantics, retry policy or transport behavior.',
    'Strictness-dependent fallback writes characterize the observed compiled module, not every possible build.',
  ],
} as const;
type Kind = 0 | 1 | 2 | 3;
const element = (kind: Kind, index: number): Value => {
  const message = `synthetic-${kind}-${index}`;
  if (kind === 0) return { message, extensions: {} };
  if (kind === 1) return { message, extensions: { error_code: null } };
  if (kind === 2) return { message, extensions: { error_code: index === 0 ? 0 : 400 + index } };
  return { message, extensions: { is_summary: true } };
};
const clone = (value: Value): Value => JSON.parse(JSON.stringify(value)) as Value;
/** Independent oracle: returns the expected selected index and post-selection array. */
function expectedSelection(errors: Value[]): { selectedIndex: number | null; errors: Value[] } {
  const after = clone(errors) as Value[];
  const ext = (e: Value) => (e as { extensions: Record<string, Value> }).extensions;
  const summary = after.findIndex((e) => ext(e).is_summary === true);
  if (summary >= 0) return { selectedIndex: summary, errors: after };
  const coded = after.findIndex(
    (e) => ext(e).error_code !== null && ext(e).error_code !== undefined,
  );
  if (coded >= 0) return { selectedIndex: coded, errors: after };
  ext(after[0]!).error_code = 500;
  return { selectedIndex: 0, errors: after };
}
async function rejectedBy(subject: Context['subject'], input: Value): Promise<boolean> {
  try {
    await subject.invoke(operation, input);
    return false;
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'status' in error &&
      (error as { status: unknown }).status === 'operation-error'
    )
      return true;
    throw error;
  }
}
export function mexFatalSelectSuite({ contractTest }: API) {
  const tests = [];
  // Exhaustive ordered assignments over four kinds for lengths 1..3 (4 + 16 + 64 = 84).
  for (let length = 1; length <= 3; length++)
    for (let assignment = 0; assignment < 4 ** length; assignment++) {
      const kinds: Kind[] = [];
      let rest = assignment;
      for (let i = 0; i < length; i++) {
        kinds.push((rest % 4) as Kind);
        rest = Math.floor(rest / 4);
      }
      const errors = kinds.map((k, i) => element(k, i));
      const expected = expectedSelection(errors);
      tests.push(
        contractTest(
          `wa.mex-x.fatal-select/ordered-${kinds.join('')}@1`,
          async ({ subject, assert }) => {
            assert.equal(await subject.invoke(operation, { errors: clone(errors) }), expected);
          },
        ),
      );
    }
  // Code presence is non-nullish, not truthiness.
  for (const [name, code] of [
    ['false', false],
    ['zero', 0],
    ['empty-string', ''],
    ['string-zero', '0'],
    ['object', {}],
    ['negative', -1],
    ['array', []],
  ] as [string, Value][]) {
    const errors: Value[] = [
      { message: 'plain', extensions: { severity: 'CRITICAL' } },
      { message: 'null-code', extensions: { error_code: null } },
      { message: 'coded', extensions: { error_code: code } },
    ];
    tests.push(
      contractTest(`wa.mex-x.fatal-select/code-value-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, { errors: clone(errors) }), {
          selectedIndex: 2,
          errors,
        });
      }),
    );
  }
  // Short-circuit order: elements after the selected one are not inspected.
  const summary: Value = { message: 's', extensions: { is_summary: true } };
  const coded: Value = { message: 'c', extensions: { error_code: 409 } };
  const missing: Value = { message: 'no-extensions' };
  for (const [name, errors, outcome] of [
    ['summary-then-null', [summary, null], 0],
    ['summary-then-number', [summary, 7], 0],
    ['null-then-summary', [null, summary], 'reject'],
    ['coded-then-null', [coded, null], 'reject'],
    ['missing-extensions-then-summary', [missing, summary], 1],
    ['missing-extensions-then-coded', [missing, coded], 1],
    ['missing-extensions-only', [missing], 'reject'],
    ['null-extensions-only', [{ message: 'n', extensions: null }], 'reject'],
    ['eighth-summary', [coded, coded, coded, coded, coded, coded, coded, summary], 7],
  ] as [string, Value[], number | 'reject'][])
    tests.push(
      contractTest(`wa.mex-x.fatal-select/short-circuit-${name}@1`, async ({ subject, assert }) => {
        if (outcome === 'reject')
          assert.equal(await rejectedBy(subject, { errors: clone(errors) }), true);
        else
          assert.equal(await subject.invoke(operation, { errors: clone(errors) }), {
            selectedIndex: outcome,
            errors,
          });
      }),
    );
  // Primitive extensions on the fallback element: no coercion and no fallback write.
  for (const [name, extensions] of [
    ['string', 'x'],
    ['empty-string', ''],
    ['number', 7],
    ['true', true],
    ['false', false],
  ] as [string, Value][]) {
    const errors: Value[] = [{ message: 'primitive', extensions }];
    tests.push(
      contractTest(
        `wa.mex-x.fatal-select/primitive-extensions-${name}@1`,
        async ({ subject, assert }) => {
          assert.equal(await subject.invoke(operation, { errors: clone(errors) }), {
            selectedIndex: 0,
            errors,
          });
        },
      ),
    );
  }
  // Container types: length/find semantics.
  for (const [name, errors, outcome] of [
    ['empty-string', '', null],
    ['zero-length-object', { length: 0 }, null],
    ['string', 'abc', 'reject'],
    ['number-zero', 0, 'reject'],
    ['true', true, 'reject'],
    ['false', false, 'reject'],
    ['object-with-errors', { 0: coded, length: 1 }, 'reject'],
    ['nested-array', [[coded]], 'reject'],
  ] as [string, Value, null | 'reject'][])
    tests.push(
      contractTest(`wa.mex-x.fatal-select/container-${name}@1`, async ({ subject, assert }) => {
        if (outcome === 'reject') assert.equal(await rejectedBy(subject, { errors }), true);
        else
          assert.equal(await subject.invoke(operation, { errors }), {
            selectedIndex: null,
            errors,
          });
      }),
    );
  // Fallback write overwrites only errors[0].extensions.error_code and keeps sibling fields.
  for (const [name, errors, after] of [
    [
      'null-code-overwritten',
      [
        { message: 'a', extensions: { error_code: null, severity: 'CRITICAL', is_summary: false } },
        { message: 'b', extensions: { error_code: null } },
      ],
      [
        { message: 'a', extensions: { error_code: 500, severity: 'CRITICAL', is_summary: false } },
        { message: 'b', extensions: { error_code: null } },
      ],
    ],
    [
      'path-and-locations-kept',
      [{ message: 'p', path: ['a', 0, 'b'], locations: [{ line: 1 }], extensions: {} }],
      [
        {
          message: 'p',
          path: ['a', 0, 'b'],
          locations: [{ line: 1 }],
          extensions: { error_code: 500 },
        },
      ],
    ],
    [
      'truthy-non-true-summary-is-plain',
      [
        { message: 't', extensions: { is_summary: 'true' } },
        { message: 'u', extensions: { is_summary: 1 } },
      ],
      [
        { message: 't', extensions: { is_summary: 'true', error_code: 500 } },
        { message: 'u', extensions: { is_summary: 1 } },
      ],
    ],
  ] as [string, Value[], Value[]][])
    tests.push(
      contractTest(`wa.mex-x.fatal-select/fallback-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, { errors: clone(errors) }), {
          selectedIndex: 0,
          errors: after,
        });
      }),
    );
  return { id: mexFatalSelectScope.id, version: mexFatalSelectScope.version, tests };
}
