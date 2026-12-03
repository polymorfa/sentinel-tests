import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import { SubjectClient, SubjectFault } from './client.ts';
import { subjectServer, type Binding } from './protocol.ts';
import { copyValue, readBytes, type Value } from './values.ts';
import type { SubjectConnection } from './stdio.ts';

export const digest = (value: string | Uint8Array) =>
  createHash('sha256').update(value).digest('hex');
export interface ContractContext {
  subject: Pick<SubjectClient, 'invoke'>;
  assert: {
    equal(actual: unknown, expected: Value): void;
    bytesEqual(actual: unknown, expected: Uint8Array): void;
  };
}
export interface ContractTest {
  id: string;
  run(context: ContractContext): Promise<void>;
}
export interface ContractSuite {
  id: string;
  version: number;
  tests: ContractTest[];
}
export function contractTest(id: string, run: ContractTest['run']): ContractTest {
  return { id, run };
}
export type CellStatus = 'pass' | 'assertion-failed' | 'binding-unavailable' | 'execution-error';
class AssertionFailure extends Error {}

/** Executes trusted authored TS. Only the Binding is allowed to reach a target implementation. */
export async function runContractSuite(
  suite: ContractSuite,
  suiteSource: Uint8Array,
  factory: (
    coordinate?: Readonly<{
      suiteId: string;
      suiteSha256: string;
      testId: string;
    }>,
  ) => Promise<Binding | SubjectConnection>,
  options: {
    timeoutMs?: number;
    deadlineAt?: number;
    factoryCaseCoordinate?: boolean;
  } = {},
) {
  const timeoutMs = options.timeoutMs ?? 45000;
  if (
    (options.deadlineAt !== undefined && !Number.isSafeInteger(options.deadlineAt)) ||
    !Number.isInteger(timeoutMs) ||
    timeoutMs < 10 ||
    timeoutMs > 45000 ||
    !suite.tests.length ||
    suite.tests.length > 256 ||
    new Set(suite.tests.map((t) => t.id)).size !== suite.tests.length
  )
    throw new TypeError('Invalid suite or deadline');
  const suiteSha256 = digest(suiteSource);
  // Portable Subject v2 assertion engine identity. Private execution/adaptation code is
  // independently pinned by the saved plan controller and each binding/runtime receipt.
  const runner = await Promise.all(
    ['runner.ts', 'client.ts', 'protocol.ts', 'values.ts'].map(async (path) => ({
      path,
      sha256: digest(await readFile(new URL(path, import.meta.url))),
    })),
  );
  const cells: {
    testId: string;
    suiteSha256: string;
    status: CellStatus;
    reason: string | null;
    startedAt: string;
    finishedAt: string;
    target: SubjectClient['target'] | null;
    assertions: {
      kind: string;
      actual: Value;
      expected: Value;
      pass: boolean;
    }[];
    observations: SubjectClient['observations'];
    protocolFaults: string[];
    broker: Awaited<ReturnType<SubjectConnection['finish']>> | null;
  }[] = [];
  let targetIdentity: string | undefined;
  for (const test of suite.tests) {
    const startedAt = new Date().toISOString();
    const testTimeoutMs =
      options.deadlineAt === undefined
        ? timeoutMs
        : Math.max(10, Math.min(timeoutMs, options.deadlineAt - Date.now()));
    const controller = new AbortController();
    let client: SubjectClient | undefined,
      connection: SubjectConnection | undefined,
      timer: ReturnType<typeof setTimeout> | undefined;
    let status: CellStatus = 'pass',
      reason: string | null = null;
    let broker: Awaited<ReturnType<SubjectConnection['finish']>> | null = null;
    const assertions: {
      kind: string;
      actual: Value;
      expected: Value;
      pass: boolean;
    }[] = [];
    const check = (kind: string, actual: unknown, expected: Value) => {
      const a = copyValue(actual),
        e = copyValue(expected),
        pass = isDeepStrictEqual(a, e);
      assertions.push({ kind, actual: a, expected: e, pass });
      if (!pass) throw new AssertionFailure('Observed value differs from the shared contract');
    };
    try {
      // Start the deadline before opening a binding, including source admission and handshake.
      const program = async () => {
        if (options.deadlineAt !== undefined && Date.now() >= options.deadlineAt)
          throw new Error('Suite wall-clock budget exhausted before target launch');
        const binding =
          options.factoryCaseCoordinate === true
            ? await factory(
                Object.freeze({
                  suiteId: suite.id,
                  suiteSha256,
                  testId: test.id,
                }),
              )
            : await factory();
        if ('transport' in binding) connection = binding;
        client = new SubjectClient(
          'transport' in binding ? binding.transport : subjectServer(binding),
          controller.signal,
        );
        const target = await client.open();
        const identity = JSON.stringify(target);
        if (targetIdentity && targetIdentity !== identity)
          throw new Error('Target identity changed between tests');
        targetIdentity = identity;
        await test.run({
          subject: client,
          assert: {
            equal: (a, e) => check('equal', a, e),
            bytesEqual: (a, e) => {
              let decoded: Uint8Array;
              try {
                decoded = readBytes(a);
              } catch {
                assertions.push({
                  kind: 'bytesEqual',
                  actual: copyValue(a),
                  expected: copyValue({
                    $type: 'bytes',
                    base64: Buffer.from(e).toString('base64'),
                  }),
                  pass: false,
                });
                throw new AssertionFailure('Expected portable bytes');
              }
              check('bytesEqual', Array.from(decoded), Array.from(e));
            },
          },
        });
        if (!assertions.length) throw new Error('Test made no assertions');
        if (!client.observations.length) throw new Error('Test made no target observations');
        await client.close();
        if (client.faults.length) throw new Error(client.faults.join('; '));
        if (assertions.some((a) => !a.pass))
          throw new AssertionFailure('A caught assertion still failed');
      };
      await Promise.race([
        program(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            controller.abort();
            reject(new Error('Contract deadline exceeded'));
          }, testTimeoutMs);
        }),
      ]);
    } catch (error) {
      status =
        error instanceof AssertionFailure ||
        (error instanceof SubjectFault && error.status === 'operation-error')
          ? 'assertion-failed'
          : error instanceof SubjectFault && error.status === 'binding-unavailable'
            ? 'binding-unavailable'
            : 'execution-error';
      reason = error instanceof Error ? error.message : String(error);
    } finally {
      clearTimeout(timer);
      // Bindings are one-shot container invocations. This closes only the protocol session;
      // every operation must retain its independently measured OS cleanup evidence.
      if (client && !controller.signal.aborted)
        try {
          await client.close();
        } catch (error) {
          status = 'execution-error';
          reason = String(error);
        }
      controller.abort();
      if (connection)
        try {
          broker = await connection.finish();
        } catch (error) {
          status = 'execution-error';
          reason = String(error);
        }
      if (client?.faults.length && status === 'pass') {
        status = 'execution-error';
        reason = client.faults.join('; ');
      }
    }
    cells.push({
      testId: test.id,
      suiteSha256,
      status,
      reason,
      startedAt,
      finishedAt: new Date().toISOString(),
      target: client?.target ?? null,
      assertions,
      observations: client?.observations ?? [],
      protocolFaults: client?.faults ?? [],
      broker,
    });
  }
  return {
    schemaVersion: 1,
    kind: 'shared-contract-run',
    protocol: 'sentinel-subject-v2',
    profile: 'offline-stateless@1',
    suite: { id: suite.id, version: suite.version, sha256: suiteSha256 },
    runner,
    cells,
    summary: Object.fromEntries(
      ['pass', 'assertion-failed', 'binding-unavailable', 'execution-error'].map((status) => [
        status,
        cells.filter((c) => c.status === status).length,
      ]),
    ),
    limitations: [
      'Selected offline contracts only; no whole-library compliance claim.',
      'Adapter session close is separate from the OS cleanup retained in each observation.',
    ],
  };
}
