// Import-free Subject v2 protocol conformance kit, identical bytes in Sentinel and sentinel-tests.
// It drives raw JSON-RPC frames through a caller-supplied transport. It checks adapter protocol
// behavior only; it never establishes WhatsApp or library behavior, sandboxing or cleanup.
type Json = null | boolean | string | number | Json[] | { [key: string]: Json };
export interface KitRequest {
  jsonrpc: string;
  id: string;
  method: string;
  params: Record<string, Json>;
}
export interface KitResponse {
  jsonrpc: '2.0';
  id: string;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}
export interface KitConnection {
  transport(request: KitRequest, signal: AbortSignal): Promise<KitResponse>;
  finish?(): Promise<unknown>;
}
export interface KitTarget {
  id: string;
  kind: string;
  pin: string;
  bindingSha256: string;
  operations: string[];
  limitations: string[];
}
export interface KitCheck {
  id: string;
  severity: 'required' | 'advisory';
  status: 'pass' | 'fail' | 'skipped' | 'error';
  detail: string;
}
export interface KitOptions {
  /** A valid, cheap input for one declared operation; enables budget and observation checks. */
  probe?: { operation: string; input: Json };
  /** Maintainer/registration identity held outside the adapter. */
  expected?: { kind?: string; pin?: string; commit?: string; runtimeVersion?: string };
  timeoutMs?: number;
}
export const subjectKitIdentity = {
  id: 'library.portability.subject-protocol-kit',
  version: 1,
  protocol: 'sentinel-subject-v2',
  profile: 'offline-stateless@1',
  pinGrammar: '<library-id>@<40-hex commit>[+<adapter-tag>]; authored fixtures use authored:<name>',
  provenanceOperation: 'portability.provenance@1',
  limitations: [
    'Protocol frames only; no assertion about library or WhatsApp behavior.',
    'Process exit, container cleanup and sandbox controls are reported by the connection owner.',
    'Frame-level UTF-8, oversized lines and unsolicited output are enforced by the native transport.',
  ],
} as const;

const operationPattern = /^[a-z][a-z0-9.-]+@[1-9][0-9]*$/;
const pinPattern =
  /^(?:[a-z0-9][a-z0-9.+-]*@[0-9a-f]{40}(?:\+[a-z0-9.-]{1,40})?|authored:[a-z0-9.-]{1,80})$/;
