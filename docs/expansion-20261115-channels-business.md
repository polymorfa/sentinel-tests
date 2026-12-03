# Status, channels and business contracts, version 1

Seven executable Subject v2 suites define 303 case IDs and 1,020 assertion/input probes. There are 991 distinct operation/input pairs; repeated inputs include recovery calls and the same status-mention inputs under two required provider models. These are authored obligations. Original WhatsApp and Baileys executions remain pending admitted isolation, dependency/provider closure and shared catalog integration.

| Suite ID                                  | Cases | Probes |
| ----------------------------------------- | ----: | -----: |
| `wa.expansion.channels-v1`                |    55 |    294 |
| `wa.expansion.catalog-v1`                 |   121 |    422 |
| `wa.expansion.orders-v1`                  |    54 |    214 |
| `wa.expansion.broadcast-v1`               |    42 |     49 |
| `library.baileys.expansion.business-v1`   |    17 |     19 |
| `wa.expansion.status-mention-enabled-v1`  |     7 |     11 |
| `wa.expansion.status-mention-disabled-v1` |     7 |     11 |

The contract file contains the assertions, generators and expected values. Adapters receive operation names and synthetic inputs only. Public metadata retains the complete ordered case IDs and the contract hash. The matching private contract must have identical bytes. Assertion changes after admission require a new version.

The channel cases exercise role/mute predicates, status-number conversion, picture URL resolution and chat conversion across role, mute, name and creation-time presence. Catalog cases test save blockers, attachment eligibility, decimal syntax and bid ceilings. Order cases distinguish recognized order/payment states, malformed JSON, reference presence, raw payment values and terminal tracking rules. Broadcast cases preserve fields and context while injecting tagged secret bytes across nine supported payload forms, including conversation conversion and priority conflicts. Mention cases assert parser routing and batched-ID normalization under separately required enabled/disabled models. They do not establish status origin or delivery.

The Baileys adapter calls native `toProductNode` and `parseOrderDetailsNode` APIs from `src/Utils/business.ts` at commit `cf399c9866dd5b855cd4b87cd65b306becb333f8`. The selected local source derives from parent `81345beb67ca3fb0eb79a2c20cd4ac24da517929`; no library execution is implied. Its cohort checks missing versus empty values, zero prices, hidden flags, compliance origin, uploaded-image URL structure and ordered product parsing. This is a library-only contract; it does not assert matching WhatsApp internals.

Run the authored control tests with Bun 1.4.4:

```sh
bun test tests/expansion-20261115-channels-business.test.ts
bun check --no-script
bun lint
bun run validate
bun fmt --no-script --check contracts/expansion-20261115/channels-business/channels-business.contract.ts fixtures/expansion-20261115/channels-business/control-model.ts tests/expansion-20261115-channels-business.test.ts
```

The 21 local tests run seven full synthetic control cohorts, reject twelve explicit faults, and distinguish binding gaps from ordinary execution errors. The authored fixture never executes vendor code and never qualifies WhatsApp or Baileys.

Run the registered channel suite with your adapter.

```sh
bun scripts/conformance.ts --module ./admitted-channels-business-subject.ts --suites wa.expansion.channels-v1 --receipts ./retained-private-receipts
```

Replace the example module path with your adapter.

Finite input products include 121 status-presence pairs, 135 chat conversion assignments, 72 catalog save assignments, 36 attachment assignments, 36 bid/ceiling pairs, 70 order/payment-state pairs and 105 tracking assignments. Numeric generation uses LCG32 seed `0x6c8e9cf5`, multiplier 1664525 and increment 1013904223 for 128 values and their corrupted forms; four deterministic shards satisfy the existing 64-invocation session budget. These finite products are input models, not exhaustive original gate or server domains.

Gate AST inventories retain callers, full static dependency manifests, available variants and unresolved provider/dynamic-loader/work-budget diagnostics privately. No finite gate matrix has been executed. Required before-import/first-use/update/cached/worker/restart transitions remain unqualified. Persistent newsletter membership, audience routing/privacy, media transfer, catalog pagination/save, locale price validation, order transport and payment settlement remain explicit backlog. Source presence and constructed messages do not establish enabled accounts or server acceptance.
