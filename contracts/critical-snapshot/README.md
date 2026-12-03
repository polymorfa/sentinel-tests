# Authenticated snapshot and patch contracts

`verification.contract.ts` owns the shared TypeScript assertions for `wa.app-state.verify-sequence@1`. The adapter receives synthetic keys, protobuf bytes, ordered steps and an optional named fault. Assertions and expected results stay outside the adapter.

The operation opens disposable storage and applies each `snapshot` or `patch` with MAC validation enabled. It returns observed acceptance/error classification, returned state, persisted version/LTHash and latest MAC for each requested index. It closes and reopens the database connection after each step and observes persistence again. Each test receives fresh storage. No account, endpoint, command, SQL text or filesystem path comes from the test.

Fixtures use independently encoded protobuf fields, fixed synthetic AES-CBC inputs, HKDF-SHA256 purpose keys, HMAC-SHA256/SHA512 and a 128-byte LTHash construction. Portable tests authenticate and decrypt the positive fixture with independent Node crypto. Actual library/reference execution needs a separately admitted native Subject and its private source/runtime/storage receipts.

The ordinary rows check authenticated snapshots, overwrite patches, ordered updates, tamper rejection, key absence, malformed/truncated input and recovery. Other rows state explicit requirements for replay rejection, no version rollback and no partial persistent state after a storage failure. A decoder API can fail those requirements without establishing a whole-application failure. Preserve caller and transaction-boundary evidence when investigating a mismatch.

`fail-mac-insert` is an authored storage-fault control. It creates a fixed owned SQLite trigger that raises `ABORT` before insertion into the mutation-MAC table, then removes that trigger. The target still uses its actual SQLStore and SQLite provider. This synthetic failure does not imply a real server regression or production storage incident.

Missing original IndexedDB/Dexie/application bootstrap providers remain explicit unavailable bindings. A primitive MAC example does not close that gap. Application events, UI publication, arbitrary histories, all configuration domains and live server acceptance remain unverified. These finite checks are not a universal proof.
