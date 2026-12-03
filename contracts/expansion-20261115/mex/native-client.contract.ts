// MEX native-client policy helpers and IQ id lifetime. Synthetic inputs, executable assertions.
// New operations; observation-only adapters never receive expected values.
//   wa.mex.backoff-ms@1   {backoffSec?: Typed}  -> {backoffMs: number | null} (-0/non-finite as float64 tags)
//   wa.mex.request-kind@1 {document: Value}     -> {status:'request', name} | {status:'rejected', message}
//   wa.iq.id-sequence@1   {count: 1..16}        -> {ids: string[]} generated in one fresh client lifetime
// Typed: portable JSON plus {$type:'absent'} (undefined) and {$type:'float64', value} specials.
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
const f64 = (value: string): Value => ({ $type: 'float64', value });
// Positive finite seconds -> seconds * 1000 (IEEE-754 products stated literally); everything else null.
const backoff: [string, Value | undefined, number | null][] = [
  ['omitted', undefined, null],
  ['undefined', { $type: 'absent' }, null],
  ['null', null, null],
  ['zero', 0, null],
  ['negative-zero', f64('-0'), null],
  ['one', 1, 1000],
  ['half', 0.5, 500],
  ['sub-millisecond', 0.0005, 0.5],
  ['one-millisecond', 0.001, 1],
  ['one-and-half', 1.5, 1500],
  ['two-pow-43', 8796093022208, 8796093022208000],
  ['tenth-microsecond', 1e-7, 0.00009999999999999999],
  ['thirty', 30, 30000],
  ['hour', 3600, 3600000],
  ['fractional-day', 86400.5, 86400500],
  ['min-subnormal', 5e-324, 4.94e-321],
  ['negative', -1, null],
  ['negative-fraction', -0.5, null],
  ['nan', f64('nan'), null],
  ['infinity', f64('infinity'), null],
  ['negative-infinity', f64('-infinity'), null],
  ['numeric-string', '5', null],
  ['empty-string', '', null],
  ['string-zero', '0', null],
  ['true', true, null],
  ['false', false, null],
  ['empty-array', [], null],
  ['singleton-array', [5], null],
  ['object', {}, null],
];
type KindCase = [string, Value];
const kinds: KindCase[] = [
  ['request', 'Request'],
  ['fragment', 'Fragment'],
  ['lowercase', 'request'],
  ['null', null],
  ['omitted', { $type: 'absent' }],
];
const defaults: KindCase[] = [
  ['omitted', { $type: 'absent' }],
  ['null', null],
  ['request', { kind: 'Request', params: { id: '2', name: 'Inner' } }],
  ['fragment', { kind: 'Fragment', params: { id: '3', name: 'InnerFragment' } }],
  ['no-kind', { params: { id: '4', name: 'NoKind' } }],
  ['string', 'Request'],
];
const isAbsent = (v: Value) =>
  !!v && typeof v === 'object' && !Array.isArray(v) && v.$type === 'absent';
/** Literal JSON.stringify answers for the kinds that can appear in the rejection message. */
const kindText = (v: Value | undefined): string =>
  v === undefined
    ? ''
    : v === null
      ? 'null'
      : v === 'Request'
        ? '"Request"'
        : v === 'Fragment'
          ? '"Fragment"'
          : v === 'request'
            ? '"request"'
            : (() => {
                throw Error('Unstated kind literal');
              })();
