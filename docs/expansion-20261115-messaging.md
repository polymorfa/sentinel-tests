# Messaging contracts: add-ons, poll votes and envelope policy

Three shared contract suites cover message add-on encryption (reactions, poll votes, event responses, comments and edits), poll vote handling, and small envelope rules that decide how a client reads padding, receipts and IDs. They live in one TypeScript file, [`messaging.contract.ts`](../contracts/expansion-20261115/messaging/messaging.contract.ts), and run through the same Subject v2 runner as the other shared contracts.

| Suite                           | Tests | Authored | Generated shards | Input cases |
| ------------------------------- | ----: | -------: | ---------------: | ----------: |
| `wa.message.addon-crypto-v1`    |    78 |       60 |               18 |       1,418 |
| `wa.message.poll-votes-v1`      |    70 |       34 |               36 |       4,758 |
| `wa.message.envelope-policy-v1` |    38 |       38 |                0 |         831 |

A generated shard is a deterministic slice of a seeded or exhaustive input model. It counts as one test but is not a separate authored obligation. The input-case column is the number of cases the runner sends, not a coverage claim.

## Where the expectations come from

The runner computes every expected value. Adapters only see operation names and inputs.

- Cryptography uses published primitives: HMAC-SHA256 (RFC 2104/4231), HKDF (RFC 5869), SHA-256 (FIPS 180-4) and AES-256-GCM with a 128-bit tag (NIST SP 800-38D). The unit test checks the oracle against the published known answers, including the GCM spec cases with 64-bit and 480-bit IVs.
- Message rules come from a source reading of WhatsApp Web revision `1054085650`. The metadata files record each module's raw and pretty-printed SHA-256 and the lines read. They contain no source text.
- Protobuf payloads are written byte by byte from the proto2 wire format.

An add-on key is HKDF-SHA256 over the parent message secret, with a null salt and an info string made of the stanza ID, the original sender, the add-on sender and a use-case label, each UTF-8 encoded separately and joined with no separator. Poll votes and event responses also bind AES-GCM associated data `stanzaId + "\0" + addonSender`; the other add-on kinds use none. The suites test that rule directly, along with its consequences. Moving characters across a field boundary keeps the same key, and a lone surrogate at a boundary turns into U+FFFD in each field instead of joining into one character.

## Operations

Batch operations take a `cases` (or similar) list and return results in the same order. A case that the implementation rejects is `{status:"rejected"}`. A malformed request is an adapter error, not a rejection. Bytes use `{$type:"bytes",base64}`, and `{$type:"absent"}` means a field was missing. Absent, `null`, an empty list and zero are different results and must stay different.

| Operation                                 | Input                                                                              | Output                                                                                        |
| ----------------------------------------- | ---------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `wa.message.use-case-labels@1`            | `{}`                                                                               | `{labels:[{name,value}]}`                                                                     |
| `wa.message.use-case-secret@1`            | `cases:[{messageSecret,stanzaId,parentSender,modificationSender,label}]`           | `derived` + `secret` bytes                                                                    |
| `wa.message.addon-seal@1`                 | the secret fields plus `iv`, `aad` (string or absent), `plaintext`                 | `sealed` + `ciphertext` (ciphertext followed by tag)                                          |
| `wa.message.addon-open@1`                 | the secret fields plus `iv`, `aad`, `ciphertext`                                   | `opened` + `plaintext`                                                                        |
| `wa.message.poll-vote.open@1`             | `cases:[{messageSecret,pollMsgId,pollCreatorJid,voterJid,encPayload,encIv}]`       | `opened` + `selectedOptions` bytes list                                                       |
| `wa.message.event-response.open@1`        | `cases:[{messageSecret,eventMsgId,eventCreatorJid,responderJid,encPayload,encIv}]` | `opened` + `response`, `timestampMs` (int64), `extraGuestCount`, each possibly absent         |
| `wa.message.poll-option-hash@1`           | `{names:[string]}`                                                                 | `{hashes:[bytes]}`                                                                            |
| `wa.message.poll-vote.encode-selection@1` | `cases:[{options:[{name,localId}],selectedLocalIds}]`                              | `encoded` + `selectedOptions` (bytes list, or `null` when empty)                              |
| `wa.message.poll-vote.resolve@1`          | `cases:[{options,selectedOptions,allowUnresolved,senderTimestampMs}]`              | `resolved` + `selectedOptionLocalIds`, `unresolvedOptionHashes` (absent when none), timestamp |
| `wa.message.poll-vote.tally@1`            | `scenarios:[{options:[name],updates:[{voter,selectedOptions,senderTimestampMs}]}]` | `results:[{groups:[{name,voters}]}]`                                                          |
| `wa.message.unpad@1`                      | `cases:[{plaintext}]`                                                              | `unpadded` + `message`                                                                        |
| `wa.message.pad-max16@1`                  | `{messages:[bytes]}`                                                               | `{padded:[bytes]}`                                                                            |
| `wa.message.ephemeral-duration-allowed@1` | `{durations:[number or float64 tag]}`                                              | `{allowed:[boolean]}`                                                                         |
| `wa.message.stanza-id-platform@1`         | `{ids:[string]}`                                                                   | `{platforms:["web"/"mobile"/"unknown"/"error"]}`                                              |
| `wa.message.receipt-ack@1`                | `receipts:[{type: string or absent, error: {reason,type} or absent}]`              | `{acks:[ACK level name, absent, or {nonEnum:typeof}]}`                                        |
| `wa.message.envelope-constants@1`         | `{}`                                                                               | `{ack, editAttribute, receiptType}` tables                                                    |
| `wa.message.mixin-receipt-type@1`         | `{names:[string]}`                                                                 | `{types:[string, absent, or {nonString:typeof}]}`                                             |

