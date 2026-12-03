# WAM wire contracts

`contracts/expansion-20261115/wam/wam-wire.contract.ts` holds four shared Subject v2 suites for
the WAM analytics binary format. The expected bytes come from the WAM record grammar, IEEE-754
binary64, WHATWG UTF-8 and a set of labelled source characterizations in the contract itself.
No target encoder, round trip or library table supplies an expected value. Adapters receive
operation inputs only.

| Suite                          | Operation                     | Tests | Probes |
| ------------------------------ | ----------------------------- | ----- | ------ |
| `wa.wam.web-record-numeric-v1` | `wa.wam.web-protocol.write@1` | 108   | 720    |
| `wa.wam.web-record-text-v1`    | `wa.wam.web-protocol.write@1` | 103   | 511    |
| `wa.wam.core-buffer-v1`        | `wa.wam.core-buffer.write@1`  | 168   | 310    |
| `wa.wam.stream-portable-v1`    | `wa.wam.stream.encode@1`      | 77    | 77     |

A test is one authored case. A probe is one independent sequence or buffer inside it; each probe
starts from a fresh writer. Running the same case on another target or control is a repetition,
and the counts are never added together.

## Operations

- `wa.wam.web-protocol.write@1` takes `{sequences:[{writes:[{fn,id,value,flag}]}]}` and returns,
  per sequence, `{bytes, size, thrown}`. `fn` is `global`, `event` or `field`. `flag` is
  "has fields to write" for events and "has more fields" for fields. A write that throws ends its
  sequence. The bytes written before the throw are returned with it.
- `wa.wam.core-buffer.write@1` takes `{cases:[{channel, streamId, sequence, initialGlobals,
writes}]}` with `global`, `event` (commit time in ms, id, value, typed fields) and `finalize`
  writes. Per case it returns `{constructed, thrown, bytes, size, key, hasEvents, isFinalized}`.
- `wa.wam.stream.encode@1` takes a header (protocol 5, stream 1, regular channel, sequence) and
  events with globals, commit time, id, weight and portable fields. It returns `{bytes, thrown}`.
  This is the common domain of the WhatsApp core buffer and library encoders.

JavaScript inputs are tagged (`{js:'number', special:'-0'}`, `{js:'undefined'}`, ...). This keeps
missing, undefined, null, zero, -0 and NaN distinct across languages. Portable stream values use
`int` (int32), `float`, `bool`, `str` and `null`.

## Scopes

Each test id carries `wire-grammar` or `source-characterization`. Grammar rows hold the record
layout every implementation shares. Characterization rows record reviewed WhatsApp decisions
that are not part of the data format, including:

- the web writer ignores booleans and objects;
- -0 is written as the zero record;
- non-int32 numbers are float64 on the web path and int64 on the core path;
- integer guards leave a partial prefix before they throw;
- a non-string in a string field is measured as zero bytes.

A failing characterization row means the source changed or a library diverges. It is not a
security or server-acceptance finding.

The E2eMessageSend weight rows inject weights for the four GKX 26258/26259 assignments as plain
inputs. The original gate resolution is not part of these operations.

## Running

The contract has no default target. The shared runner in `support/conformance/runner.ts`
executes a suite against an explicitly supplied binding, for example:

```ts
import { runContractSuite, contractTest } from './support/conformance/runner.ts';
import { bytes } from './support/conformance/values.ts';
import { wamWireSuites } from './contracts/expansion-20261115/wam/wam-wire.contract.ts';
```

`bun test tests/expansion-20261115-wam.test.ts` runs the unit and mutation controls:

- hand-written literal vectors;
- FIPS SHA-256 and platform UTF-8 cross-checks;
- metadata binding;
- wrong-observation and fault propagation for every row;
- an oracle-backed green control;
- five independent mutant encoders.

A mutant must be killed by the rows in its family. None of these controls is WhatsApp or library
evidence. Metadata for each suite lives in `metadata/expansion-20261115/wam/`.

## Limits

These suites cover local encoding only. Sink and server delivery, telemetry upload, sampling,
LibContext global deltas, buffer rotation, storage, workers and browser bootstrap are outside
them. Listed value classes are boundary probes, not exhaustive coverage of numbers, strings,
ids or write histories.