function plain(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function exactKeys(value: unknown, keys: string[]) {
  return (
    plain(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}
export function validTarget(value: unknown): value is KitTarget {
  if (!exactKeys(value, ['id', 'kind', 'pin', 'bindingSha256', 'operations', 'limitations']))
    return false;
  const t = value as Record<string, unknown>;
  return (
    typeof t.id === 'string' &&
    t.id.length > 0 &&
    t.id.length <= 200 &&
    typeof t.pin === 'string' &&
    t.pin.length > 0 &&
    t.pin.length <= 200 &&
    ['whatsapp', 'library', 'authored-fixture'].includes(String(t.kind)) &&
    typeof t.bindingSha256 === 'string' &&
    /^[a-f0-9]{64}$/.test(t.bindingSha256) &&
    Array.isArray(t.operations) &&
    t.operations.length <= 64 &&
    new Set(t.operations).size === t.operations.length &&
    t.operations.every((op) => typeof op === 'string' && operationPattern.test(op)) &&
    Array.isArray(t.limitations) &&
    t.limitations.every((item) => typeof item === 'string' && item.length <= 1000)
  );
}
export function pinCommit(pin: string) {
  const match = /@([0-9a-f]{40})(?:\+|$)/.exec(pin);
  return match ? match[1]! : null;
}

/** Each check runs on a fresh connection because several checks deliberately close or poison it. */
export async function checkSubjectProtocol(
  connect: () => Promise<KitConnection>,
  options: KitOptions = {},
) {
  const timeoutMs = options.timeoutMs ?? 20000;
  const checks: KitCheck[] = [];
  let target: KitTarget | null = null;
  async function session<T>(run: (rpc: Rpc) => Promise<T>): Promise<T> {
    const connection = await connect();
    const controller = new AbortController();
    let sequence = 0;
    const rpc: Rpc = async (method, params, override = {}) => {
      const request: KitRequest = {
        jsonrpc: override.jsonrpc ?? '2.0',
        id: override.id ?? `kit:${++sequence}`,
        method,
        params,
      };
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        const response = await Promise.race([
          connection.transport(request, controller.signal),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(Error('kit response deadline')), timeoutMs);
          }),
        ]);
        if (!plain(response) || response.id !== request.id || response.jsonrpc !== '2.0')
          throw Error('uncorrelated response');
        if (Object.hasOwn(response, 'result') === Object.hasOwn(response, 'error'))
          throw Error('response needs exactly one of result or error');
        return response;
      } finally {
        clearTimeout(timer);
      }
    };
    try {
      return await run(rpc);
    } finally {
      controller.abort();
      try {
        await connection.finish?.();
      } catch {
        // A connection that refuses to exit is reported by the owner's cleanup evidence.
      }
    }
  }
  type Rpc = (
    method: string,
    params: Record<string, Json>,
    override?: { id?: string; jsonrpc?: string },
  ) => Promise<KitResponse>;
  async function check(
    id: string,
    severity: KitCheck['severity'],
    run: (rpc: Rpc) => Promise<string | null>,
  ) {
    try {
      const failure = await session(run);
      checks.push({ id, severity, status: failure ? 'fail' : 'pass', detail: failure ?? 'ok' });
    } catch (error) {
      checks.push({
        id,
        severity,
        status: 'error',
        detail: (error instanceof Error ? error.message : String(error)).slice(0, 300),
      });
    }
  }
  const skip = (id: string, severity: KitCheck['severity'], detail: string) =>
    checks.push({ id, severity, status: 'skipped', detail });
  const code = (response: KitResponse) => response.error?.code ?? null;
  async function open(rpc: Rpc) {
    const described = await rpc('subject.describe', {});
    const opened = await rpc('subject.open', { profile: 'offline-stateless@1' });
    const result = opened.result as { session?: unknown } | undefined;
    if (typeof result?.session !== 'string' || !result.session) throw Error('open failed');
    return { session: result.session, target: (described.result as { target: KitTarget }).target };
  }

  await check('subject-v2/describe-shape@1', 'required', async (rpc) => {
    const response = await rpc('subject.describe', {});
    const result = response.result;
    if (!exactKeys(result, ['protocol', 'target'])) return 'describe result fields';
    const value = result as { protocol: unknown; target: unknown };
    if (value.protocol !== 'sentinel-subject-v2') return 'protocol identity';
    if (!validTarget(value.target)) return 'target descriptor';
    target = value.target;
    return null;
  });
  await check('subject-v2/describe-stable@1', 'required', async (rpc) => {
    const a = await rpc('subject.describe', {}),
      b = await rpc('subject.describe', {});
    return JSON.stringify(a.result) === JSON.stringify(b.result) ? null : 'descriptor changed';
  });
  await check('subject-v2/open-profile@1', 'required', async (rpc) => {
    const response = await rpc('subject.open', { profile: 'offline-stateless@1' });
    const result = response.result as Record<string, unknown> | undefined;
    if (!exactKeys(result, ['session', 'profile'])) return 'open result fields';
    return typeof result!.session === 'string' &&
      result!.session.length > 0 &&
      result!.profile === 'offline-stateless@1'
      ? null
      : 'open result values';
  });
  await check('subject-v2/open-unknown-profile@1', 'required', async (rpc) =>
    code(await rpc('subject.open', { profile: 'stateful-handles@1' })) === -32602
      ? null
      : 'unknown profile accepted or misclassified',
  );
  await check('subject-v2/open-duplicate@1', 'required', async (rpc) => {
    await rpc('subject.open', { profile: 'offline-stateless@1' });
    return code(await rpc('subject.open', { profile: 'offline-stateless@1' })) === -32602
      ? null
      : 'second session accepted';
  });
  await check('subject-v2/unknown-method@1', 'required', async (rpc) =>
    code(await rpc('subject.execute', {})) === -32601 ? null : 'unknown method code',
  );
  await check('subject-v2/reused-request-id@1', 'required', async (rpc) => {
    await rpc('subject.describe', {}, { id: 'kit:reused' });
    return code(await rpc('subject.describe', {}, { id: 'kit:reused' })) === -32602
      ? null
      : 'request identity replay accepted';
  });
  await check('subject-v2/jsonrpc-version@1', 'required', async (rpc) =>
    code(await rpc('subject.describe', {}, { jsonrpc: '1.0' })) === -32602
      ? null
      : 'non-2.0 frame accepted',
  );
  await check('subject-v2/extra-params-rejected@1', 'required', async (rpc) =>
    code(await rpc('subject.describe', { extra: 1 })) === -32602 ? null : 'extra field accepted',
  );
  await check('subject-v2/invoke-before-open@1', 'required', async (rpc) =>
    code(
      await rpc('subject.invoke', {
        session: 'kit-no-session',
        operation: 'sentinel.kit-unbound@1',
        input: null,
        timeoutMs: 1000,
      }),
    ) === -32602
      ? null
      : 'invoke without session accepted',
  );
  await check('subject-v2/unbound-operation-precise@1', 'required', async (rpc) => {
    const { session } = await open(rpc);
    const response = await rpc('subject.invoke', {
      session,
      operation: 'sentinel.kit-unbound@1',
      input: null,
      timeoutMs: 1000,
    });
    const data = response.error?.data as { status?: unknown } | undefined;
    return code(response) === -32004 && data?.status === 'binding-unavailable'
      ? null
      : 'unbound operation must be -32004 binding-unavailable';
  });
  await check('subject-v2/wrong-session@1', 'required', async (rpc) => {
    await open(rpc);
    return code(
      await rpc('subject.invoke', {
        session: 'kit-wrong-session',
        operation: 'sentinel.kit-unbound@1',
        input: null,
        timeoutMs: 1000,
      }),
    ) === -32602
      ? null
      : 'foreign session accepted';
  });
  await check('subject-v2/timeout-bounds@1', 'required', async (rpc) => {
    const { session } = await open(rpc);
    for (const timeoutMs of [0, 45001, 1.5]) {
      const response = await rpc('subject.invoke', {
        session,
        operation: 'sentinel.kit-unbound@1',
        input: null,
        timeoutMs,
      });
      if (code(response) !== -32602) return `timeout ${timeoutMs} accepted`;
    }
    return null;
  });
  const declared = () => (target as KitTarget | null)?.operations[0];
  const malformed: [string, Json][] = [
    ['noncanonical-base64', { $type: 'bytes', base64: 'AB==' }],
    ['base64-url-alphabet', { $type: 'bytes', base64: '-_8=' }],
    ['bytes-extra-field', { $type: 'bytes', base64: '', extra: 1 }],
    ['unknown-tag', { $type: 'mystery' }],
    ['int64-overflow', { $type: 'int64', decimal: '9223372036854775808' }],
    ['int64-leading-zero', { $type: 'int64', decimal: '01' }],
    ['uint64-negative', { $type: 'uint64', decimal: '-1' }],
    ['uint64-overflow', { $type: 'uint64', decimal: '18446744073709551616' }],
    ['float64-wrong-case', { $type: 'float64', value: 'NaN' }],
    ['absent-extra-field', { $type: 'absent', value: null }],
    ['unsafe-integer', 9007199254740992],
    ['depth-33', JSON.parse('['.repeat(33) + ']'.repeat(33)) as Json],
  ];
  if (declared())
    for (const [name, input] of malformed)
      await check(`subject-v2/reject-portable-${name}@1`, 'required', async (rpc) => {
        const { session } = await open(rpc);
        const response = await rpc('subject.invoke', {
          session,
          operation: declared()!,
          input: { value: input },
          timeoutMs: 5000,
        });
        return code(response) === -32602
          ? null
          : 'malformed portable value reached the binding or was misclassified';
      });
  else skip('subject-v2/reject-portable-values@1', 'required', 'target declares no operation');
  await check('subject-v2/observe-shape@1', 'required', async (rpc) => {
    const { session } = await open(rpc);
    const response = await rpc('subject.observe', { session, after: 0 });
    return JSON.stringify(response.result) ===
      JSON.stringify({ events: [], next: 0, scope: 'offline-stateless-no-events' })
      ? null
      : 'stateless observe result';
  });
  await check('subject-v2/close-then-reject@1', 'required', async (rpc) => {
    const { session } = await open(rpc);
    const closed = await rpc('subject.close', { session });
    if (
      JSON.stringify(closed.result) !==
      JSON.stringify({ closed: true, scope: 'adapter-session-only' })
    )
      return 'close result';
    let after: KitResponse;
    try {
      after = await rpc('subject.describe', {});
    } catch {
      return null; // The adapter ended its connection after close; no frame was accepted.
    }
    return code(after) !== null ? null : 'frame accepted after close';
  });
  const probe = options.probe;
  if (probe && (target as KitTarget | null)?.operations.includes(probe.operation)) {
    await check('subject-v2/observation-shape@1', 'required', async (rpc) => {
      const { session } = await open(rpc);
      const result = (
        await rpc('subject.invoke', {
          session,
          operation: probe.operation,
          input: probe.input,
          timeoutMs: 10000,
        })
      ).result;
      if (!plain(result) || !Object.hasOwn(result, 'evidence')) return 'missing evidence';
      return Object.hasOwn(result, 'value') !== Object.hasOwn(result, 'error') &&
        Object.keys(result).every((key) => ['value', 'error', 'evidence'].includes(key))
        ? null
        : 'observation needs exactly one of value or error plus evidence';
    });
    await check('subject-v2/invocation-budget-64@1', 'required', async (rpc) => {
      const { session } = await open(rpc);
      for (let i = 0; i < 64; i++) {
        const response = await rpc('subject.invoke', {
          session,
          operation: probe.operation,
          input: probe.input,
          timeoutMs: 10000,
        });
        if (!response.result) return `invocation ${i + 1} of 64 failed`;
      }
      const over = await rpc('subject.invoke', {
        session,
        operation: probe.operation,
        input: probe.input,
        timeoutMs: 10000,
      });
      return code(over) === -32602 ? null : '65th invocation must be rejected';
    });
  } else skip('subject-v2/probe-checks@1', 'required', 'no declared probe operation supplied');
  const t = target as KitTarget | null;
  if (t)
    checks.push({
      id: 'subject-v2/pin-grammar@1',
      severity: 'advisory',
      status:
        pinPattern.test(t.pin) && (t.kind === 'authored-fixture') === t.pin.startsWith('authored:')
          ? 'pass'
          : 'fail',
      detail: t.pin,
    });
  const expected = options.expected;
  if (t && expected)
    checks.push({
      id: 'subject-v2/expected-identity@1',
      severity: 'required',
      status:
        (expected.kind === undefined || expected.kind === t.kind) &&
        (expected.pin === undefined || expected.pin === t.pin) &&
        (expected.commit === undefined || expected.commit === pinCommit(t.pin))
          ? 'pass'
          : 'fail',
      detail: JSON.stringify({ kind: t.kind, pin: t.pin }),
    });
  if (t?.operations.includes(subjectKitIdentity.provenanceOperation))
    await check('subject-v2/provenance-consistent@1', 'required', async (rpc) => {
      const { session } = await open(rpc);
      const result = (
        await rpc('subject.invoke', {
          session,
          operation: subjectKitIdentity.provenanceOperation,
          input: {},
          timeoutMs: 10000,
        })
      ).result as { value?: Record<string, any> } | undefined;
      const value = result?.value;
      if (!value) return 'provenance needs a value observation';
      const commit = value.library?.commit;
      const pinned = pinCommit(t.pin);
      if (t.kind !== 'authored-fixture' && (typeof commit !== 'string' || commit !== pinned))
        return 'library commit differs from descriptor pin';
      if (expected?.commit && commit !== expected.commit) return 'library commit differs';
      if (typeof value.runtime?.version !== 'string' || !value.runtime.version)
        return 'runtime version missing';
      if (expected?.runtimeVersion && value.runtime.version !== expected.runtimeVersion)
        return 'runtime version differs';
      if (!Array.isArray(value.dependencies)) return 'dependency list missing';
      return null;
    });
  const failed = checks.filter((c) => c.severity === 'required' && c.status !== 'pass');
  return {
    kit: subjectKitIdentity.id,
    version: subjectKitIdentity.version,
    target: t,
    checks,
    summary: {
      pass: checks.filter((c) => c.status === 'pass').length,
      fail: checks.filter((c) => c.status === 'fail').length,
      error: checks.filter((c) => c.status === 'error').length,
      skipped: checks.filter((c) => c.status === 'skipped').length,
      requiredFailures: failed.length,
    },
    qualification: 'adapter-protocol-only' as const,
  };
}

/** Capability negotiation: exact operations each suite needs versus a target descriptor. */
export function negotiateSuites(
  target: Pick<KitTarget, 'operations'>,
  suites: { id: string; operations: readonly string[]; testIds: readonly string[] }[],
) {
  return suites.map((suite) => {
    const missing = suite.operations.filter((op) => !target.operations.includes(op));
    return {
      suiteId: suite.id,
      runnable: missing.length === 0,
      missingOperations: missing,
      tests: suite.testIds.length,
      outcomeIfRun: missing.length ? ('binding-unavailable' as const) : ('executes' as const),
    };
  });
}
