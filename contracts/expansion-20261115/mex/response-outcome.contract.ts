// Composed MEX caller outcome for one synthetic transport outcome. Executable assertions only.
// New operation wa.mex.response-outcome@1; observation-only adapters never receive expected values.
//
// Input: { operationName: string, transport:
//   {kind:'send-failure', message} | {kind:'iq-error', attrs:{code?,text?,type?,backoff?}} |
//   {kind:'iq-result', body:{$type:'bytes'}} }
// Output: {outcome:'data', data} | {outcome:'error', class, status?, message?, backoffMs?, retryable?}
//   Omitted keys mean the caller's error carries no such own value (or carries undefined).
//   NaN status is {$type:'float64', value:'nan'}. Engine-specific messages are omitted by adapters.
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
const operation = 'wa.mex.response-outcome@1';
const NaNTag: Value = { $type: 'float64', value: 'nan' };
const op = 'SentinelSyntheticQuery';
const base64 = (bytes: number[]) => {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const [a, b, c] = [bytes[i]!, bytes[i + 1], bytes[i + 2]];
    const n = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    out += alphabet[(n >> 18) & 63]! + alphabet[(n >> 12) & 63]!;
    out += b === undefined ? '=' : alphabet[(n >> 6) & 63]!;
    out += c === undefined ? '=' : alphabet[n & 63]!;
  }
  return out;
};
const ascii = (text: string) =>
  Array.from(text, (c) => {
    if (c.charCodeAt(0) > 127) throw Error('ASCII body literal required');
    return c.charCodeAt(0);
  });
const result = (bytes: number[]): Value => ({
  kind: 'iq-result',
  body: { $type: 'bytes', base64: base64(bytes) },
});
const json = (text: string) => result(ascii(text));
type Outcome = Record<string, Value>;
const data = (d: Value): Outcome => ({ outcome: 'data', data: d });
const statusError = (status: Value, message: string): Outcome => ({
  outcome: 'error',
  class: 'ServerStatusCodeError',
  status,
  message,
});
const payload = (): Outcome => ({ outcome: 'error', class: 'MexPayloadParsingError' });
const typeError = (): Outcome => ({ outcome: 'error', class: 'TypeError' });
const fatal = (status: Value, message: string, backoffMs: Value, retryable?: Value): Outcome => ({
  outcome: 'error',
  class: 'MexServerStatusCodeError',
  status,
  message: `MexFatalExtensionError: ${op}: ${message}`,
  backoffMs,
  ...(retryable === undefined ? {} : { retryable }),
});
const errorsCases: [string, string, Value[] | null, Value | undefined][] = [];
const errorShapes: [string, Value[] | null][] = [
  ['absent', null],
  ['empty', []],
  ['plain', [{ message: 'plain', extensions: {} }]],
  ['coded', [{ message: 'coded', extensions: { error_code: 429 } }]],
  [
    'summary-null-code',
    [{ message: 'summary', extensions: { is_summary: true, error_code: null } }],
  ],
  [
    'summary-after-coded',
    [
      { message: 'first', extensions: { error_code: 401 } },
      { message: 'summary', extensions: { is_summary: true, error_code: 503 } },
    ],
  ],
  [
    'no-extensions-member-then-coded',
    [{ message: 'm' }, { message: 'c', extensions: { error_code: 7 } }],
  ],
];
const dataShapes: [string, Value | undefined][] = [
  ['data-absent', undefined],
  ['data-null', null],
  ['data-object', { viewer: { id: 'synthetic' } }],
];
for (const [e, errors] of errorShapes)
  for (const [d, value] of dataShapes) errorsCases.push([e, d, errors, value]);
