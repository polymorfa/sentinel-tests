import { randomUUID } from 'node:crypto';
import {
  exact,
  captureObservation,
  captureTarget,
  SUBJECT_PROTOCOL,
  type Transport,
  type Target,
  type Observation,
} from './protocol.ts';
import { copyValue, type Value } from './values.ts';
export class SubjectFault extends Error {
  readonly status: 'binding-unavailable' | 'operation-error' | 'execution-error';
  constructor(status: SubjectFault['status'], message: string) {
    super(message);
    this.status = status;
  }
}
export class SubjectClient {
  private session: string | null = null;
  private sequence = 0;
  private pending = new Set<Promise<unknown>>();
  readonly observations: { operation: string; input: Value; observation: Observation }[] = [];
  readonly faults: string[] = [];
  readonly prefix = randomUUID();
  target?: Target;
  private readonly transport: Transport;
  readonly signal: AbortSignal;
  constructor(transport: Transport, signal: AbortSignal) {
    this.transport = transport;
    this.signal = signal;
  }
  private async rpc(method: string, params: Record<string, unknown>) {
    const id = `${this.prefix}:${++this.sequence}`,
      request = { jsonrpc: '2.0' as const, id, method, params: structuredClone(params) };
    let timer: ReturnType<typeof setTimeout> | undefined, abort: (() => void) | undefined;
    try {
      if (this.signal.aborted) throw new Error('Subject cancelled');
      const response = await Promise.race([
        this.transport(request, this.signal),
        new Promise<never>((_, reject) => {
          abort = () => reject(new SubjectFault('execution-error', 'Subject cancelled'));
          this.signal.addEventListener('abort', abort, { once: true });
          timer = setTimeout(
            () => reject(new SubjectFault('execution-error', 'Subject response timed out')),
            45000,
          );
        }),
      ]);
      exact(response, ['jsonrpc', 'id', 'result', 'error'], ['jsonrpc', 'id']);
      if (
        response.jsonrpc !== '2.0' ||
        response.id !== id ||
        Object.hasOwn(response, 'result') === Object.hasOwn(response, 'error')
      )
        throw new Error('Response identity/shape mismatch');
      if (this.signal.aborted) throw new Error('Subject cancelled');
      if (response.error)
        throw new SubjectFault(
          response.error.code === -32004 ? 'binding-unavailable' : 'execution-error',
          response.error.message,
        );
      return response.result;
    } catch (error) {
      this.faults.push(error instanceof Error ? error.message : 'Subject failure');
      throw error;
    } finally {
      clearTimeout(timer);
      if (abort) this.signal.removeEventListener('abort', abort);
    }
  }
  async open() {
    const result = (await this.rpc('subject.describe', {})) as { protocol: string; target: Target };
    exact(result, ['protocol', 'target']);
    if (
      result.protocol !== SUBJECT_PROTOCOL ||
      !result.target?.id ||
      !Array.isArray(result.target.operations)
    )
      throw new Error('Unsupported Subject descriptor');
    this.target = captureTarget(result.target);
    const opened = (await this.rpc('subject.open', { profile: 'offline-stateless@1' })) as {
      session: string;
    };
    if (typeof opened.session !== 'string' || !opened.session) throw new Error('Invalid session');
    this.session = opened.session;
    return this.target;
  }
  invoke(operation: string, input: Value): Promise<Value> {
    const promise = this.invokeActual(operation, input);
    this.pending.add(promise);
    void promise.finally(() => this.pending.delete(promise)).catch(() => {});
    return promise;
  }
  private async invokeActual(operation: string, input: Value): Promise<Value> {
    if (!this.session) throw new SubjectFault('execution-error', 'Subject is not open');
    const snapshot = copyValue(input);
    const observation = (await this.rpc('subject.invoke', {
      session: this.session,
      operation,
      input: snapshot,
      timeoutMs: 45000,
    })) as Observation;
    let saved: Observation;
    try {
      saved = captureObservation(observation);
    } catch (error) {
      this.faults.push('Invalid Subject observation');
      throw error;
    }
    this.observations.push({ operation, input: snapshot, observation: saved });
    if (saved.error)
      throw new SubjectFault('operation-error', `${saved.error.code}: ${saved.error.message}`);
    return saved.value!;
  }
  async close() {
    if (this.pending.size) {
      this.faults.push('Unawaited Subject invocation');
      await Promise.allSettled(this.pending);
    }
    if (this.session) {
      const s = this.session;
      this.session = null;
      const result = (await this.rpc('subject.close', { session: s })) as { closed: boolean };
      if (result.closed !== true) throw new Error('Unconfirmed adapter close');
    }
  }
}
