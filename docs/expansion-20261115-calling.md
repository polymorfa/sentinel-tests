# Calling contracts, version 1

Six executable factories are in `contracts/expansion-20261115/calling/contract.ts`. They define 456 parameterized rows and 1,369 input probes. These are authored tests awaiting original and native library execution. They are not 456 independently authored behavioral obligations or passing WhatsApp tests.

| Suite                          | Rows | Input probes | Boundary                                                                             |
| ------------------------------ | ---: | -----------: | ------------------------------------------------------------------------------------ |
| `wa.calling.state-v1`          |   52 |          702 | Ten call predicates, six video predicates, initial video state and predicate rereads |
| `wa.calling.boundaries-v1`     |   56 |          316 | Link URL construction and native bridge JSON parsing                                 |
| `wa.calling.offer-v1`          |   16 |           19 | Incoming offer placeholder parsing, fields and invalid envelopes                     |
| `library.calling.signaling-v1` |   75 |           75 | Native outbound builders, ordering, routing and latency                              |
| `library.calling.control-v1`   |   65 |           65 | Raise hand, screen share and call-link create ACK parsers                            |
| `library.calling.accept-v1`    |  192 |          192 | All 64 declared accept option combinations across three rate lists                   |

The row IDs and exact assertion hash are in the nested metadata files. The fixture domain file records the finite input model. All 16 call states are checked with false, true, null, absent, zero and one roles. The predicates use strict role booleans. All 256 ordered call-state pairs are supplied to the classifiers. Those pairs do not execute state-machine transitions. Video values include the source enum, selected unknown values, null, absent and a wrong type. Other numeric/string values and asynchronous schedules remain open.

The library suites call Meowcaller APIs at commit `c48c3e2a243c672c942cbf0c941d14161720d540`. They check Opus rate advertisements, H264 capability bytes and advertisement fields. They do not encode or decode media. Offer option combinations exhaust five flags; accept combinations exhaust six flags and the three declared rate lists. The latency rule characterizes native uint32 wraparound, without asserting a valid RTT policy. Native JID text comes from the library's actual `String` method; a zero device suffix is omitted by the pinned dependency. Empty relay bytes differ from an absent relay.

Operations supported by the authored adapters:

| Operation                             | Input                           | Output                               |
| ------------------------------------- | ------------------------------- | ------------------------------------ |
| `wa.calling.state-predicates@1`       | `{rows:[{state,role}]}`         | Ordered ten-Boolean rows             |
| `wa.calling.video-predicates@1`       | `{states:[value]}`              | Ordered six-Boolean rows             |
| `wa.calling.initial-video@1`          | `{rows:[{video,stopped}]}`      | Native enum integers                 |
| `wa.calling.link-url@1`               | `{rows:[{token,video}]}`        | Native strings or null               |
| `wa.calling.native-json@1`            | `{texts:[string]}`              | Native parsed values or null         |
| `wa.calling.offer-placeholder@1`      | `{nodes:[node]}`                | Native projected placeholder or null |
| `library.calling.build-stanza@1`      | Method and typed builder inputs | Native node projection               |
| `library.calling.encode-latency@1`    | `{rtt:uint32}`                  | Native decimal string                |
| `library.calling.parse-control@1`     | `{kind,node}`                   | Native parsed result or rejection    |
| `library.calling.parse-link-create@1` | `{node}`                        | Native token/media or rejection      |

Node projections contain `tag`, `attrs` and `content`. JID values use `{kind:'jid',text:string}`; bytes use the shared `{$type:'bytes',base64:string}` representation. `{$type:'absent'}` supplies an undefined argument to original leaf methods. Null, false, zero, empty strings, empty byte buffers and missing attributes are separate inputs. The private adapter receives no assertions or expected values.

Run authored controls with Bun 1.4.4:

```sh
bun test tests/expansion-20261115-calling.test.ts
bun check --no-script
bun lint contracts/expansion-20261115/calling tests/expansion-20261115-calling.test.ts
bun run validate
```

The local controls pass state and JSON rules through the existing Subject runner. All rows reject wrong observations and propagate infrastructure errors. Six targeted mutations check strict screening roles, unknown-peer video classification, absent tokens, false/zero and malformed-then-valid recovery. These controls execute authored code only.

Run a calling suite with a compatible adapter.

```sh
bun scripts/conformance.ts --module ./adapters/my-admitted-calling-subject.ts --suites library.calling.accept-v1 --receipts ./private-receipts
```

The local checks cover signaling and state inputs. Codec behavior, device calls and delivery need separate execution.
