# History sync expansion v1

The executable contract contains 34 config selections, 26 original parser/end-state selections, 54 Baileys application selections and one date-boundary assertion family repeated across 24 synthetic contexts. A separate omitted-capability assertion family spans six schema/force contexts and 18 presence probes. These are authored tests. No WhatsApp or library execution is qualified by this handoff.

The CLI registers the contract factories from `contracts/expansion-20261115/history/history.contract.ts`. The manifests in `metadata/expansion-20261115/history/contracts.json` bind their source bytes and ordered case IDs.

The planned 509 operation calls include 81 absent/false/true assignments in each config direction, six uint32 fields at 13 boundaries in each direction, repeated channel order and Unicode, 36 parser context/type/presence combinations, all six end-of-history enum states and six permutations of three library messages. Generated library traces contain 580 synthetic message records at the declared lengths and seed. Input probes, records and context repetitions are separate counts; none is an executed original case.

Config operations `wa.history.config.encode@1` and `wa.history.config.decode@1` admit only the fields listed in the contract. They preserve explicit false and zero. Decoding projects own presence and omits empty repeated defaults. Protobuf encoder field order is an implementation characterization, not a canonical protobuf rule. Notification parsing accepts native object-shaped data, projects the matched metadata and verifies retained base fields and notification identity. It does not itself decode a network envelope. Portable bytes use canonical base64; native undefined uses the Subject absent tag. Null, zero and missing fields remain distinct.

`library.baileys.history.process@1` invokes native `processHistoryMessage`. Tests characterize conversion for initial/recent/full/on-demand histories, name precedence, mappings, outgoing receipt fallback, business verified names, progress, ordering and duplicate retention. `extract@1` invokes `getHistoryMsg`, including ephemeral/view-once wrappers. `replay@1` calls the real converter twice on the same mutable input and once on a fresh copy. Its expected message counts are 2, 1 and 2 because conversion retains one message in the chat object. This is a library application boundary, not persistence or transport recovery.

The canonical library input is Baileys commit `81345beb67ca3fb0eb79a2c20cd4ac24da517929`, `src/Utils/history.ts:49-174`. Captured WhatsApp revision `1054085650` supplies the original history roots. Source identities distinguish readable hashes from raw factory hashes in `source-identities.json`. This archive identity makes no claim about the current rollout. No vendor source bytes are distributed here.

Run authored controls with Bun 1.4.4:

```sh
bun install --frozen-lockfile
bun check --no-script
bun lint
bun test tests/expansion-20261115-history.test.ts
bun run validate
bun fmt --no-script --check contracts/expansion-20261115/history tests/expansion-20261115-history.test.ts metadata/expansion-20261115/history fixtures/expansion-20261115/history docs/expansion-20261115-history.md
```

Choose a suite with `bun scripts/conformance.ts --list` and run it with an adapter that implements its operations.

```sh
bun scripts/conformance.ts --module ADMITTED_ADAPTER_TS --suites wa.history.config-v1,library.baileys.history-application-v1 --receipts RETAINED_PRIVATE_DIRECTORY
```

The controls check arithmetic, deliberately wrong observations and infrastructure failures.

The coverage metadata describes the selected inputs. The modeled date contexts cover a bounded Boolean/day domain.

`wa.history.omitted-config@1` invokes the original capability mutator under a fixed admitted schema/provider context. Its six modeled contexts use schema versions 215, 216 and -1 with force false/true, each with absent/false/true existing capability presence. This characterizes advertisement mutation, including retained true when advertisement is disabled; it does not establish both local tables, server assignments or gate-sensitive FULL notification omission.
