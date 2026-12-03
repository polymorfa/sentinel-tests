# Protobuf scalar and schema contract

`wa.protobuf.schema-scalars-expansion-v1` adds 136 executable cells for 45 obligation groups. There are 1,293 generated input/known-wire pairs across 25 groups. Transport shards and encode/decode direction are counted separately from distinct obligations. Authored cases have no original or library execution credit yet.

The ordinary TypeScript contract tests signed fixed32/fixed64, signed int64 two's-complement varints, uint32 boundaries, IEEE float/double bytes, UTF-8 and high field tags, optional presence, repeated bytes/strings/messages, closed enums, unknown fields, malformed input, recovery/replay and independently anchored round trips. It covers selected fields in EphemeralSetting, Money, Location, Contact, PollVote, Reaction, SyncAction and attestation schemas. All 32 presence assignments for five required Signature fields are checked by encode/decode/validation. Missing, null, zero and empty bytes stay distinct inputs.

Run the authored oracle, mutation and runner controls:

```sh
bun check --no-script tests/expansion-20261115-protobuf.test.ts
bun test tests/expansion-20261115-protobuf.test.ts
bun run validate
```

The contract factory is `protobufExpansionSuite({contractTest,bytes})` in `contracts/expansion-20261115/protobuf/schema-scalars-v1.contract.ts`. Metadata in `metadata/expansion-20261115/protobuf/schema-scalars-v1.json` binds the complete ordered selection and assertion hash. Literal anchors supplement the arithmetic oracle. The fixture-table green control and output mutants establish runner/assertion behavior only.

Observation adapters implement three Subject-v2 operations. Each input is `{cases:[...]}`, with at most 32 entries per transport batch. Every generated probe is included across deterministic shards.

| Operation                       | Case                  | Result per case                            |
| ------------------------------- | --------------------- | ------------------------------------------ |
| `wa.protobuf.schema-encode@1`   | `{schema,message}`    | `{wire:bytes}` or native `{rejected:true}` |
| `wa.protobuf.schema-decode@1`   | `{schema,wire:bytes}` | `{message}` or native `{rejected:true}`    |
| `wa.protobuf.schema-validate@1` | `{schema,message}`    | `{valid:boolean}`                          |

Results are ordered arrays. Bytes use `{$type:'bytes',base64:'...'}` and 64-bit fields use exact decimal strings. Optional absent properties stay absent, null stays null and explicit zero stays present. Native undefined is an execution error. Selected repeated fields project empty arrays. Original decoding already checks required fields; a higher-level caller may apply additional policy. Baileys `verify(fromObject(...))` is a separate validation policy, and disagreements remain visible. Hatch schemas can be explicitly unsupported. Errors from providers, loaders, transport, cleanup or unknown sites cannot masquerade as malformed-input rejections.

Run the registered scalar suite with a compatible adapter.

```sh
bun scripts/conformance.ts --module ./adapters/admitted-protobuf.ts --suites wa.protobuf.schema-scalars-expansion-v1 --receipts ./private-receipts
```

Source identities describe captured archives, not today's live release. The codec AST inventory finds knob2451 and knob7544 with an unresolved provider dependency. Four Boolean model contexts are planned, but raw provider domains, alternate definitions, caller/bootstrap/worker closure and resolver update histories remain unqualified. No SINT field was found in the searched WA schema set, so zigzag remains unbound. Packed numeric fields belong to the separate existing message suite. Unknown retention, nonfinite floats, general recursion/resource limits, cross-version runtime migration and full caller/server behavior remain explicit gaps.
