// Version2 authored-oracle correction. Prior source75ff8b8d remains immutable.
// Private authored policy/roundtrip controls, separately versioned from the
// immutable failure-state16 suite. No generated ciphertext exists at authoring.
type Value = null | boolean | number | string | Value[] | { [key: string]: Value };
interface Context {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: unknown): void };
}
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
}
export interface AuthenticatedReplacementFixture {
  kind: 'native-authenticated-replacement-fixture@1';
  fixture: { [key: string]: string | number };
  publishedA: string;
  publishedB: string;
  expectedA: string;
  expectedB: string;
  replacement: string;
  continuation: string;
  badChangedIdentityMAC: string;
  senderPublic: string;
}
export const authenticatedReplacementScope = {
  operation: 'wa.signal.client-identity-replacement@1',
  assertions:
    'Actual Client acceptance/rejection and selected SQL identity/session/prekey policy with native generated sender ciphertext; not a new independent cryptographic known answer.',
  finiteModel: {
    AutoTrustIdentity: [false, true],
    stateless: [false, true],
    coldBeforeReplacement: [false, true],
    authenticatedCases: 8,
    badMACConservationCases: 8,
    cases: 16,
  },
  requiredBeforeAfter:
    'The same retained fixture and identical TS assertions must pass on actual before-source and candidate; unchanged failure-state16 still compares separately.',
  generatedFixturesAtAuthoring: 0,
  oracleRoles: {
    oldAB: 'separate published legacy-v3 vectors',
    replacement: 'native Sender Builder/Cipher roundtrip and explicit policy/invariants',
  },
  gaps: [
    'post-auth commit faults and cross-store atomicity',
    'session cache/buffer transactions',
    'event completeness/order',
    'remote/shadow/outer stanza/server behavior',
    'full AST/build/provider and raw configuration closure',
    'all other keys/peers/frames/schedules',
  ],
} as const;
const utf8hex = (value: string) =>
  Array.from(new TextEncoder().encode(value), (b) => b.toString(16).padStart(2, '0')).join('');
