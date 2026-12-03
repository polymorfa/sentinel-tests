// MEX service retry/backoff state machine. Synthetic attempt outcomes and executable assertions.
// New operation wa.mex.retry-backoff@1; observation-only adapters never receive expected values.
//
// Input: { outcomes: Attempt[], retryableErrorCodes?: number[] } where each attempt is
//   {kind:'ok', value} | {kind:'status', status, class:'ServerStatusCodeError'|'MexServerStatusCodeError'}
//   | {kind:'other-error'}. Attempt i uses outcomes[i]; running past the list is an adapter fault.
// Output: { attempts, final:{kind:'ok', value} | {kind:'error', class, status?}, delaysMs:number[] }
//   delaysMs are measured wall-clock gaps between attempt starts.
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
const operation = 'wa.mex.retry-backoff@1';
type Attempt = Record<string, Value>;
const ok = (value: Value): Attempt => ({ kind: 'ok', value });
const status = (code: number, cls = 'ServerStatusCodeError'): Attempt => ({
  kind: 'status',
  status: code,
  class: cls,
});
const other: Attempt = { kind: 'other-error' };
// Independent state-machine model: attempt n (0-based) retries only when the error is a
// ServerStatusCodeError (or subclass) with a code in the retryable set and n < 3. Scheduled
// delays are 1000 * 2^n ms with zero jitter; a task's own duration is subtracted.
const DEFAULT_CODES = [429, 500];
function model(outcomes: Attempt[], codes = DEFAULT_CODES): { attempts: number; final: Value } {
  for (let n = 0; n < outcomes.length; n++) {
    const o = outcomes[n]!;
    if (o.kind === 'ok') return { attempts: n + 1, final: { kind: 'ok', value: o.value! } };
    if (o.kind === 'status' && codes.includes(o.status as number) && n < 3) continue;
    return {
      attempts: n + 1,
      final:
        o.kind === 'status'
          ? { kind: 'error', class: o.class!, status: o.status! }
          : { kind: 'error', class: 'TypeError' },
    };
  }
  throw Error('Outcome list too short for the model');
}
const scheduled = (attempts: number) =>
  Array.from({ length: attempts - 1 }, (_, n) => 1000 * 2 ** n);
const cases: [string, Attempt[], number[] | undefined][] = [
  ['first-success', [ok('a')], undefined],
  ['first-success-null-value', [ok(null)], undefined],
  ['429-then-success', [status(429), ok(1)], undefined],
  ['500-then-success', [status(500), ok(2)], undefined],
  ['mex-subclass-429-then-success', [status(429, 'MexServerStatusCodeError'), ok(3)], undefined],
  ['three-retries-then-success', [status(429), status(500), status(429), ok(4)], undefined],
  ['four-retryable-exhausted', [status(500), status(500), status(500), status(429)], undefined],
  ['non-retryable-404', [status(404)], undefined],
  ['non-retryable-503', [status(503)], undefined],
  ['retryable-then-non-retryable', [status(429), status(401)], undefined],
  ['other-error-not-retried', [other], undefined],
  ['retryable-then-other-error', [status(500), other], undefined],
  ['custom-codes-404', [status(404), ok(5)], [404]],
  ['custom-codes-excludes-default', [status(429)], [404]],
  ['custom-codes-empty', [status(500)], []],
  ['mex-subclass-non-retryable', [status(400, 'MexServerStatusCodeError')], undefined],
];
export const mexRetryBackoffScope = {
  id: 'wa.mex-x.retry-backoff',
  version: 1,
  operations: [operation],
  properties: [
    'ServerStatusCodeError and its MexServerStatusCodeError subclass retry only for codes in the retryable set (default 429 and 500).',
    'At most three retries occur (four attempts); the last retryable error is rethrown unchanged.',
    'Any other error class is rethrown on its first occurrence without retry.',
    'Retry gaps follow 1000, 2000 and 4000 ms with zero jitter, measured as lower bounds.',
  ],
  finiteDomains: {
    cases: cases.length,
    maxAttempts: 4,
    codeSets: ['default', '[404]', '[]'],
    statusClasses: ['ServerStatusCodeError', 'MexServerStatusCodeError'],
  },
  oracle:
    'Independent finite state-machine model of WAWebNewsletterRpcUtils.runWithBackoff over WAExponentialBackoff/WABackoff/WAExponentialBackoffIterator (minTimeout 1000, factor 2, retries 3, jitter 0) at 1054085650. Timing assertions are lower bounds on real timers, not precise schedules.',
  gaps: [
    'Signal/abort propagation is not modeled: runWithBackoff creates an internal AbortController that callers cannot reach.',
    'Upper timing bounds, timer clamping and background throttling are not asserted.',
    'Only the newsletter RPC wrapper is modeled; other MEX callers do not retry at this layer.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexRetryBackoffSuite({ contractTest }: API) {
  const tests = cases.map(([name, outcomes, codes]) => {
    const expected = model(outcomes, codes);
    return contractTest(`wa.mex-x.retry-backoff/${name}@1`, async ({ subject, assert }) => {
      const input: Record<string, Value> = { outcomes };
      if (codes) input.retryableErrorCodes = codes;
      const observed = await subject.invoke(operation, input);
      assert.equal(read(observed, 'attempts'), expected.attempts);
      assert.equal(read(observed, 'final'), expected.final);
      const delays = read(observed, 'delaysMs');
      const lower = scheduled(expected.attempts);
      assert.equal(Array.isArray(delays) ? delays.length : -1, lower.length);
      assert.equal(
        Array.isArray(delays) &&
          delays.every((d, i) => typeof d === 'number' && d >= lower[i]! - 5),
        true,
      );
    });
  });
  return { id: mexRetryBackoffScope.id, version: mexRetryBackoffScope.version, tests };
}