function expectedPartial(errors: Value[] | null, value: Value | undefined): Outcome {
  if (errors && errors.length) {
    const ext = (x: Value) => (x as { extensions?: Record<string, Value> }).extensions;
    const summary = errors.find((x) => ext(x)?.is_summary === true);
    const coded = errors.find(
      (x) => ext(x)?.error_code !== undefined && ext(x)?.error_code !== null,
    );
    const chosen = (summary ?? coded) as Record<string, Value> | undefined;
    if (!chosen) return fatal(500, String((errors[0] as Record<string, Value>).message), null);
    const code = ext(chosen)!.error_code;
    // Number(null) is 0; the stated shapes only use null or integers here.
    return fatal(code === null ? 0 : (code as number), String(chosen.message), null);
  }
  if (value === undefined || value === null) return payload();
  return data(value);
}
const fatalFields: [string, Record<string, Value>, Value, Value | undefined][] = [
  ['backoff-absent-retryable-absent', {}, null, undefined],
  ['backoff-zero', { backoff_sec: 0 }, null, undefined],
  ['backoff-fraction', { backoff_sec: 1.5 }, 1500, undefined],
  ['backoff-negative', { backoff_sec: -1 }, null, undefined],
  ['backoff-string', { backoff_sec: '5' }, null, undefined],
  ['backoff-null', { backoff_sec: null }, null, undefined],
  ['retryable-true', { is_retryable: true }, null, true],
  ['retryable-false', { is_retryable: false }, null, false],
  ['retryable-string-not-coerced', { is_retryable: 'yes' }, null, 'yes'],
  ['retryable-null', { is_retryable: null }, null, null],
  ['both', { backoff_sec: 30, is_retryable: true }, 30000, true],
];
const codeFields: [string, Value, Value][] = [
  ['code-string-numeric', '429', 429],
  ['code-string-padded', ' 12 ', 12],
  ['code-string-word', 'x', NaNTag],
  ['code-true', true, 1],
  ['code-false', false, 0],
  ['code-empty-string', '', 0],
  ['code-zero', 0, 0],
  ['code-fraction', 2.5, 2.5],
];
const transportCases: [string, Value, Outcome][] = [
  [
    'send-failure',
    { kind: 'send-failure', message: 'socket closed' },
    statusError(500, 'MexIqError: socket closed'),
  ],
  ['send-failure-empty', { kind: 'send-failure', message: '' }, statusError(500, 'MexIqError: ')],
  [
    'iq-error-404',
    { kind: 'iq-error', attrs: { code: '404', text: 'item-not-found' } },
    statusError(404, 'MexIqError: item-not-found'),
  ],
  [
    'iq-error-no-text',
    { kind: 'iq-error', attrs: { code: '500' } },
    statusError(500, 'MexIqError: '),
  ],
  [
    'iq-error-no-code',
    { kind: 'iq-error', attrs: { text: 'x' } },
    statusError(NaNTag, 'MexIqError: x'),
  ],
  [
    'iq-error-prefix-code',
    { kind: 'iq-error', attrs: { code: '429s', text: 'slow', backoff: '30' } },
    statusError(429, 'MexIqError: slow'),
  ],
];
const bodyCases: [string, Value, Outcome][] = [
  ['json-data', json('{"data":{"a":1}}'), data({ a: 1 })],
  ['json-data-false', json('{"data":false}'), data(false)],
  ['json-root-array', json('[]'), payload()],
  ['json-root-number', json('5'), payload()],
  ['json-root-string', json('"data"'), payload()],
  ['json-root-null', json('null'), typeError()],
  ['json-invalid', json('{'), payload()],
  ['json-empty-body', json(''), payload()],
  ['json-trailing-garbage', json('{"data":1}x'), payload()],
  ['bom-prefixed-json', result([0xef, 0xbb, 0xbf, ...ascii('{"data":2}')]), data(2)],
  ['invalid-utf8-in-string', result([...ascii('{"data":"'), 0xff, ...ascii('"}')]), data('�')],
  ['errors-null-element', json('{"errors":[null],"data":1}'), typeError()],
  ['errors-string', json('{"errors":"x","data":1}'), typeError()],
  ['errors-empty-string', json('{"errors":"","data":1}'), typeError()],
  ['errors-null', json('{"errors":null,"data":1}'), data(1)],
  [
    'fatal-message-absent',
    json('{"errors":[{"extensions":{"error_code":418}}]}'),
    fatal(418, 'undefined', null),
  ],
];
export const mexResponseOutcomeScope = {
  id: 'wa.mex-x.response-outcome',
  version: 1,
  operations: [operation],
  properties: [
    'Send failures and IQ error envelopes surface as ServerStatusCodeError with "MexIqError: " plus the transport text; send failures use status 500 and IQ codes use radix-10 parseInt.',
    'Any nonempty errors array is fatal even when data is present: partial data is discarded and MexServerStatusCodeError carries Number(error_code), the operation name and the selected message.',
    'backoffMs is backoff_sec*1000 only for positive finite numbers; retryable is passed through without coercion; unselected fields are absent.',
    'Bodies decode as UTF-8 with BOM removal; invalid JSON, non-object roots and missing/null data reject as MexPayloadParsingError, a JSON null root escapes as TypeError.',
    'Malformed errors containers or null elements fail in extension-error bookkeeping before selection.',
  ],
  finiteDomains: {
    transportCases: transportCases.length,
    bodyCases: bodyCases.length,
    errorShapes: errorShapes.length,
    dataShapes: dataShapes.length,
    partialProduct: errorsCases.length,
    fatalFieldCases: fatalFields.length,
    codeCoercionCases: codeFields.length,
  },
  oracle:
    'Authored composition model of WAWebMexNativeClient.fetchQuery, WAWebMexRelayEnvironment.fetchFunc, WAParseIqResponse, WAWebMexLogging.setExtensionErrors and WAWebBackendErrors at 1054085650 (unchanged semantics at 1052834804), with literal ECMAScript Number/parseInt answers. Model literals are cross-checked at suite construction. It is source characterization, not a server oracle.',
  gaps: [
    'The admitted original WhatsApp context stops before WAComms; this composed outcome needs a separately admitted transport-continuation context and is binding-unavailable until then.',
    'Engine-specific SyntaxError/TypeError messages and MexPayloadParsingError detail text are not asserted.',
    'WAM event publication, logging side effects, retry scheduling and cache publication are not observed.',
    'Library observations come from each library boundary (for example a single request helper plus its socket post-processing) and may compose different internal steps.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexResponseOutcomeSuite({ contractTest }: API) {
  // Model cross-check against hand-stated literals before any target is invoked.
  const literal = (a: Outcome, b: Outcome) => JSON.stringify(a) === JSON.stringify(b);
  if (
    !literal(
      expectedPartial([{ message: 'p', extensions: {} }], { a: 1 }),
      fatal(500, 'p', null),
    ) ||
    !literal(expectedPartial(null, null), payload()) ||
    !literal(
      expectedPartial(
        [
          { message: 'a', extensions: { error_code: 1 } },
          { message: 's', extensions: { is_summary: true, error_code: 503 } },
        ],
        1,
      ),
      fatal(503, 's', null),
    )
  )
    throw Error('Response-outcome model disagrees with stated literals');
  const tests: ReturnType<API['contractTest']>[] = [];
  const check = (id: string, transport: Value, expected: Outcome) =>
    tests.push(
      contractTest(`wa.mex-x.response-outcome/${id}@1`, async ({ subject, assert }) => {
        const observed = await subject.invoke(operation, { operationName: op, transport });
        assert.equal(read(observed, 'outcome'), expected.outcome!);
        assert.equal(read(observed, 'class'), read(expected, 'class'));
        for (const key of ['status', 'message', 'backoffMs', 'retryable', 'data'])
          if (key in expected || expected.class === 'MexServerStatusCodeError')
            assert.equal(read(observed, key), read(expected, key));
      }),
    );
  for (const [name, transport, expected] of transportCases)
    check(`transport-${name}`, transport, expected);
  for (const [name, transport, expected] of bodyCases) check(`body-${name}`, transport, expected);
  for (const [e, d, errors, value] of errorsCases) {
    const doc: Record<string, Value> = {};
    if (errors) doc.errors = errors;
    if (value !== undefined) doc.data = value;
    check(`partial-${e}-${d}`, json(JSON.stringify(doc)), expectedPartial(errors, value));
  }
  for (const [name, extra, backoffMs, retryable] of fatalFields)
    check(
      `fatal-${name}`,
      json(
        JSON.stringify({
          errors: [{ message: 'f', extensions: { error_code: 429, ...extra } }],
          data: { a: 1 },
        }),
      ),
      fatal(429, 'f', backoffMs, retryable),
    );
  for (const [name, code, status] of codeFields)
    check(
      `fatal-${name}`,
      json(JSON.stringify({ errors: [{ message: 'k', extensions: { error_code: code } }] })),
      fatal(status, 'k', null),
    );
  return { id: mexResponseOutcomeScope.id, version: mexResponseOutcomeScope.version, tests };
}