const replacementPlaintext = utf8hex('authenticated identity replacement control v1');
const continuationPlaintext = utf8hex('authenticated new identity continuation v1');
const oldIdentity = '0a6cf5e075c9970f14862db8a703a6c761f50b5182d17874908940556a223722';
type Dynamic = Record<string, any>;
type Step = {
  kind: 'prekey' | 'message' | 'reopen';
  wire?: string;
  stateless?: boolean;
};
function validateFixture(value: AuthenticatedReplacementFixture) {
  if (value.kind !== 'native-authenticated-replacement-fixture@1')
    throw Error('replacement-fixture-kind');
  for (const key of [
    'publishedA',
    'publishedB',
    'expectedA',
    'expectedB',
    'replacement',
    'continuation',
    'badChangedIdentityMAC',
    'senderPublic',
  ] as const) {
    const text = value[key];
    if (typeof text !== 'string' || !/^(?:[a-f0-9]{2})+$/.test(text) || text.length > 16384)
      throw Error('replacement-fixture-hex');
  }
  if (value.senderPublic.length !== 64 || value.senderPublic === oldIdentity)
    throw Error('replacement-fixture-peer-identity');
}
export function authenticatedReplacementSuite(api: API, fixture: AuthenticatedReplacementFixture) {
  validateFixture(fixture);
  const tests = [];
  for (const mode of ['authenticated', 'bad-mac'] as const)
    for (const trust of [false, true])
      for (const stateless of [false, true])
        for (const cold of [false, true]) {
          const id = `wa.signal.client-authenticated-identity-replacement-v2/${mode}/trust-${trust}/stateless-${stateless}/cold-${cold}@2`;
          tests.push(
            api.contractTest(id, async ({ subject, assert }) => {
              const steps: Step[] = [
                { kind: 'prekey', wire: fixture.publishedA, stateless: false },
              ];
              const phases: string[] = ['A'];
              const add = (step: Step, phase: string) => {
                steps.push(step);
                phases.push(phase);
              };
              if (cold) add({ kind: 'reopen' }, 'reopen');
              add(
                {
                  kind: 'prekey',
                  wire:
                    mode === 'authenticated' ? fixture.replacement : fixture.badChangedIdentityMAC,
                  stateless,
                },
                mode === 'authenticated' ? 'replacement' : 'bad-mac',
              );
              if (mode === 'authenticated' || cold) add({ kind: 'reopen' }, 'reopen');
              if (mode === 'bad-mac' || !trust)
                add({ kind: 'message', wire: fixture.publishedB }, 'B');
              else if (!stateless)
                add(
                  {
                    kind: 'prekey',
                    wire: fixture.continuation,
                    stateless: false,
                  },
                  'continuation',
                );
              add({ kind: 'reopen' }, 'reopen');
              // Only operation, real receiver setup and ciphertext inputs reach the
              // observation-only native adapter. Expected plaintext/public-key/state
              // assertions stay here, including senderPublic and expectedA/B.
              const actual = (await subject.invoke(authenticatedReplacementScope.operation, {
                fixture: fixture.fixture,
                autoTrustIdentity: trust,
                steps: steps as unknown as Value,
              })) as Dynamic;
              const observed: Value[] = [],
                expected: Value[] = [];
              const check = (label: string, want: unknown, got: unknown) => {
                expected.push({ label, value: want as Value });
                observed.push({ label, value: got as Value });
              };
              const requiredField = (
                label: string,
                want: unknown,
                row: Dynamic | null,
                key: string,
              ) => {
                const present = row !== null && Object.hasOwn(row, key);
                check(label + '/present', true, present);
                check(label, want, present ? row![key] : null);
              };
              const semantic = (identity: string, session: boolean) =>
                session
                  ? {
                      storedIdentityHex: identity,
                      sessionRemoteIdentityHex: '05' + identity,
                    }
                  : { storedIdentityHex: identity };
              check(
                'model',
                {
                  autoTrustIdentity: trust,
                  enableDecryptedEventBuffer: false,
                  rawPaddingVersion: 3,
                  sessionful: true,
                },
                actual.model,
              );
              check(
                'initial-counts',
                [0, 0, 2],
                [
                  actual.initial.sql.session.length,
                  actual.initial.sql.identity.length,
                  actual.initial.sql.prekey.length,
                ],
              );
              check('step-count', steps.length, actual.steps.length);
              let prior = actual.initial;
              for (let i = 0; i < phases.length; i++) {
                const row = actual.steps[i],
                  phase = phases[i]!,
                  input = steps[i]!;
                check('kind/' + i, input.kind, row.kind);
                check(
                  'state-attr/' + i,
                  input.kind === 'prekey' && input.stateless ? 'false' : '',
                  row.stateAttribute,
                );
                check('state-continuity/' + i, prior, row.before);
                if (phase === 'reopen') {
                  check('cold-status/' + i, 'reopened', row.status);
                  check('cold-state/' + i, row.before, row.after);
                  check('cold-no-plaintext/' + i, false, Object.hasOwn(row, 'plaintextHex'));
                } else if (phase === 'bad-mac' || (phase === 'replacement' && !trust)) {
                  check('manual-trust-status/' + i, 'rejected', row.status);
                  requiredField(
                    'rejection-class/' + i,
                    phase === 'bad-mac' && trust ? 'no-valid-sessions' : 'untrusted-identity',
                    row,
                    'errorClass',
                  );
                  check(
                    'manual-trust-no-plaintext/' + i,
                    false,
                    Object.hasOwn(row, 'plaintextHex'),
                  );
                  check('manual-trust-conservation/' + i, row.before, row.after);
                } else {
                  const newIdentity = phase === 'replacement' || phase === 'continuation';
                  check('accepted/' + i, 'accepted', row.status);
                  requiredField(
                    'plaintext/' + i,
                    phase === 'A'
                      ? fixture.expectedA
                      : phase === 'B'
                        ? fixture.expectedB
                        : phase === 'replacement'
                          ? replacementPlaintext
                          : continuationPlaintext,
                    row,
                    'plaintextHex',
                  );
                  const persistent = !(phase === 'replacement' && stateless);
                  check(
                    'selected-counts/' + i,
                    [persistent ? 1 : 0, 1, newIdentity ? 0 : 1],
                    [
                      row.after.sql.session.length,
                      row.after.sql.identity.length,
                      row.after.sql.prekey.length,
                    ],
                  );
                  check(
                    'identity-policy/' + i,
                    semantic(newIdentity ? fixture.senderPublic : oldIdentity, persistent),
                    row.after.semantic,
                  );
                  if (!newIdentity)
                    requiredField(
                      'reserved-prekey-retained/' + i,
                      fixture.fixture.reservedOneTimeId,
                      row.after.sql.prekey.length ? row.after.sql.prekey[0] : null,
                      'id',
                    );
                }
                prior = row.after;
              }
              check('final-continuity', prior, actual.final);
              // Build the whole diagnostic trace before its first comparison.
              assert.equal(observed, expected);
            }),
          );
        }
  return {
    id: 'wa.signal.client-authenticated-identity-replacement-v2',
    version: 2,
    title: 'Authenticated Client identity replacement, manual trust and cold recovery policy',
    tests,
  };
}
