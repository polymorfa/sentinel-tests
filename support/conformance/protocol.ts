import { randomUUID } from 'node:crypto';
import { copyData, copyValue, type Value } from './values.ts';
export const SUBJECT_PROTOCOL = 'sentinel-subject-v2';
/** Trusted adapter's explicit unsupported input domain. Ordinary faults never acquire gap status. */
export class BindingUnavailable extends Error {
  readonly reason: string;
  constructor(reason: string) {
    if (!/^[a-z0-9][a-z0-9.-]{0,159}$/.test(reason))
      throw new TypeError('Invalid binding gap reason');
    super(`Binding unavailable: ${reason}`);
    this.reason = reason;
    this.name = 'BindingUnavailable';
  }
}
export interface Target {
  id: string;
  kind: 'whatsapp' | 'library' | 'authored-fixture';
  pin: string;
  bindingSha256: string;
  operations: string[];
  limitations: string[];
}
export function captureTarget(value: unknown): Target {
  exact(value, ['id', 'kind', 'pin', 'bindingSha256', 'operations', 'limitations']);
  if (
    typeof value.id !== 'string' ||
    !value.id ||
    value.id.length > 200 ||
    typeof value.pin !== 'string' ||
    !value.pin ||
    value.pin.length > 200 ||
    !['whatsapp', 'library', 'authored-fixture'].includes(String(value.kind)) ||
    typeof value.bindingSha256 !== 'string' ||
    !/^[a-f0-9]{64}$/.test(value.bindingSha256) ||
    !Array.isArray(value.operations) ||
    value.operations.length > 64 ||
    new Set(value.operations).size !== value.operations.length ||
    value.operations.some(
      (op) => typeof op !== 'string' || !/^[a-z][a-z0-9.-]+@[1-9][0-9]*$/.test(op),
    ) ||
    !Array.isArray(value.limitations) ||
    value.limitations.some((s) => typeof s !== 'string' || s.length > 1000)
  )
    throw new TypeError('Invalid Subject descriptor');
  return copyData(value) as unknown as Target;
}
export interface Observation {
  value?: Value;
  error?: { code: string; message: string };
  evidence: Value;
}
export interface Binding {
  target: Target;
  invoke(operation: string, input: Value, signal: AbortSignal): Promise<Observation>;
  close?(): Promise<void>;
}
export function captureObservation(input: unknown): Observation {
  exact(input, ['value', 'error', 'evidence'], ['evidence']);
  if (Object.hasOwn(input, 'value') === Object.hasOwn(input, 'error'))
    throw new TypeError('Observation needs a value or operation error');
  const evidence = copyData(input.evidence);
  if (Object.hasOwn(input, 'error')) {
    exact(input.error, ['code', 'message']);
    if (
      typeof input.error.code !== 'string' ||
      !input.error.code ||
      input.error.code.length > 100 ||
      typeof input.error.message !== 'string' ||
      input.error.message.length > 1000
    )
      throw new TypeError('Invalid operation error');
    return { error: { code: input.error.code, message: input.error.message }, evidence };
  }
  return { value: copyValue(input.value), evidence };
}
export interface RpcRequest {
  jsonrpc: '2.0';
  id: string;
  method: string;
  params: Record<string, unknown>;
}
export type RpcResponse = {
  jsonrpc: '2.0';
  id: string;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
};
export type Transport = (request: RpcRequest, signal: AbortSignal) => Promise<RpcResponse>;
export function exact(
  value: unknown,
  keys: string[],
  required = keys,
): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== 'object' ||
    Array.isArray(value) ||
    Object.keys(value).some((k) => !keys.includes(k)) ||
    required.some((k) => !Object.hasOwn(value, k))
  )
    throw new TypeError('Unknown or missing protocol fields');
}
/** Per-connection owner: request replay and session escape are rejected before invoking a target. */
export function subjectServer(binding: Binding) {
  const target = captureTarget(binding.target),
    seen = new Set<string>();
  let session: string | null = null,
    calls = 0,
    closed = false,
    busy = false;
  return async (request: RpcRequest, signal: AbortSignal): Promise<RpcResponse> => {
    const id = request?.id;
    try {
      exact(request, ['jsonrpc', 'id', 'method', 'params']);
      if (
        request.jsonrpc !== '2.0' ||
        typeof id !== 'string' ||
        !id ||
        id.length > 100 ||
        seen.has(id) ||
        seen.size >= 512
      )
        throw new TypeError('Invalid or reused request identity');
      seen.add(id);
      if (closed) throw new TypeError('Connection closed');
      if (signal.aborted) throw new TypeError('Request cancelled');
      const p = request.params;
      let result: unknown;
      if (request.method === 'subject.describe') {
        exact(p, []);
        result = { protocol: SUBJECT_PROTOCOL, target };
      } else if (request.method === 'subject.open') {
        exact(p, ['profile']);
        if (p.profile !== 'offline-stateless@1' || session)
          throw new TypeError('Unsupported profile or duplicate session');
        session = randomUUID();
        result = { session, profile: p.profile };
      } else if (request.method === 'subject.invoke') {
        exact(p, ['session', 'operation', 'input', 'timeoutMs']);
        if (
          p.session !== session ||
          !session ||
          busy ||
          calls >= 64 ||
          !Number.isInteger(p.timeoutMs) ||
          Number(p.timeoutMs) < 1 ||
          Number(p.timeoutMs) > 45000
        )
          throw new TypeError('Session, concurrency or invocation budget invalid');
        if (typeof p.operation !== 'string' || !target.operations.includes(p.operation))
          return {
            jsonrpc: '2.0',
            id,
            error: {
              code: -32004,
              message: 'Binding unavailable',
              data: { status: 'binding-unavailable' },
            },
          };
        const input = copyValue(p.input);
        busy = true;
        calls++;
        const controller = new AbortController(),
          joined = AbortSignal.any([signal, controller.signal]);
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const observation = await Promise.race([
            binding.invoke(p.operation, input, joined),
            new Promise<never>((_, reject) => {
              timer = setTimeout(() => {
                closed = true;
                controller.abort();
                reject(new Error('Subject invocation deadline exceeded'));
              }, Number(p.timeoutMs));
            }),
          ]);
          result = captureObservation(observation);
        } catch (error) {
          if (error instanceof BindingUnavailable)
            return {
              jsonrpc: '2.0',
              id,
              error: {
                code: -32004,
                message: error.message,
                data: { status: 'binding-unavailable', reason: error.reason },
              },
            };
          throw error;
        } finally {
          clearTimeout(timer);
          busy = false;
        }
      } else if (request.method === 'subject.observe') {
        exact(p, ['session', 'after']);
        if (p.session !== session || !session || p.after !== 0)
          throw new TypeError('Invalid observation cursor');
        result = { events: [], next: 0, scope: 'offline-stateless-no-events' };
      } else if (request.method === 'subject.close') {
        exact(p, ['session']);
        if (p.session !== session || !session || busy) throw new TypeError('Invalid close');
        await binding.close?.();
        session = null;
        closed = true;
        result = { closed: true, scope: 'adapter-session-only' };
      } else
        return { jsonrpc: '2.0', id, error: { code: -32601, message: 'Unknown Subject method' } };
      if (signal.aborted) throw new TypeError('Request cancelled');
      return { jsonrpc: '2.0', id, result };
    } catch (error) {
      return {
        jsonrpc: '2.0',
        id: typeof id === 'string' ? id : 'invalid',
        error: {
          code: -32602,
          message: error instanceof Error ? error.message : 'Subject protocol failure',
        },
      };
    }
  };
}
