# App-state expansion, version 1

Seven ordinary TypeScript contract suites add 13 authored obligations and 961 deterministic generated cases: 75 key/index cases, 190 MAC composition cases, 64 LTHash histories and 632 empty snapshot/patch authentication cases. These counts describe authored executable inputs. Original WhatsApp and native library execution remain pending. Passing authored controls add zero original implementation coverage.

The contracts keep expected values in the runner. Adapters receive operation names and portable inputs only. Keys use 32 deterministic seeds. Key-ID parsing crosses five device values and five epochs, with all six short lengths. MAC composition crosses the complete declared collection/version/value-count product. Mutation MACs cross both operations, seven key-ID lengths and five ciphertext lengths. Authentication flips each of the 256 MAC bits independently and crosses all declared collection/version/key-mode inputs. Two deterministic shards partition each 316-case authentication product; no rows are dropped. Three-step LTHash histories enumerate all 4³ words over add/remove of two values. Other lengths, histories, values and runtime schedules remain unbounded exclusions.

HKDF and HMAC expectations use independent primitives anchored by RFC 5869 case 1 and RFC 4231 case 1. The control implementation uses WebCrypto; the vector arithmetic control uses bigint lanes. Mutation controls must fail for swapped derived keys, zero MAC output, omitted state and permissive authentication. A control fixture never qualifies WhatsApp or a named library.

The selected archived WhatsApp source is revision `1054085650`, primary variant. Raw and readable hashes differ; readable source is a pretty-printed representation. This is neither a live-latest claim nor a claim about the immediate public predecessor. `WAWebSyncdMutationsCryptoUtils` writes the associated-data length into a single trailing octet, including at 255/256 boundaries. This suite characterizes that behavior. `WAWebSyncdCryptoUtils` encodes a uint32 in the lower half of eight bytes. All chosen version inputs stay in uint32 range. Neither property establishes general uint64 compatibility.

The new observation operations are:

| Operation                                     | Input                                                              | Native observation                                        |
| --------------------------------------------- | ------------------------------------------------------------------ | --------------------------------------------------------- |
| `wa.app-state.derive-keys@1`                  | key bytes                                                          | five named key byte strings                               |
| `wa.app-state.expansion-index-mac@1`          | key/index bytes                                                    | index MAC bytes                                           |
| `wa.app-state.expansion-key-id@1`             | key-ID bytes                                                       | device, epoch, nextEpoch, or native range rejection       |
| `wa.app-state.expansion-value-mac@1`          | key, operation, key-ID, ciphertext                                 | MAC bytes                                                 |
| `wa.app-state.expansion-snapshot-mac@1`       | key, hash, version, collection                                     | MAC bytes                                                 |
| `wa.app-state.expansion-patch-mac@1`          | key, snapshot MAC, ordered values, version, collection             | MAC bytes                                                 |
| `wa.app-state.expansion-lthash-trace@1`       | base and three add/remove steps                                    | ordered before/after/subtract bytes and retained base     |
| `wa.app-state.expansion-authenticate-empty@1` | kind, key/key-ID, version, collection, snapshot MAC, MAC, key mode | native acceptance or rejection; accepted state/hash/count |

Baileys integration calls its exported Rust key derivation/LTHash APIs and `decodeSyncdSnapshot`/`decodeSyncdPatch`. Private unexported MAC methods remain binding gaps. Its key callback supplies explicit synthetic inputs. It does not claim persistent key storage, a real server assignment, or a missing-key network recovery. Patch decoding leaves the caller-owned initial version at zero; an accepted patch observation reports that retained zero. Snapshot decoding reports its actual returned version. The contract requires tampered authentication to reject; a permissive native snapshot policy must remain a visible assertion failure.

Original authentication requires actual key-cache/transaction closure and stays unbound. The broader primary AST inventories include transitive dependencies and callers. Missing conditional modules, bootstrap providers, unresolved gate expressions and deterministic analyzer work-budget exhaustion block every full gate matrix. No finite original gate cardinality is asserted. Alternate variants, initialization updates, worker lifetimes, real mutation publication, restart, rollback, reconnect and concurrent writers remain explicit backlog items. Existing store-fault and atomic contracts stay unchanged.

Run authored controls with Bun 1.4.4:

```sh
bun test tests/expansion-20261115-appstate.test.ts
bun check --no-script
bun lint
bun run validate
bun fmt --no-script --check contracts/expansion-20261115/appstate tests/expansion-20261115-appstate.test.ts metadata/expansion-20261115/appstate fixtures/expansion-20261115/appstate
```

Choose a suite with `bun scripts/conformance.ts --list` and run it with an adapter that implements its operations.
