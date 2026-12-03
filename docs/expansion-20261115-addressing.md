# Identity, contacts, privacy and presence contracts

`contracts/expansion-20261115/addressing/identity.contract.ts` holds two shared Subject v2 suites. The file has no imports. Sentinel's fixed catalog mirrors it byte for byte (SHA-256 `d662268f323d20246422f4b3c6aef618df32863a36bc69ccc3988cbc6b9adf14`).

| Suite                               | Tests | Probes | Operations                                                                                                                                                          |
| ----------------------------------- | ----: | -----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wa.identity.wid-v1`                |   146 | 10,149 | `wid-parse`, `wid-canonical`, `user-normalize`, `same-account`, `classify`, `jid-encode`, `jid-validate`, `wid-intern`, `log-string`, `log-redact`, `msg-key-parse` |
| `wa.identity.presence-chatstate-v1` |    43 |  4,648 | `wa.chatstate.parse`, `wa.chatstate.build`, `wa.presence.parse`, `wa.presence.build`                                                                                |

Identity operation names carry the `wa.identity.` prefix and every operation is version `@1`.

## Where the expected values come from

Every expectation is fixed before any target runs:

- 34 literal known-answer tests, hand-derived from the cited WhatsApp Web lines.
- 47 source-characterization tests. They pin WhatsApp Web policy that libraries may legitimately differ on: the `c.us` alias, `msgr` parsing to `lid`, device 99 routing to `hosted`, inherited cache keys, log-masking formulas and unredacted domains.
- 108 generated tests. Their expectations come from an exported model written from the same source text. The generators are fixed: exhaustive device strings up to two digits on ten servers, user lengths 0–22, agent/device products, six xorshift fuzz seeds, the full product of presence attributes (3,360 frames in 14 shards) and of chatstate attributes (1,120 frames in 5 shards), outgoing recipient conversions, and all eight synthetic gate assignments.

Incoming stanzas are written with an authored byte grammar: raw strings, `JID_PAIR`, `AD_JID` and `LIST_8`. No token dictionary is used. Outgoing builders are compared as node projections, plus a native encode/decode roundtrip for canonical inputs.

`tests/expansion-20261115-addressing.test.ts` checks that every literal row agrees with the model. It runs an authored green control through the real runner and confirms that each of 13 named mutations fails its declared tests. It also covers the distinctions between null, absent and zero, and shows that unsupported or undeclared operations stay `binding-unavailable` while crashes stay `execution-error`. None of this is WhatsApp or library evidence.

## Run it against an implementation

Choose a suite with `bun scripts/conformance.ts --list` and run it with an adapter that implements its operations. Report rejected operations as `{status:'operation-error', value:null}`. Preserve missing fields, null and tagged numerical values in the observation.

The same-account and log-string inputs carry `syntheticGateAssignment`. An original-client adapter injects those values through the providers' own `add()`. An injected value is not an observed server assignment. Libraries without gates ignore the field and record that they did.

## Limits

- Inputs are bounded, single-line synthetic strings, never real accounts or phone numbers. No PN-to-LID mapping, contact database, privacy-setting persistence, block-list RPC, subscription delivery or server acceptance is exercised.
- Log-string expectations follow the 1054085650 knob formula. At 1051908825 only gkx 26258 is read, so some synthetic assignments are expected to fail there; those failures are revision signals, not regressions.
- The static gate inventories are incomplete module-closure supersets, so no exhaustive configuration claim is made. Passing rows cover their exact inputs only. They are not formal, security or whole-library proofs.

Metadata, including source pins, inventory summaries and the coverage backlog, lives in `metadata/expansion-20261115/addressing/`.
