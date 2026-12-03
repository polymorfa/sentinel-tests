# Configuration parser and lifetime contracts

Six ordinary TypeScript Subject v2 suites define 501 executable case IDs across 20 behavior-obligation templates. Their 360 product assignments and 141 literal-domain assignments are finite test inputs. Original and library execution counts remain zero; authored controls do not qualify WhatsApp or a library.

| Suite ID                                       | Cases | Contract                                                                                                          |
| ---------------------------------------------- | ----: | ----------------------------------------------------------------------------------------------------------------- |
| `wa.config.parser-expansion-v1`                |   195 | Boolean spelling, missing/null/default distinctions, native numeric boundaries and a full decimal grammar product |
| `wa.config.provider-expansion-v1`              |    96 | Raw GKX/QEX/knob values, missing-read failure, first-write cache, independent keys and duplicate metrics          |
| `wa.config.url-expansion-v1`                   |    18 | Named/numeric precedence, empty values, duplicates, encoding and missing keys                                     |
| `wa.config.worker-lifetime-expansion-v1`       |    50 | Original installed worker reader, repeated/empty/replacement/replay updates under a finite value model            |
| `wa.config.storage-lifetime-expansion-v1`      |   108 | Refresh clamp boundaries, prior metadata retention, explicit empty replacements and sync time                     |
| `library.config.props-dictionary-expansion-v1` |    34 | Baileys props dictionary reduction and node-identity cache lifetimes                                              |

The contracts live in `contracts/expansion-20261115/gates/gates.contract.ts`. They call observation-only operations; expectations never enter the adapter. Metadata preserves complete ordered IDs, exact test/source hashes, model cardinalities, source variants and coverage gaps. Portable absent, null, zero, negative zero, nonfinite numbers and bytes stay distinct.

Run the authored assertion/mutation controls:

```sh
bun install --frozen-lockfile
bun test tests/expansion-20261115-gates.test.ts
bun check --no-script
bun lint
bun run validate
```

The adapter supplies the operations listed in each metadata record through the Subject v2 protocol. The runner reports provider and startup errors separately from assertion failures. See [the shared contract CLI guide](shared-contract-cli.md) for adapter setup and result fields.

Captured source revisions 1054073855 and 1054085650 are archive identities, not a live-latest claim. Printed source hashes and raw identities are separate. Primary variants are selected. Analyzer v5 completes only the scoped parser leaf inventory; provider environment closure remains unresolved, and URL/worker/storage caller inventories exhaust the standing 2,000,000-work budget. Full cardinalities remain unknown. QEX raw values have no closed server domain and are not silently treated as GKX.

The library contract calls the native exported Baileys props reducer used by its props caller, at the exact commit and source hash in metadata. It does not establish transport, downstream feature interpretation or whole-library parity. Package import/bootstrap/runtime evidence remains pending.

The covered input domains exclude server assignments, exposure transport, main/worker propagation, durable storage and account replacement.
