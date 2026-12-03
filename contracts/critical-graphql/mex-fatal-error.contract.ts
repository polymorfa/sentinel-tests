// Synthetic inputs and executable assertions only. No vendor source or persisted document IDs.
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
export const criticalGraphQLScope = {
  operations: ['wa.graphql.mex-fatal-error.select@1'],
  properties: [
    'First summary error takes precedence over a preceding coded error',
    'Without summaries, the first non-null error code is selected including code zero',
    'Without summaries or codes, only the first existing extensions object receives fallback code500',
    'Only Boolean true marks a summary; order and unrelated error properties remain intact',
    'Absent, null and empty errors produce no selected error; malformed error objects reject locally',
  ],
  gaps: [
    'Original reference is explicitly derived source-exact lexical execution, not whole-factory qualification',
    'Original caller/bootstrap/provider closure and gate domains remain P0 gaps',
    'No real library fatal-selection operation binding has been admitted; named library cells remain unavailable',
    'Persisted document validity, variable encoding, response transport/JSON decoding and pagination remain P0 gaps',
    'No live server, account, request acceptance, retry transport or security proof is established',
  ],
} as const;
export function criticalGraphQLSuite({ contractTest }: API) {
  const operation = 'wa.graphql.mex-fatal-error.select@1';
  const tests = [];
  for (const [name, input, errors] of [
    ['absent', {}, { $type: 'absent' }],
    ['null', { errors: null }, null],
    ['empty', { errors: [] }, []],
  ] as [string, Value, Value][])
    tests.push(
      contractTest(`wa.graphql.mex-fatal/no-errors-${name}@1`, async ({ subject, assert }) => {
        assert.equal(await subject.invoke(operation, input), { selectedIndex: null, errors });
      }),
    );
  // Exhaust all ordered triples from the stated finite shape model, not all GraphQL responses.
  for (let assignment = 0; assignment < 27; assignment++) {
    let value = assignment;
    const kinds: number[] = [],
      errors: Value[] = [];
    for (let index = 0; index < 3; index++) {
      const kind = value % 3;
      value = Math.floor(value / 3);
      kinds.push(kind);
      errors.push({
        message: `synthetic-${index}`,
        extensions:
          kind === 0
            ? {}
            : kind === 1
              ? { error_code: index === 0 ? 0 : 400 + index }
              : { is_summary: true, error_code: 900 + index },
      });
    }
    const summary = kinds.indexOf(2),
      coded = kinds.indexOf(1),
      selectedIndex = summary >= 0 ? summary : coded >= 0 ? coded : 0;
    const expectedErrors = JSON.parse(JSON.stringify(errors)) as {
      extensions: Record<string, Value>;
    }[];
    if (summary < 0 && coded < 0) expectedErrors[0]!.extensions.error_code = 500;
    tests.push(
      contractTest(
        `wa.graphql.mex-fatal/ordered-shape-${assignment}@1`,
        async ({ subject, assert }) => {
          assert.equal(await subject.invoke(operation, { errors }), {
            selectedIndex,
            errors: expectedErrors,
          });
        },
      ),
    );
  }
  const nonTrue: Value[] = [false, 0, 1, 'true', null, {}];
  for (const [index, is_summary] of nonTrue.entries()) {
    const errors: Value[] = [
      { message: 'uncoded', extensions: { is_summary } },
      { message: 'coded', extensions: { error_code: 401 } },
    ];
    tests.push(
      contractTest(
        `wa.graphql.mex-fatal/strict-summary-${index}@1`,
        async ({ subject, assert }) => {
          assert.equal(await subject.invoke(operation, { errors }), { selectedIndex: 1, errors });
        },
      ),
    );
  }
  for (const [name, errors] of [
    ['missing-extensions', [{}]],
    ['null-error', [null]],
    ['non-array', {}],
  ] as [string, Value][])
    tests.push(
      contractTest(`wa.graphql.mex-fatal/reject-${name}@1`, async ({ subject, assert }) => {
        let rejected = false;
        try {
          await subject.invoke(operation, { errors });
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
        assert.equal(rejected, true);
      }),
    );
  return { id: 'wa.graphql.mex-fatal', version: 1, tests };
}
