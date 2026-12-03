// Authored reference model for the MEX expansion operations (kind: authored-fixture).
// It implements the stated semantics with engine primitives (parseInt, JSON, TextDecoder, URL),
// independently of the contract oracles, which use literal answers and spec transcriptions.
// It is a control subject: passing it qualifies the contracts, never WhatsApp or a library.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Binding, Observation } from '../../../support/conformance/protocol.ts';
import type { Value } from '../../../support/conformance/values.ts';

export const referenceOperations = [
  'wa.graphql.mex-fatal-error.select@1',
  'wa.graphql.caller-iq-response@1',
  'wa.graphql.caller-parser@1',
  'wa.graphql.caller-response@1',
  'wa.graphql.caller-request@1',
  'wa.mex.request@1',
  'wa.mex.backoff-ms@1',
  'wa.mex.request-kind@1',
  'wa.iq.id-sequence@1',
  'wa.mex.response-outcome@1',
  'wa.iq.response-structure@1',
  'wa.mex.service-request@1',
  'wa.mex.retry-backoff@1',
] as const;
/** Named semantic mutations; each must be killed by at least one contract test. */
export const referenceMutations = [
  'fatal-coded-before-summary',
  'fatal-truthy-code',
  'fatal-no-fallback-write',
  'iq-number-coercion',
  'iq-error-child-anywhere',
  'utf8-keep-bom',
  'payload-accept-null-data',
  'payload-array-as-missing',
  'json-sorted-keys',
  'json-escape-non-ascii',
  'typed-undefined-as-null',
  'backoff-includes-zero',
  'request-kind-outer-first',
  'id-counter-from-zero',
  'outcome-partial-data-kept',
  'outcome-retryable-coerced',
  'service-stale-query-id',
  'url-lenient',
  'retry-four-retries',
  'retry-other-errors',
] as const;
export type ReferenceMutation = (typeof referenceMutations)[number];

class OperationError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}
const decoder = () => new TextDecoder('utf-8');
// Non-finite and negative-zero numbers use the observation encodings of each operation family.
const nanKind = (n: number): Value =>
  Number.isNaN(n) ? { kind: 'NaN' } : Number.isFinite(n) ? n : { kind: String(n) };
const nanTag = (n: number): Value =>
  Number.isNaN(n)
    ? { $type: 'float64', value: 'nan' }
    : !Number.isFinite(n)
      ? { $type: 'float64', value: n > 0 ? 'infinity' : '-infinity' }
      : Object.is(n, -0)
        ? { $type: 'float64', value: '-0' }
        : n;
