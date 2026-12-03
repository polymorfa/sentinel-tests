import { spawn } from 'node:child_process';
import type { RpcResponse } from './protocol.ts';
import type { SubjectConnection } from './stdio.ts';
/** A native Subject v2 JSON Lines connection. This does not attest container controls. */
export function connectNativeSubject(command: string, args: string[]): SubjectConnection {
  const child = spawn(command, args, {
    shell: false,
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { PATH: process.env.PATH ?? '', LANG: 'C.UTF-8', TZ: 'UTC' },
  });
  let buffer = Buffer.alloc(0),
    bytes = 0,
    fault: Error | undefined,
    closing = false,
    code: number | null = null,
    ended = false;
  let waiting:
    | {
        id: string;
        resolve: (value: RpcResponse) => void;
        reject: (error: Error) => void;
        signal: AbortSignal;
        abort: () => void;
      }
    | undefined;
  let end!: () => void;
  const exited = new Promise<void>((resolve) => {
    end = resolve;
  });
  const fail = (message: string) => {
    fault ??= new Error(message);
    waiting?.signal.removeEventListener('abort', waiting.abort);
    waiting?.reject(fault);
    waiting = undefined;
    child.kill('SIGTERM');
  };
  child.on('error', () => fail('Native Subject failed to start.'));
  child.on('close', (value) => {
    code = value;
    ended = true;
    if (!closing || value !== 0) fail('Native Subject exited unexpectedly.');
    end();
  });
  child.stdin.on('error', () => fail('Native Subject input closed.'));
  child.stderr.on('data', (chunk: Buffer) => {
    bytes += chunk.length;
    if (bytes > 2 * 1024 ** 2) fail('Native Subject output budget.');
  });
  child.stdout.on('data', (chunk: Buffer) => {
    if (fault) return;
    bytes += chunk.length;
    buffer = Buffer.concat([buffer, chunk]);
    if (bytes > 2 * 1024 ** 2 || buffer.length > 512000)
      return fail('Native Subject output budget.');
    let newline: number;
    while ((newline = buffer.indexOf(10)) >= 0) {
      const line = buffer.subarray(0, newline);
      buffer = buffer.subarray(newline + 1);
      if (!waiting) return fail('Unsolicited native response.');
      try {
        const response = JSON.parse(
          new TextDecoder('utf8', { fatal: true }).decode(line),
        ) as RpcResponse;
        if (response.id !== waiting.id) throw Error();
        const request = waiting;
        waiting = undefined;
        request.signal.removeEventListener('abort', request.abort);
        request.resolve(response);
      } catch {
        fail('Malformed or uncorrelated native response.');
      }
    }
  });
  return {
    transport(request, signal) {
      if (fault) return Promise.reject(fault);
      if (waiting || signal.aborted)
        return Promise.reject(Error('Concurrent or cancelled Subject request.'));
      const data = JSON.stringify(request) + '\n';
      if (Buffer.byteLength(data) > 256000) return Promise.reject(Error('Subject request budget.'));
      if (request.method === 'subject.close') closing = true;
      return new Promise((resolve, reject) => {
        const abort = () => fail('Subject request cancelled.');
        waiting = { id: request.id, resolve, reject, signal, abort };
        signal.addEventListener('abort', abort, { once: true });
        child.stdin.write(data);
      });
    },
    async finish() {
      child.stdin.end();
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([
        exited,
        new Promise<void>((resolve) => {
          timer = setTimeout(() => {
            child.kill('SIGKILL');
            resolve();
          }, 5000);
        }),
      ]);
      clearTimeout(timer);
      if (!ended || code !== 0 || fault || buffer.length)
        throw fault ?? Error('Native process cleanup unconfirmed.');
      return {
        processExit: code,
        cleanup: 'native-process-exited',
        containers: 0,
        containerCleanup: 'not-attested',
      };
    },
  };
}
