# Portability suites and adapter kits

These suites help library maintainers run Sentinel's shared contracts against their own code. They reuse the existing runner (`runContractSuite`) and the `sentinel-subject-v2` JSON Lines protocol. Assertions stay in TypeScript in this repository. An adapter only receives operation IDs and inputs, and returns what its native code produced.

## Suites

| Suite ID                                      | Tests | Operations                                                  | What it checks                                                                                                                                                                        |
| --------------------------------------------- | ----- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `library.portability.value-fidelity-v1`       | 42    | `portability.value-shape@1`                                 | Your adapter's value decoding: tagged bytes, int64/uint64, float64 tags, absent vs null vs missing vs native zero, UTF-8 without normalization, UTF-8 key order, budget-edge payloads |
| `wa.portability.session-lifetime.node-v1`     | 17    | `wa.node.encode@1`, `wa.node.decode@1`                      | Reuse of one session: seeded orders, recovery after rejected input, repeat stability, the full 64-invocation budget, presence never carrying over                                     |
| `wa.portability.session-lifetime.curve-v1`    | 23    | `wa.crypto.x25519-public@1`, `wa.crypto.x25519-agreement@1` | The same session properties with RFC 7748 answers, wrong-length rejection and 12 seeded pairs checked against OpenSSL and commutativity                                               |
| `library.portability.signal-session-store-v1` | 26    | `library.signal-session-store.sequence@1`                   | Your real session store: all 819 mutation sequences of length one to three over a small model, durable reopen, empty versus missing records, address distinctness                     |

`value-fidelity` and the protocol kit test the adapter layer, not WhatsApp. The session-lifetime suites only mean something when one native process lives for the whole session; each descriptor records `process-model:...` in its limitations.

### Shapes for `portability.value-shape@1`

Input `{values:[...]}`, output `{shapes:[...]}` with one shape per value:

- `null` → `{kind:'null'}`; booleans → `{kind:'boolean',value}`
- strings → `{kind:'string',utf8:bytes,scalars}` (Unicode scalar count)
- numbers → `{kind:'number',bits:uint64}` (IEEE-754 binary64 bits)
- arrays → `{kind:'array',items}`; objects → `{kind:'object',entries:[{key:bytes,value}]}` sorted by unsigned UTF-8 bytes
- bytes → `{kind:'bytes',length,sha256:bytes}`; int64/uint64 → `{kind,bigEndian:8 bytes}`
- float64 tags → `{kind:'float64',class:'nan'}` or `{kind:'float64',class,bits}`; absent → `{kind:'absent'}`

Subject v2 cannot carry finite binary64 values of magnitude 2^53 or more: plain numbers must be safe when integral, and `float64` tags only admit nan, infinity, -infinity and -0. The suite records this as a protocol gap.

### Steps for `library.signal-session-store.sequence@1`

Input `{scenarios:[{steps}]}`. Each scenario starts on a fresh empty store. Steps are `put {address,record}`, `get {address}`, `has {address}`, `delete {address}`, `get-many {addresses}` and `reopen {}`. `reopen` closes every native handle and reopens the same persistent location; an in-memory store must not claim it. A failing native call becomes `{op,error:{code,message}}` for that step.

## Run against your library

Use Bun 1.4.4. Write an adapter module exporting `createContractTransport()`, as in [adapters/typescript/reference-module.ts](../contracts/expansion-20261115/portability/adapters/typescript/reference-module.ts):

```sh
# Which suites can this target run? Nothing is invoked.
bun contracts/expansion-20261115/portability/run.ts --module ./my-adapter.ts \
  --suites library.portability.value-fidelity-v1,library.portability.signal-session-store-v1 --negotiate-only

# Run suites plus the protocol kit, keeping receipts.
bun contracts/expansion-20261115/portability/run.ts --module ./my-adapter.ts \
  --suites library.portability.value-fidelity-v1,wa.portability.session-lifetime.node-v1,wa.portability.session-lifetime.curve-v1,library.portability.signal-session-store-v1 \
  --protocol-kit --receipts /absolute/private/receipts
```

Unsupported operations still run and appear as `binding-unavailable` cells. The command exits 1 on any non-passing cell or kit failure. Run downloaded library code inside your own OS sandbox; a local command is not Sentinel sandbox evidence.

## Adapter kits

| Language   | Files                                                                              | Binding                                                         |
| ---------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| TypeScript | `adapters/typescript/kit.ts`, `zapo-subject.ts`, `reference-subject.ts`            | zapo adapter; the reference is an authored control              |
| Go         | `adapters/go/kit/subject.go` with `hypermeow/binding.go` or `whatsmeow/binding.go` | HyperMeow and whatsmeow adapters; runtime admission is separate |
| Rust       | `adapters/rust/Cargo.toml`, `src/main.rs` (wacore-binary)                          | Rust kit                                                        |
| Java       | `adapters/java/SentinelSubject.java` (JDK 21, no dependencies)                     | Authored kit only; Cobalt bindings live with the Cobalt work    |

Concrete per-target build and run commands are in [targets.json](../metadata/expansion-20261115/portability/targets.json).

Go: copy `kit/subject.go` and one binding into `sentinel-portability-subject/` inside the pinned library checkout, add the SQLite driver (`modernc.org/sqlite v1.59.0`) for the store, and build with `CGO_ENABLED=0 GOPROXY=off go build -mod=readonly -trimpath -ldflags "-X main.libraryCommit=<commit> -X main.adapterSourceSHA256=<sha>" ./sentinel-portability-subject`. Run the binary as the native adapter.

TypeScript (zapo): place the library checkout at `ZAPO_ROOT` with a `closure.json` listing the files you admit, then run `ZAPO_NATIVE_BACKEND=js bun --no-env-file adapters/typescript/zapo-subject.ts ZAPO_ROOT <commit>`. The adapter re-hashes every listed file before serving.

The protocol kit ([subject-kit.ts](../contracts/expansion-20261115/portability/subject-kit.ts)) checks your adapter's frames: describe/open/close shapes, `-32004` for unbound operations, `-32602` for malformed portable values, reused IDs, session and timeout rules, the 64-invocation budget and provenance against the descriptor pin.

## Execution evidence

This public guide describes authored contracts and adapter commands. Runtime receipts, library disagreements and observed counterexamples remain private until the owner approves publication. A registered adapter or passing authored control does not establish a passing library run.
