# Source measurement calibration

`wa.measurement.byte-content-v1` defines 29 executable Subject v2 tests with four assertion obligations: exact raw-content encoding, independent raw-content decoding, length-header boundaries, and null versus empty content. It exercises every single octet, twelve lengths through 4,096 bytes, and an explicit null/empty pair. The runner makes 540 assertions over 536 distinct operation/input pairs. Four invocations repeat inputs within the suite; none are new context coverage.

The expected WAP bytes come from literal uncompressed list/raw tokens and an arithmetic byte generator. Decode expectations are authored nodes. Encoder output never supplies decoder input or expectations. Byte tags preserve empty bytes separately from null. No account or vendor source is included.

Run the portable controls with Bun 1.4.4:

```sh
bun test tests/expansion-20261115-measurement.test.ts
bun contracts/expansion-20261115/measurement/control-run.ts "$PRIVATE_RECEIPT_DIR"
```

The control program uses the existing shared conformance engine. Its green synthetic grammar and three deliberately faulty bindings check the assertions. A separate throwing binding checks infrastructure classification. These receipts are explicitly synthetic and establish no WhatsApp or library execution.

The suite calls `wa.node.encode@1` and `wa.node.decode@1`. Run it with an adapter that implements both operations.

```sh
bun scripts/conformance.ts --module "$REVIEWED_ADAPTER" --suites wa.measurement.byte-content-v1 --receipts "$PRIVATE_RECEIPT_DIR"
```

Coverage is limited to no attributes, one authored ASCII tag, bounded byte content and uncompressed frames. General protocol behavior, malformed inputs, server acceptance, current browser/bootstrap behavior, gate assignments, configuration updates, workers and lifecycle recovery remain outside this calibration contract. The private source inventory retains unresolved gate/provider/variant closure. Gate cardinality stays unknown. A passing calibration or a source link is never whole-client, statement, branch, security or formal qualification.
