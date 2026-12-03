# Run shared contracts against a library

The TypeScript assertion source stays identical for every implementation. A native
adapter supplies observations through `sentinel-subject-v2` JSON Lines. It receives
operation inputs, session IDs and deadlines; expected values and assertion code
stay in the runner. The protocol types are in
[`support/conformance/protocol.ts`](../support/conformance/protocol.ts).

Use Bun 1.4.4. Create an owned adapter module that starts your native Subject:

```ts
import { connectNativeSubject } from '../support/conformance/process.ts';
export function createContractTransport() {
  return connectNativeSubject('/absolute/path/to/native-subject', []);
}
```

The path is selected locally by the library maintainer. It is not an HTTP execution
parameter. Then run explicit suite IDs and retain the receipts:

```sh
bun scripts/conformance.ts --module ./adapters/my-library.ts --suites wa.critical-curve --receipts ./private-receipts
```

The runner opens a fresh connection per test. Declare only implemented operations
in the target descriptor, with an exact library commit and binding digest.
Unsupported operations produce `binding-unavailable` and exit 1. Crashes,
malformed frames, deadlines and unconfirmed process exit produce execution errors.
An operation rejection is an observed `{error:{code,message},evidence}` result;
infrastructure faults must not be converted into that result. A passing local
command does not attest an OS sandbox or establish whole-library compliance.
An adapter using this TypeScript protocol may throw `BindingUnavailable` with a
bounded reason for a specifically unsupported input domain, such as unavailable
native fault injection. It stays a visible gap. Ordinary exceptions and objects
with a similar name remain execution errors.

Run `bun scripts/conformance.ts --list` to list the suite IDs accepted by `--suites`. Run `bun scripts/conformance.ts --catalog` for the version, contract path and case count of each suite. The [catalog snapshot](../metadata/contract-catalog.json) contains the same data. Some family metadata records describe the catalog integration at the time the assertions were authored. The CLI lists the suites available in this checkout.

Each versioned metadata file under `metadata/contracts` records the source digest,
complete test selection, properties, input domains and gaps. Preserve failed
receipts and the old assertion source when investigating a change. A revised
expectation needs a separate justified version.

The Curve suite exposes two operations. `wa.crypto.x25519-public@1` accepts
`{privateKey:bytes}`; `wa.crypto.x25519-agreement@1` also requires `publicKey`.
Keys and results are exactly 32 bytes, encoded as
`{$type:'bytes',base64:'...'}`. Invoke actual native key derivation/agreement APIs.
If the native caller rejects low-order inputs, expose that policy explicitly
rather than substituting the raw primitive result.

