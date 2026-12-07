# PQXDH conformance suite

`wa.pqxdh` version 2 contains 65 synthetic cases with expectations derived from WhatsApp Web revision `1057172481`. The assertions in
`contracts/pqxdh.contract.ts` are identical for every target. Inputs and literal
expected observations are in `fixtures/pqxdh/cases-v2.json`. A Subject implements
only operations it can observe from the pinned target. It must not import expected
values or assertion code. Missing operations are unsupported, never a pass.

The crypto cases cover master-secret concatenation with three or four X25519
outputs, the v4 HKDF info and 64-byte derivation, selected version-byte framing,
MAC over received bytes including unknown/reordered protobuf fields, six ID
boundaries, six canonical base-key vectors and all eight version/base-key matching
cells. ID bounds describe generation and allocation, not arbitrary serializer
validation. Canonical inputs have exactly 32 bytes; protocol length validation is
outside this case.

All sixteen version/configuration/optional-field combinations describe prekey
field emission. All four version/configuration cells describe outgoing framing.
The `messagingEnabled` input is the crypto-library configuration, whose connection
to an initialized ABProps provider is a separate obligation. A v4 stored session
with this flag off emits classic framing in the examined cipher.

Retry node observations preserve ordered `pqkey` children: three-byte ID, raw
public key and signature. Digest observations hash identity, signed public key,
signed signature, classic keys in the requested order, optional last-resort public
key and signature, then one-time Kyber public keys sorted by ID. IDs and one-time
Kyber signatures do not enter this digest.

Upload trace operations use an explicit synthetic event vocabulary. `save-set`
saves the initial batch and last-resort key; `migrated` persists the migration bit;
`sent-set` marks initial keys sent. `save-add`/`sent-add` apply to the follow-up
batch. `retry-same-set`/`retry-same-add` must retain identical serialized requests
and key IDs across uncertain RPC responses. `delete-set` deletes that initial
batch and last-resort key after explicit rejection; `delete-add` deletes the
rejected follow-up batch. A storage failure has separate generated-key cleanup.
A successful SET followed by a rejected ADD leaves migration marked complete but
logs an incomplete batch upload. No automatic resumption is implied. The selected
traces exclude process interruption, concurrency and arbitrary event sequences.

The four gate cases enumerate the complete declared Boolean consumer fixture.
The two cache cases select initially off/on then update both inputs. They do not
prove resolver output domains, server rollout, worker propagation or other gates.
The full dependency closure and unknown configuration domains remain open.

The public fixture excludes six historical client-generated interoperability cases.
Those cases cover ML-KEM decapsulation and prekey-message decryption.

Run the assertion controls with Bun 1.4.4.

```sh
bun test tests/pqxdh.test.ts
```

Run the suite against an adapter that implements the operations listed in the
[manifest](../metadata/contracts/pqxdh.json).

```sh
bun scripts/conformance.ts --module /absolute/path/to/subject.ts --suites wa.pqxdh
```

The assertion controls check that the suite rejects wrong observations and reports
unavailable capabilities. Implementation results require a separately supplied
Subject. These cases establish no live service acceptance or rollout status.