ACK level names are the source table's names (`SENT`, `RECEIVED`, `READ`, `PLAYED`, `INACTIVE`, `CONTENT_GONE`, `PEER`, ...). An adapter whose library uses another enum declares one fixed mapping into these names and reports anything else as `nonEnum`.

## What the suites check

- Use-case secrets for all nine labels, generated shards, secret lengths, field order, framing, multi-byte and split-surrogate text, exact label bytes and all 256 secret bit flips.
- Seal and open for all eight add-on kinds: known answers, IV lengths from 1 to 60 bytes (an empty IV is rejected), plaintext lengths, empty AAD versus none, every tag bit, ciphertext bits, every prefix, wrong AAD, the full 8×8 label matrix, replay under another stanza ID, swapped senders, IV changes, and recovery after rejected input.
- Semantic poll-vote and event-response opens: empty votes, order and duplicates, 32 options, unknown protobuf fields, LID identities, label separation, and int64/int32 boundaries with presence kept.
- Option hashes with no Unicode normalization, trimming or case folding. Selection encoding and resolution, including all 16 subsets, every order of three options, duplicate names (resolved to the last option), and unknown hashes in strict and permissive modes.
- A tally state model: 3 options, 2 voters, 4 selections and 2 timestamps, giving all 4,368 arrival sequences of length 1 to 3. A stored vote is kept only when its `senderTimestampMs` is strictly greater than the arriving vote's, and an empty vote retracts. Voter order is not asserted.
- Unpadding over every final-byte value and every one-byte input. Pad bytes other than the last are not checked, and a zero pad removes nothing. Random padding is checked for its range and form only.
- Ephemeral durations: the three listed values plus zero, their neighbours, negatives, fractions, negative zero, NaN and infinities.
- Stanza-ID platform bits 17 to 21 on two backgrounds, radix prefixes, whitespace, signs and non-integer forms.
- Receipt types: the nine source keys, a missing type, unknown and wrongly cased types, the retry family, inherited object keys, and the `lid`/`feature-incapable` error downgrade.

## Running against a library

Write an adapter module that exports `createContractTransport()`. For a native process, use `connectNativeSubject` from [`support/conformance/process.ts`](../support/conformance/process.ts). Declare only the operations you really bind, with your exact commit and binding digest. Anything you don't declare comes back as `binding-unavailable` and stays a visible gap.

Select the three messaging suites together using the shared CLI.

```sh
bun scripts/conformance.ts --module /absolute/owned/adapter.ts \
  --suites wa.message.addon-crypto-v1,wa.message.poll-votes-v1,wa.message.envelope-policy-v1 \
  --receipts /absolute/private/receipts
```

[`reference-subject.ts`](../contracts/expansion-20261115/messaging/reference-subject.ts) is an authored control written with WebCrypto, which is a separate path from the runner's `node:crypto` oracle. It shows every operation's shape. [`reference-adapter.ts`](../contracts/expansion-20261115/messaging/reference-adapter.ts) wraps it for `--module`. It passes every test, and its sixteen mutations each fail their targeted tests. Neither file is WhatsApp or a library, and neither counts as evidence for one.

## Limits

- No WhatsApp or library run backs these files yet. The metadata records `originalExecuted: false` and `libraryExecuted: false`.
- The original add-on caller, its LID/PN fallback order, message-secret generation, reporting tokens, poll creation and add-option hashing, receipt aggregation and retry handling are not covered.
- The bound original closures have no static gate reads, but each depends on one provider data module. Their gate coverage stays blocked until that data is admitted for the selected revision.
- Passing tests show agreement on these inputs only. They don't establish server acceptance, delivery, rendering or cryptographic security.