Published answers and input decoding come from
[RFC 7748](https://www.rfc-editor.org/rfc/rfc7748.html). The suite exhausts 32
erased scalar-bit assignments on each of two published backgrounds, jointly with
both peer high-bit values for agreement. It also checks selected noncanonical
coordinates and raw low-order output. These bounded checks do not prove entropy,
constant-time behavior, identity trust, session/ratchet correctness or security.

The catalog suite distinguishes document identity, Relay wire variables, native
friendly variables and page decoding. Its `catalog-page@2` observations encode
`missing`, `undefined`, `null` and `value` separately. A native zero value must not
be reconstructed from its input. Preserve native policy differences and expose
unsupported operations. These rules check local compatibility and selected
response semantics; persisted IDs and passing responses do not establish server
acceptance, complete caller behavior or whole-library support.

Local repository checks (`bun check`, `bun lint`, `bun test`, `bun run validate`)
validate test artifacts and authored controls. Actual library execution requires
the explicit adapter command above. Keep credentials, vendor source, accounts,
sessions and private receipts outside this public repository.

The protobuf suite uses independent literal wire answers and deterministic finite
inputs for the stated ServerSync schema fields. Its three schema-policy rows
remain explicit characterizations. Unknown fields, invalid wire types and
truncation must reach the real decoder. Provider, loader and runtime faults are
execution errors. These rules do not cover all protobuf schemas or input lengths.

The Signal suite consumes the [published receive vectors](https://github.com/signalapp/libsignal-protocol-javascript/blob/4fbea5a8f8fa98d71cda2e0a25e222bd14cc07a5/test/testvectors.js)
and exact raw padded plaintext. Use actual SessionBuilder/SessionCipher APIs with
the supplied published key data. The two delivery orders, replay, skipped-key
reuse, all 64 inner MAC bit flips and selected truncations form a bounded model.
`receive-sequence@1` returns ordered `{accepted,plaintextHex}` steps. Core input
preservation and durable failure/reopen are separate operations; expose a gap
where a native API cannot provide one. No expected plaintext crosses the adapter
boundary. Full session lifecycle, sender keys, identity trust and cryptographic
security remain wider obligations.

The upstream Signal JavaScript repository licenses its code under
[GPLv3](https://github.com/signalapp/libsignal-protocol-javascript/blob/4fbea5a8f8fa98d71cda2e0a25e222bd14cc07a5/LICENSE).
The contract records the vector source and digest; it includes no upstream
implementation code. Its assertions and deterministic enumeration are authored
here. V1 remains as an immutable historical contract because its tamper generator
addressed outer metadata. V2 corrects that authored input using the independently
published schema. V1 failures must not be presented as vendor regressions.

Select `wa.sender-key.group-session` to run the same 47 sender-key rules against
an observation-only adapter. The four operations verify signatures, sign, encrypt
and receive through actual group APIs. The suite uses published primitive and
legacy Signal signature answers to qualify its independent chain/cipher model;
there is no published whole sender-key known answer or universal security proof.
It enumerates all 512 signature bit changes, all 16 header nibble values and six
three-message orders. The retained seed produces 32 chain steps with eight unique
payloads. Signed malformed padding, replay, skipped-key consumption and recovery
remain assertions. Source and library policy differences remain visible failures.
Original functional state and native durable storage are different observation
boundaries. Unsigned distribution, pairwise authentication, identity binding,
rotation, all gate assignments and the full caller lifecycle remain gaps.

`libsignal.sender-key-affected-callers` checks dependency-specific CBC,
provisioning and received-message alias behavior after a sender-key change. Its
three rules include 290 CBC inputs, selected authenticated provisioning envelopes
and five parse/alias mutations through the native group API and storage. These
are affected-caller controls; they do not assert WhatsApp provisioning equivalence
or qualify all custom serializers, stores, caller concurrency or envelopes.

Use `libsignal.sender-key-affected-callers-v2` for the corrected alias rule.
The parser copies its signature, so post-parse source-signature mutation leaves
the parsed message unchanged. V1 expected the opposite; its source and failed
receipts remain historical authored evidence. V2 reuses both unchanged
CBC/provisioning rules, pins the source basis for copying, and adds actual
pre-parse signature tamper rejection followed by valid-message recovery. No
native result rewrites V1 or supplies the corrected expectation.

The sender-key lifecycle suite uses `wa.sender-key.sign@1` and
`wa.sender-key.lifecycle@1`. Run the unchanged suite with:

```sh
bun scripts/conformance.ts --module ./adapters/my-library.ts --suites wa.sender-key-lifecycle --receipts ./private-receipts
```

The lifecycle input contains `scenarios`, each with ordered `steps`: a
`distribution` or `message` step carries native wire `data` as bytes; `reload` has
no data. Each observation retains actual state before and after the step, native
rejection, selected key and decoded plaintext. The contract source defines the
complete typed operation shape and bounds. Adapters must call their native APIs,
preserve real state order, and describe whether reload is functional serialization
or durable close/reopen. Expected values stay in the runner.

The finite assertions cover all 24 orders of two distributions and two messages,
selected retention boundaries, replay and tamper rejection, duplicate IDs and ten
malformed distributions. Signature generation uses the existing qualified
primitive oracle; there is no published whole-lifecycle known-answer vector. The
retention and first-selection requirements are explicit compatibility choices.
Unsigned distribution inputs do not test authenticated transport, sender identity,
membership authorization or distribution delivery. Passing this suite does not
prove cryptographic security or whole-library support.

The unsigned-length suite uses the same `wa.node.decode@1` operation. It checks
eight selected four-byte length backgrounds, all 32 proper header-prefix pairs,
and explicit zero- and one-byte valid content. Run it with
`--suites wa.wire.unsigned-length-v1`. The complete finite inputs and omissions
are recorded in its metadata. Infrastructure faults remain execution errors.
These 41 rows do not exhaust all uint32 values, payload lengths, recursive frames,
compression, runtimes or caller contexts, and do not constitute a formal proof.
