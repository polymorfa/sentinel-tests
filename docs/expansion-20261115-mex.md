# MEX, GraphQL and IQ expansion suites

Eleven TypeScript suites, 583 tests, check how a client builds `w:mex` requests and handles IQ and GraphQL responses. The assertions and expected values live in the contract files. An adapter only receives operation inputs and returns what its implementation actually did.

The contracts are in `contracts/expansion-20261115/mex/`, with one metadata file per suite in `metadata/expansion-20261115/mex/` and the family summary in `metadata/expansion-20261115/mex/coverage.json`.

## Run them against your library

Supply an adapter module that exports `createContractTransport()`. See [the shared contract CLI guide](shared-contract-cli.md) for adapter setup and result fields.

```sh
bun scripts/conformance.ts --module ./adapters/my-library.ts \
  --suites wa.mex-x.variables-json,wa.mex-x.iq-structure --receipts ./private-receipts
```

Declare only the operations you implement. Anything else comes back as `binding-unavailable` and stays a visible gap. Throw `BindingUnavailable` with a short reason for an input domain your library cannot express.

## Suites and operations

| Suite                       | Tests | Operation                                                             | What it checks                                                                                                                                                                                                       |
| --------------------------- | ----- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wa.mex-x.fatal-select`     | 116   | `wa.graphql.mex-fatal-error.select@1`                                 | Which GraphQL error a client treats as fatal: summary first, then the first non-null `error_code`, else `errors[0]` gets 500. Covers null codes, short-circuit order, primitive extensions and non-array containers. |
| `wa.mex-x.iq-error`         | 85    | `wa.graphql.caller-iq-response@1`                                     | IQ `<error>` attributes. `code` and `backoff` follow radix-10 `parseInt`: whitespace, signs, trailing text, non-ASCII digits. `text` and `type` default to `""`.                                                     |
| `wa.mex-x.result-utf8`      | 83    | `wa.graphql.caller-parser@1`                                          | `<result>` bytes decode as WHATWG UTF-8 with replacement and one leading BOM removed. Covers all 256 single bytes and the lead/continuation boundaries.                                                              |
| `wa.mex-x.payload-validate` | 32    | `wa.graphql.caller-response@1`                                        | Any non-null `data` is accepted unchanged. Arrays and missing or null `data` reject.                                                                                                                                 |
| `wa.mex-x.variables-json`   | 44    | `wa.graphql.caller-request@1`                                         | The `<query>` body is UTF-8 `JSON.stringify({variables})`: all ASCII escapes, non-ASCII literals, numbers, roots and key order.                                                                                      |
| `wa.mex-x.request-typed`    | 32    | `wa.mex.request@1`                                                    | Typed variables: `undefined`, NaN, infinities, `-0`, BigInt and lone surrogates. Also `query_id` presence and the IQ envelope.                                                                                       |
| `wa.mex-x.native-client`    | 64    | `wa.mex.backoff-ms@1`, `wa.mex.request-kind@1`, `wa.iq.id-sequence@1` | `backoff_sec` to milliseconds, the Relay `Request` document rule across all 30 kind/default pairs, and the IQ id prefix/counter.                                                                                     |
| `wa.mex-x.response-outcome` | 62    | `wa.mex.response-outcome@1`                                           | The caller's final result for a send failure, an IQ error or a result body. Any non-empty `errors` array is fatal even when `data` is present. Covers status codes, messages, backoff and retryable passthrough.     |
| `wa.mex-x.iq-structure`     | 22    | `wa.iq.response-structure@1`                                          | Only the first child decides the error path. The parser takes the first direct `<result>`. The IQ `type` attribute is ignored.                                                                                       |
| `wa.mex-x.service-request`  | 27    | `wa.mex.service-request@1`                                            | Ten service requests from revision 1054085650, with their persisted query IDs and argument mappings, plus URL validity for link previews.                                                                            |
| `wa.mex-x.retry-backoff`    | 16    | `wa.mex.retry-backoff@1`                                              | The newsletter retry wrapper retries only 429/500 status errors, at most three times, at 1, 2 and 4 seconds.                                                                                                         |

The first five suites reuse operations that Sentinel's admitted historical WhatsApp caller adapter already implements. The other six need new operations. Each contract file starts with its input and output grammar.

## Values your adapter returns

- Use `{$type:'bytes', base64}` for byte bodies, except where an operation's grammar asks for a byte array.
- Leave a key out when your implementation produces no value or `undefined`. Return `null` only for an actual null. The contracts read a missing key as `{$type:'absent'}`, which is different from `null`.
- The `wa.graphql.*` caller operations encode NaN as `{kind:'NaN'}`. The `wa.mex.*` and `wa.iq.*` operations use `{$type:'float64', value:'nan'|'infinity'|'-infinity'|'-0'}`.
- Report the result your library really produced. If it does not reject where WhatsApp does, or uses a different status code, the test fails, and that failure is the information we want. Do not adjust an observation to make a test pass.

## How the expected values were derived

Each expected value comes from one of three places: a literal answer from a specification (ECMA-262 `parseInt`, `JSON.stringify` and `Number::toString`, WHATWG UTF-8 and URL), an explicit decision table, or a stated characterization of WhatsApp revisions 1052834804 and 1054085650. A test suite in this repository runs every contract against an independent reference model built on engine primitives and against 20 named mutations of it. All 583 tests pass on the reference, and every mutation is caught. That shows the contracts agree with themselves and are sensitive to the stated semantics. It says nothing about WhatsApp or any library.

## Limits

Passing a suite does not show that the server accepts a request, that a persisted query ID is still valid, that the gate configuration is complete, or that the whole client or library is compliant. Persisted IDs are tied to a source revision; when WhatsApp changes one, the service-request test fails by design and needs a new versioned expectation. The coverage file lists what has not been run yet and what remains untested.
