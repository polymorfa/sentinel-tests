# Critical state integrity contracts, version 1

`integrity.contract.ts` is the single executable assertion artifact. Sentinel mirrors it byte-for-byte as `src/conformance/critical-state.contract.ts`. Native adapters receive operation IDs and inputs; expected results and assertions remain outside the target process. It uses the existing `sentinel-subject-v2` offline profile and runner.

The suite covers these operations:

| Operation                     | Input                                                                | Observation                                                                                                    |
| ----------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `wa.crypto.hkdf-sha256@1`     | `ikm`, `salt`, `info` portable bytes; `length` integer 0–255         | Derived portable bytes. Empty salt means RFC 5869's absent/default salt.                                       |
| `wa.crypto.aes-gcm-encrypt@1` | `key`, `iv`, `data` plaintext, `aad` portable bytes                  | Ciphertext followed by a 16-byte authentication tag. This profile uses a 12-byte IV.                           |
| `wa.crypto.aes-gcm-decrypt@1` | Same, with ciphertext/tag as `data`                                  | Authenticated plaintext or actual operation error. Infrastructure and unsupported bindings remain errors/gaps. |
| `wa.app-state.lthash@1`       | 128-byte `base`, ordered `add` and `remove` arrays of portable bytes | 128-byte resulting LTHash after removal then addition. Duplicate values retain multiplicity.                   |

Independent oracles are [RFC 5869 Appendix A](https://www.rfc-editor.org/rfc/rfc5869#appendix-A) and [NIST GCM examples 1/2](https://csrc.nist.gov/CSRC/media/Projects/Cryptographic-Standards-and-Guidelines/documents/examples/AES_GCM.pdf). Three fixed LTHash expansions were separately calculated using RFC 5869 HKDF-SHA256 with empty salt and the source-established `WhatsApp Patch Integrity` UTF-8 label. The test program contains those fixed expansions and a separate little-endian 64-lane modulo-65536 arithmetic model.

The bounded exhaustive domain has three synthetic 32-byte mutation values and every ordered sequence of length 0–3: **40 sequences**. Each is checked against the arithmetic model and reverse cancellation, with a base that exercises overflow. Independent anchors, subtraction wrap and duplicate/order cases supplement this finite domain. The generator is deterministic and its counterexample is the explicit test ID, operation and input retained in the shared runner receipt. This is bounded verification, not a universal proof over arbitrary input bytes or histories.

GCM failures independently mutate ciphertext, tag, key, nonce and AAD and truncate the authenticated bytes. Each rejection is followed by the same valid known-answer decrypt. Only a recorded operation error satisfies rejection; a missing backend, timeout or protocol failure cannot pass. The suite does not inspect internal buffers or prove constant-time behavior, universal absence of plaintext side channels or persistence atomicity.

Public portable tests validate the oracle artifact against independent Node crypto and retained negative controls. They do **not** execute WhatsApp or a named library. Actual original-factory/native-library receipts remain private in Sentinel. The native library binding invokes HyperMeow's `hkdfutil.SHA256`, `gcmutil.Encrypt/Decrypt` and `lthash.WAPatchIntegrity.SubtractThenAdd`; it contains no assertion copies. Other libraries can bind the same operations through their native APIs.

Authenticated Syncd snapshot/patch MAC validation, rollback/version ordering, no partial state publication, Signal/Noise/session/sender-key behavior, GraphQL server acceptance, caller/gate variants, larger HKDF output lengths and unbounded domains remain critical gaps. Primitive examples and LTHash arithmetic do not certify those properties. Keep the historical source/runtime/data/gate pins on each actual receipt; this artifact alone supplies none of them.