/** Independent decision table for the Request selection rule. */
function expectedKind(kind: Value, def: Value): Value {
  const outerKind = isAbsent(kind) ? undefined : kind;
  const d = isAbsent(def) ? undefined : def;
  const defaultKind =
    d !== undefined && d !== null && typeof d === 'object' && !Array.isArray(d)
      ? (d.kind as Value | undefined)
      : d !== undefined && d !== null
        ? undefined // primitive default: property read yields undefined
        : undefined;
  if (outerKind === 'Request' && (d === undefined || d === null))
    return { status: 'request', name: 'Outer' };
  if (d !== undefined && d !== null && defaultKind === 'Request')
    return { status: 'request', name: 'Inner' };
  const reported = d !== undefined && d !== null ? defaultKind : outerKind;
  return { status: 'rejected', message: `operation kind ${kindText(reported)} is not 'Request'` };
}
export const mexNativeClientScope = {
  id: 'wa.mex-x.native-client',
  version: 1,
  operations: ['wa.mex.backoff-ms@1', 'wa.mex.request-kind@1', 'wa.iq.id-sequence@1'],
  properties: [
    'Fatal-error backoff_sec maps to milliseconds only for positive finite numbers; zero, negatives, non-finite values and every non-number map to null without coercion.',
    'A document is a Request only when its own kind is Request with no default, or its non-null default has kind Request; the default wins when both exist.',
    'Rejections name the default kind when a non-null default exists, else the outer kind, using JSON.stringify text and an empty string for undefined.',
    'IQ ids in one client lifetime share a fixed "<uint16>.<uint16>-" prefix and a decimal counter starting at 1 and incrementing by one.',
  ],
  finiteDomains: {
    backoffValues: backoff.length,
    documentKinds: kinds.length,
    documentDefaults: defaults.length,
    documentAssignments: kinds.length * defaults.length,
    idCounts: [1, 2, 3, 8, 16],
  },
  oracle:
    'Backoff: ECMAScript Number.isFinite/greater-than semantics with literal IEEE-754 products. Request kind: authored decision table with literal JSON.stringify texts. Id sequence: stated prefix/counter grammar. All three are source characterization of WAWebMexNativeClient and WAWap.generateId at 1052834804 and 1054085650 (both native-client variants); none is a server oracle.',
  gaps: [
    'The id prefix values are random per lifetime; only their grammar and constancy are asserted.',
    'Id lifetime across browser reload, worker realms and reconnect is not modeled by a fresh-lifetime operation.',
    'Backoff policy consumers (retry schedulers) are not exercised.',
    'Documents are synthetic objects; persisted Relay documents are covered by other operations.',
  ],
} as const;
const read = (value: Value, key: string): Value =>
  value && typeof value === 'object' && !Array.isArray(value) && Object.hasOwn(value, key)
    ? value[key]!
    : { $type: 'absent' };
export function mexNativeClientSuite({ contractTest }: API) {
  const tests = [];
  for (const [name, value, ms] of backoff)
    tests.push(
      contractTest(`wa.mex-x.native-client/backoff-${name}@1`, async ({ subject, assert }) => {
        const input: Record<string, Value> = {};
        if (value !== undefined) input.backoffSec = value;
        assert.equal(await subject.invoke('wa.mex.backoff-ms@1', input), { backoffMs: ms });
      }),
    );
  for (const [kindName, kind] of kinds)
    for (const [defaultName, def] of defaults) {
      const document: Record<string, Value> = { params: { id: '1', name: 'Outer' } };
      if (!isAbsent(kind)) document.kind = kind;
      if (!isAbsent(def)) document.default = def;
      tests.push(
        contractTest(
          `wa.mex-x.native-client/request-kind-${kindName}-default-${defaultName}@1`,
          async ({ subject, assert }) => {
            assert.equal(
              await subject.invoke('wa.mex.request-kind@1', { document }),
              expectedKind(kind, def),
            );
          },
        ),
      );
    }
  for (const count of [1, 2, 3, 8, 16])
    tests.push(
      contractTest(`wa.mex-x.native-client/id-sequence-${count}@1`, async ({ subject, assert }) => {
        const ids = read(await subject.invoke('wa.iq.id-sequence@1', { count }), 'ids');
        assert.equal(Array.isArray(ids) ? ids.length : -1, count);
        const parsed = (Array.isArray(ids) ? ids : []).map((id) =>
          typeof id === 'string' ? /^(\d{1,5})\.(\d{1,5})-([1-9]\d*)$/.exec(id) : null,
        );
        assert.equal(
          parsed.every((m) => m !== null && Number(m[1]) <= 65535 && Number(m[2]) <= 65535),
          true,
        );
        assert.equal(new Set(parsed.map((m) => m?.[1] + '.' + m?.[2])).size, 1);
        assert.equal(
          parsed.map((m) => Number(m?.[3])),
          Array.from({ length: count }, (_, i) => i + 1),
        );
      }),
    );
  return { id: mexNativeClientScope.id, version: mexNativeClientScope.version, tests };
}
