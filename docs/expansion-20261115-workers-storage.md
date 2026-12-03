# Workers, storage, queues and offline recovery

`wa.workers-storage.queues-v1` (version 1) is an executable shared contract in
[`contracts/expansion-20261115/workers-storage/queues.contract.ts`](../contracts/expansion-20261115/workers-storage/queues.contract.ts).
It has 173 tests over eleven operations. Expected values, oracle models and seeded
generators live only in the contract. Adapters receive operation inputs.

| Operation                        | Original modules                                               | Oracle                                  |
| -------------------------------- | -------------------------------------------------------------- | --------------------------------------- |
| `wa.queue.serial@1`              | `PromiseQueue`                                                 | independent FIFO model                  |
| `wa.queue.keyed-serial@1`        | `WAPromiseQueue.PromiseQueueMap`                               | independent FIFO-per-key model          |
| `wa.queue.release-timeout@1`     | `PromiseQueue`, `PromiseQueueMap` with timeouts                | source characterization                 |
| `wa.queue.in-order-settlement@1` | `WAInOrderPromiseQueue`                                        | source-characterization state model     |
| `wa.queue.priority-heap@1`       | `WAPriorityQueue`                                              | independent minimum-priority oracle     |
| `wa.queue.group-concurrency@1`   | `WAConcurrentPriorityPromiseQueue`                             | source-characterization scheduler model |
| `wa.lock.multi-key@1`            | `WALockMap`, `WALock`                                          | two-phase lock model plus timed cases   |
| `wa.batch.accumulate@1`          | `WABatcher`                                                    | source characterization                 |
| `wa.storage.persisted-queue@1`   | `WAPersistedQueueCache`, `WAPersistedQueue`, `WADanglingQueue` | scripted synthetic backend              |
| `wa.timer.shift-timer@1`         | `WAShiftTimer`                                                 | source characterization, real timers    |
| `wa.batch.run-in-batches@1`      | `WAWebRunInBatches`                                            | independent boundary oracle             |

Each scenario is a typed step list for one operation. After every step the adapter
waits for eight zero-delay macrotask turns, then reports what started and settled
during that step. Timing cases use real native timers with at least 90 ms between a
timer expiry and the snapshot that tells the outcomes apart. Absent, `null`, `0`,
`''`, `false`, NaN, `-0` and Map results stay distinct.

The persisted-queue backend is scripted: every backend call returns an authored
value, rejection or deferred reply. Those cases check the original queue, cache,
pubsub and singleton logic. They do not exercise IndexedDB, CacheStorage, a worker
or browser persistence. A "restart" case is two separate invocations; it shows that
the module's uncommitted buffer is per process, not that storage survives restart.

## Running it against an implementation

[`driver.ts`](../contracts/expansion-20261115/workers-storage/driver.ts) is an
observation-only step interpreter. Bind your implementation through
`WorkersStoragePorts` and call `runWorkersStorageOperation(ports, operation, input)`
from your Subject adapter. Unbound ports raise `WorkersStoragePortUnavailable`; map
that to a binding gap, never a pass. The Baileys adapter, for example, binds only
`serial` and `keyed`.

Choose a suite with `bun scripts/conformance.ts --list` and run it with an adapter that implements its operations.

[`reference-ports.ts`](../contracts/expansion-20261115/workers-storage/reference-ports.ts)
holds authored clean-room ports. They exist to prove the contract is satisfiable and
to run fifteen mutation controls. A reference pass is not WhatsApp or library
evidence.

## Scope and gaps

The original closure, raw hashes, Babel bootstrap pin, analyzer-v5 inventory, finite
domains and exclusions are in
[`metadata/expansion-20261115/workers-storage/queues.json`](../metadata/expansion-20261115/workers-storage/queues.json).
The analyzer found no ABProp, GKX, knob or experiment read in the 35-module closure,
so the assignment product has one empty context; this holds within the analyzer's
supported syntax only.

Not covered: real browser storage, service workers and workers;
`WAWebRecoverableQueue`, `WormPersistedQueue`, `TaskScheduler`,
`WAConcurrentPreemptiveJobQueue` and IndexedDB schema/migration modules; caller
contexts such as the download manager and receipt batcher; alternative module
variants; arbitrary schedules; and any formal or whole-library claim.