const b64 = (bytes: Uint8Array): Value => ({
  $type: 'bytes',
  base64: Buffer.from(bytes).toString('base64'),
});
const fromB64 = (value: Value): Uint8Array => {
  const v = value as { $type?: string; base64?: string };
  if (!v || v.$type !== 'bytes' || typeof v.base64 !== 'string') throw new TypeError('bytes');
  return new Uint8Array(Buffer.from(v.base64, 'base64'));
};
const record = (v: unknown): v is Record<string, Value> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const documents: Record<string, string> = {
  catalog: '30445081048424116',
  product: '9660926520672123',
  collections: '9430970660362540',
};
/** Typed value decoding for the wa.mex.* operations. */
function typed(value: Value, mutation?: ReferenceMutation): unknown {
  if (Array.isArray(value)) return value.map((v) => typed(v, mutation));
  if (!record(value)) return value;
  const keys = Object.keys(value);
  if (keys.length === 1 && keys[0] === '$utf16' && Array.isArray(value.$utf16))
    return String.fromCharCode(...(value.$utf16 as number[]));
  if (value.$type === 'absent') return mutation === 'typed-undefined-as-null' ? null : undefined;
  if (value.$type === 'int64') return BigInt(value.decimal as string);
  if (value.$type === 'float64')
    return { nan: NaN, infinity: Infinity, '-infinity': -Infinity, '-0': -0 }[
      value.value as string
    ];
  const out: Record<string, unknown> = {};
  for (const k of keys) out[k] = typed(value[k]!, mutation);
  return out;
}
function stringify(value: unknown, mutation?: ReferenceMutation): string {
  let text = JSON.stringify(
    value,
    mutation === 'json-sorted-keys'
      ? (_k, v) =>
          v && typeof v === 'object' && !Array.isArray(v)
            ? Object.fromEntries(
                Object.keys(v)
                  .sort()
                  .map((k) => [k, v[k]]),
              )
            : v
      : undefined,
  );
  if (mutation === 'json-escape-non-ascii' && text !== undefined)
    text = text.replace(
      /[\u0080-￿]/g,
      (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'),
    );
  return text;
}
function selectFatal(errors: any, mutation?: ReferenceMutation) {
  if (errors == null || errors.length === 0) return null;
  if (typeof errors.find !== 'function') throw new OperationError('NATIVE_INPUT_ERROR', 'find');
  const ext = (e: any) => {
    if (e === null || e === undefined) throw new OperationError('NATIVE_INPUT_ERROR', 'element');
    return e.extensions == null ? undefined : e.extensions;
  };
  const isSummary = (e: any) => ext(e)?.is_summary === true;
  const isCoded = (e: any) =>
    mutation === 'fatal-truthy-code' ? !!ext(e)?.error_code : ext(e)?.error_code != null;
  const first =
    mutation === 'fatal-coded-before-summary'
      ? (errors.find(isCoded) ?? errors.find(isSummary))
      : (errors.find(isSummary) ?? errors.find(isCoded));
  if (first !== undefined) return first;
  const head = errors[0];
  if (head?.extensions === null || head?.extensions === undefined)
    throw new OperationError('NATIVE_INPUT_ERROR', 'fallback');
  // The characterized selector runs in sloppy mode: primitive extensions ignore the write.
  if (typeof head.extensions === 'object' && mutation !== 'fatal-no-fallback-write')
    head.extensions.error_code = 500;
  return head;
}
type RefNode = {
  tag: string;
  attrs: Record<string, string>;
  content: Uint8Array | RefNode[] | null;
};
const toNode = (v: Value): RefNode => {
  const n = v as Record<string, Value>;
  const c = n.content;
  return {
    tag: n.tag as string,
    attrs: (n.attrs ?? {}) as Record<string, string>,
    content: c === null || c === undefined ? null : Array.isArray(c) ? c.map(toNode) : fromB64(c),
  };
};
class ParseFailure extends Error {}
function mexParser(stanza: RefNode, mutation?: ReferenceMutation): string {
  const fail = (tag: string, reason: string): never => {
    throw new ParseFailure(`XmppParsingFailure: mexParser: expected <${tag}> ${reason}`);
  };
  const children = Array.isArray(stanza.content) ? stanza.content : null;
  const result = children?.find((c) => c.tag === 'result');
  if (!result) return fail(stanza.tag, 'to have child <result>');
  if (Array.isArray(result.content))
    return fail('result', 'to have binary content, but has children instead');
  if (result.content === null) return fail('result', 'to have content');
  return decode(result.content, mutation);
}
const decode = (bytes: Uint8Array, mutation?: ReferenceMutation) =>
  mutation === 'utf8-keep-bom'
    ? new TextDecoder('utf-8', { ignoreBOM: true }).decode(bytes)
    : decoder().decode(bytes);
const int = (v: string | undefined, mutation?: ReferenceMutation) =>
  mutation === 'iq-number-coercion' ? Number(v) : parseInt(String(v), 10);
function parseIq(stanza: RefNode, mutation?: ReferenceMutation) {
  const children = Array.isArray(stanza.content) ? stanza.content : null;
  const error =
    mutation === 'iq-error-child-anywhere'
      ? children?.find((c) => c.tag === 'error')
      : children?.[0]?.tag === 'error'
        ? children[0]
        : undefined;
  if (error) {
    const a = error.attrs;
    return {
      success: false as const,
      code: int(a.code, mutation),
      text: a.text || '',
      type: a.type || '',
      backoff: int(a.backoff, mutation),
    };
  }
  return { success: true as const, result: mexParser(stanza, mutation) };
}
function validate(response: any, mutation?: ReferenceMutation) {
  if (response.data != null || (mutation === 'payload-accept-null-data' && response.data === null))
    return { data: response.data };
  if (Array.isArray(response) && mutation !== 'payload-array-as-missing')
    throw Object.assign(new Error('mex response is an array'), { payload: true });
  throw Object.assign(new Error('data is missing in mex response'), { payload: true });
}
const backoffMs = (e: unknown, mutation?: ReferenceMutation) =>
  e != null &&
  typeof e === 'number' &&
  Number.isFinite(e) &&
  (mutation === 'backoff-includes-zero' ? e >= 0 : e > 0)
    ? e * 1000
    : null;
function requestKind(document: any, mutation?: ReferenceMutation): Value {
  const pick =
    mutation === 'request-kind-outer-first'
      ? document.kind === 'Request'
        ? document
        : document.default != null && document.default.kind === 'Request'
          ? document.default
          : null
      : document.kind === 'Request' && document.default == null
        ? document
        : document.default != null && document.default.kind === 'Request'
          ? document.default
          : null;
  if (pick) return { status: 'request', name: pick.params.name };
  const kind = document.default != null ? document.default.kind : document.kind;
  return {
    status: 'rejected',
    message: `operation kind ${JSON.stringify(kind) ?? ''} is not 'Request'`,
  };
}
function outcome(input: Record<string, Value>, mutation?: ReferenceMutation): Value {
  const op = input.operationName as string;
  const t = input.transport as Record<string, Value>;
  const statusError = (status: number, message: string): Value => ({
    outcome: 'error',
    class: 'ServerStatusCodeError',
    status: nanTag(status),
    message,
  });
  if (t.kind === 'send-failure') return statusError(500, 'MexIqError: ' + t.message);
  if (t.kind === 'iq-error') {
    const a = (t.attrs ?? {}) as Record<string, string>;
    return statusError(int(a.code, mutation), 'MexIqError: ' + (a.text || ''));
  }
  let parsed: any;
  try {
    parsed = JSON.parse(decode(fromB64(t.body!), mutation));
  } catch {
    return { outcome: 'error', class: 'MexPayloadParsingError' };
  }
  try {
    void (parsed.data != null);
    if (parsed.errors != null)
      parsed.errors.filter(
        (e: any) => (e.extensions == null ? undefined : e.extensions.error_code) != null,
      );
    const fatal = selectFatal(parsed.errors);
    if (fatal) {
      if (mutation === 'outcome-partial-data-kept' && parsed.data != null)
        return { outcome: 'data', data: parsed.data };
      const ext = fatal.extensions;
      const retryable =
        mutation === 'outcome-retryable-coerced' ? Boolean(ext.is_retryable) : ext.is_retryable;
      return {
        outcome: 'error',
        class: 'MexServerStatusCodeError',
        status: nanTag(Number(ext.error_code)),
        message: `MexFatalExtensionError: ${op}: ${fatal.message}`,
        backoffMs: backoffMs(ext.backoff_sec),
        ...(retryable === undefined ? {} : { retryable }),
      };
    }
    return { outcome: 'data', data: validate(parsed).data };
  } catch (error) {
    if ((error as { payload?: boolean }).payload)
      return { outcome: 'error', class: 'MexPayloadParsingError' };
    return { outcome: 'error', class: 'TypeError' };
  }
}
const services: Record<string, [string, (args: unknown[]) => unknown]> = {
  'newsletter.join': ['24404358912487870', ([id]) => ({ newsletter_id: id })],
  'newsletter.leave': ['9767147403369991', ([id]) => ({ newsletter_id: id })],
  'newsletter.delete': ['30062808666639665', ([id]) => ({ newsletter_id: id })],
  'newsletter.admin-info': ['26278439461859188', ([id]) => ({ newsletter_id: id })],
  'group.invite-code': [
    '29247029834912157',
    ([id]) => ({ id: String(id), query_context: 'INVITE_CODE' }),
  ],
  'group.is-internal': ['34119218944390847', ([id]) => ({ id })],
  'growth.create-invite-code': [
    '28250338504572715',
    ([receiver, entry_point, server_send_sms]) => ({
      input: { receiver, entry_point, server_send_sms },
    }),
  ],
  'newsletter.link-preview': ['9101130456653613', ([url]) => ({ input: { url } })],
  'privacy.list': [
    '26806428515612550',
    ([e]: any[]) => ({
      input: {
        query_input: [
          {
            jid: e.jid,
            privacy_contact_list_type: { dhash: e.dhash, category: e.category, type: e.type },
          },
        ],
      },
    }),
  ],
  'username.get': ['25347099718279209', () => ({})],
};
function serviceRequest(input: Record<string, Value>, mutation?: ReferenceMutation): Value {
  const entry = services[input.service as string];
  if (!entry) throw new OperationError('UNKNOWN_SERVICE', String(input.service));
  const args = ((input.args ?? []) as Value[]).map((a) => typed(a));
  if (input.service === 'newsletter.link-preview' && mutation !== 'url-lenient') {
    try {
      new URL(args[0] as string);
    } catch {
      return { requested: false, returned: null };
    }
  }
  const queryId =
    mutation === 'service-stale-query-id' && input.service === 'newsletter.join'
      ? '0000000000000000'
      : entry[0];
  return {
    requested: true,
    queryId,
    body: b64(new TextEncoder().encode(stringify({ variables: entry[1](args) }))),
  };
}
function retry(input: Record<string, Value>, mutation?: ReferenceMutation): Value {
  const outcomes = input.outcomes as Record<string, Value>[];
  const codes = (input.retryableErrorCodes as number[] | undefined) ?? [429, 500];
  const limit = mutation === 'retry-four-retries' ? 4 : 3;
  const delaysMs: number[] = [];
  for (let n = 0; ; n++) {
    const o = outcomes[n];
    if (!o) throw new OperationError('OUTCOMES_EXHAUSTED', 'adapter outcome list exhausted');
    if (o.kind === 'ok')
      return { attempts: n + 1, final: { kind: 'ok', value: o.value! }, delaysMs };
    const retryable =
      (o.kind === 'status' && codes.includes(o.status as number)) ||
      (mutation === 'retry-other-errors' && o.kind === 'other-error');
    if (retryable && n < limit) {
      delaysMs.push(1000 * 2 ** n);
      continue;
    }
    return {
      attempts: n + 1,
      final:
        o.kind === 'status'
          ? { kind: 'error', class: o.class!, status: o.status! }
          : { kind: 'error', class: 'TypeError' },
      delaysMs,
    };
  }
}
function invoke(
  operation: string,
  input: Record<string, Value>,
  mutation?: ReferenceMutation,
  state = { id: 0 },
): Value {
  switch (operation) {
    case 'wa.graphql.mex-fatal-error.select@1': {
      const errors = structuredClone(input.errors) as any;
      const selected = selectFatal(errors, mutation);
      return {
        selectedIndex: selected == null ? null : errors.indexOf(selected),
        errors: errors === undefined ? { $type: 'absent' } : errors,
      };
    }
    case 'wa.graphql.caller-iq-response@1': {
      const stanza: RefNode =
        input.responseKind === 'error'
          ? {
              tag: 'iq',
              attrs: {},
              content: [
                {
                  tag: 'error',
                  attrs: (input.errorAttrs ?? {}) as Record<string, string>,
                  content: null,
                },
              ],
            }
          : {
              tag: 'iq',
              attrs: {},
              content: [
                {
                  tag: 'result',
                  attrs: {},
                  content: new Uint8Array((input.responseBytes ?? []) as number[]),
                },
              ],
            };
      const r = parseIq(stanza, mutation);
      return r.success
        ? { status: 'ok', result: r.result }
        : {
            status: 'error',
            code: nanKind(r.code),
            text: r.text,
            type: r.type,
            backoff: nanKind(r.backoff),
          };
    }
    case 'wa.graphql.caller-parser@1': {
      const responses = (input.responses ?? [input]) as Record<string, Value>[];
      return {
        results: responses.map((r): Value => {
          if (r.responseKind === 'missing-result')
            return {
              status: 'rejected',
              name: 'XmppParsingFailure',
              parser: 'mexParser',
              reason: 'expected <iq> to have child <result>',
            };
          return {
            status: 'ok',
            text: decode(new Uint8Array((r.responseBytes ?? []) as number[]), mutation),
          };
        }),
        request: { tag: 'iq' },
      };
    }
    case 'wa.graphql.caller-response@1':
      try {
        return { status: 'ok', data: validate(input.response, mutation).data as Value };
      } catch (error) {
        return {
          status: 'rejected',
          name: 'MexPayloadParsingError',
          detail: (error as Error).message,
        };
      }
    case 'wa.graphql.caller-request@1': {
      const text = stringify(
        input.variablesPresent === false ? {} : { variables: input.variables },
        mutation,
      );
      return {
        tag: 'iq',
        attrs: { id: `${++state.id}.1-1`, to: 's.whatsapp.net', type: 'get', xmlns: 'w:mex' },
        query: {
          tag: 'query',
          attrs: { query_id: documents[(input.document as string) ?? 'catalog']! },
          bytes: Array.from(new TextEncoder().encode(text)),
        },
      };
    }
    case 'wa.mex.request@1': {
      if (input.queryId === null || input.queryId === undefined)
        throw new OperationError('NULL_QUERY_ID', 'Got unexpected null or undefined');
      let text: string;
      try {
        text = stringify(
          Object.hasOwn(input, 'variables')
            ? { variables: typed(input.variables!, mutation) }
            : { variables: undefined },
          mutation,
        );
      } catch (error) {
        throw new OperationError('TYPE_ERROR', (error as Error).message);
      }
      return {
        tag: 'iq',
        attrs: { id: '1.1-1', to: 's.whatsapp.net', type: 'get', xmlns: 'w:mex' },
        children: [
          {
            tag: 'query',
            attrs: { query_id: input.queryId },
            body: b64(new TextEncoder().encode(text)),
          },
        ],
      };
    }
    case 'wa.mex.backoff-ms@1': {
      const ms = backoffMs(
        Object.hasOwn(input, 'backoffSec') ? typed(input.backoffSec!) : undefined,
        mutation,
      );
      return { backoffMs: ms === null ? null : nanTag(ms) };
    }
    case 'wa.mex.request-kind@1':
      return requestKind(input.document, mutation);
    case 'wa.iq.id-sequence@1': {
      const start = mutation === 'id-counter-from-zero' ? 0 : 1;
      return {
        ids: Array.from({ length: input.count as number }, (_, i) => `12345.678-${start + i}`),
      };
    }
    case 'wa.mex.response-outcome@1':
      return outcome(input, mutation);
    case 'wa.iq.response-structure@1':
      try {
        const r = parseIq(toNode(input.stanza!), mutation);
        return r.success
          ? { success: true, result: r.result }
          : {
              success: false,
              code: nanTag(r.code),
              text: r.text,
              type: r.type,
              backoff: nanTag(r.backoff),
            };
      } catch (error) {
        if (error instanceof ParseFailure)
          return { success: 'parse-error', message: error.message };
        throw error;
      }
    case 'wa.mex.service-request@1':
      return serviceRequest(input, mutation);
    case 'wa.mex.retry-backoff@1':
      return retry(input, mutation);
  }
  throw new OperationError('UNSUPPORTED', operation);
}
const moduleSha256 = createHash('sha256')
  .update(readFileSync(new URL(import.meta.url)))
  .digest('hex');
/** One binding per connection; ids continue across invocations within that binding only. */
export function referenceBinding(mutation?: ReferenceMutation): Binding {
  const state = { id: 0 };
  return {
    target: {
      id: mutation ? `mex-reference-mutant:${mutation}` : 'mex-reference-model',
      kind: 'authored-fixture',
      pin: 'mex-expansion-20261115-reference@1',
      bindingSha256: createHash('sha256')
        .update(moduleSha256 + ':' + (mutation ?? 'none'))
        .digest('hex'),
      operations: [...referenceOperations],
      limitations: [
        'Authored control model using engine primitives; it qualifies contract oracles, not WhatsApp or any library.',
        ...(mutation ? [`Synthetic semantic mutation: ${mutation}`] : []),
      ],
    },
    async invoke(operation, input): Promise<Observation> {
      try {
        return {
          value: invoke(operation, input as Record<string, Value>, mutation, state),
          evidence: { kind: 'authored-reference-model', mutation: mutation ?? null },
        };
      } catch (error) {
        if (error instanceof OperationError)
          return {
            error: { code: error.code, message: error.message },
            evidence: { kind: 'authored-reference-model' },
          };
        if (error instanceof TypeError || error instanceof SyntaxError)
          return {
            error: { code: 'NATIVE_INPUT_ERROR', message: error.message },
            evidence: { kind: 'authored-reference-model' },
          };
        throw error;
      }
    },
  };
}
