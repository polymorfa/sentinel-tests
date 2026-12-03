# Run the shared contracts against your library

Use Bun 1.4.4. The assertion engine and Subject v2 client/protocol/value code in
`support/conformance/` are mirrored byte-for-byte with Sentinel. Native adapters
receive operation IDs and inputs, never expected results or assertion source.
A local command result is not Sentinel sandbox qualification.

```sh
bun install --frozen-lockfile
bun scripts/conformance.ts --module /absolute/owned/library-subject.ts \
  --suites wa.critical-wire,wa.critical-wire-attributes \
  --receipts /absolute/private/receipts
```

The module exports `createContractTransport`. For a Go, Rust, Java or other
native adapter that implements the typed JSON Lines protocol:

```ts
import { connectNativeSubject } from '/absolute/sentinel-tests/support/conformance/process.ts';
export function createContractTransport() {
  return connectNativeSubject('/absolute/owned/native-adapter', []);
}
```

The protocol types are in `support/conformance/protocol.ts`. A process receives
one JSON-RPC request per line and returns one response per line. Implement
`subject.describe`, `subject.open`, `subject.invoke` and `subject.close` with the
exact version/session and operation/observation shapes in that module. The client
validates correlation, capability selection, sessions, portable values and
operation errors. Do not infer expected bytes from a test ID: invocation frames
contain only session, operation and input. Keep operation errors distinct from
unavailable bindings and execution failures.

Use `wa.critical-state-integrity` for HKDF, GCM and LTHash;
`wa.app-state-authentication` for mutation MAC generation/purpose keys; and
`wa.graphql.mex-fatal` for the explicitly derived selector characterization.
Use `wa.app-state-snapshot-verification` for authenticated snapshot/patch sequences,
tamper rejection, replay/order requirements and storage-failure observations.
An unsupported operation exits nonzero as a visible gap. This command does not
silently skip it or declare a library compliant. The source contracts and their
metadata describe finite domains and remaining critical gaps.

Run downloaded implementation code inside your configured OS sandbox. The
transport can launch an already-pinned Docker adapter with no network, a read-only
root, an unprivileged UID and resource limits. Keep your real source, compiler,
provider and cleanup evidence. The generic native-process transport reports
`containerCleanup: not-attested`; it cannot prove those controls for you. Sentinel's
private executor retains its independently observed sandbox receipts.

CI uses the same command and fails if any contract row fails, is unbound or has
an execution error. Preserve the receipt, seed and failing input. Fix the library
or versioned mapping; never change an old expectation to make a failure green.
