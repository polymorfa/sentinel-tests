# Unicode raw-string contracts

The five Unicode entries are bounded execution partitions of one fixed-prefix
UTF-8 and wire-framing property. They share the exact same TypeScript assertion
source, SHA-256
`614613180284f4dc0563f26f0af1e708500f62954285e5d69991600f78cb3447`.
They are not five verified features or a claim of complete codec coverage.

For each direction, the full authored domain is **1,112,064 Unicode scalar
values**: U+0000 through U+10FFFF, excluding the 2,048 surrogate code points.
Enumeration includes NUL, noncharacters and unassigned values. Each string is
U+2603 followed by one scalar. This fixed prefix selects the stated raw-string
background; dictionary changes can change that premise and require investigation.
Arbitrary string sequences, other positions, dictionary/nibble/JID dispatch,
compression, callers and server acceptance remain outside this property.

| Explicit suite ID                      | Ordinals, end excluded          | Scalar inputs | Rows |
| -------------------------------------- | ------------------------------- | ------------: | ---: |
| `wa.critical-wire-unicode.encode-low`  | `[0, 1048576)`                  |     1,048,576 |  256 |
| `wa.critical-wire-unicode.encode-high` | `[1048576, 1112064)`            |        63,488 |   16 |
| `wa.critical-wire-unicode.decode-low`  | `[0, 1048576)`                  |     1,048,576 |  256 |
| `wa.critical-wire-unicode.decode-high` | `[1048576, 1112064)`            |        63,488 |   16 |
| `wa.critical-wire-unicode.edges`       | Separate length/recovery inputs |             — |   19 |

All entries have suite version 2. The two ordinal partitions join without gaps
or overlap for each direction. Ordinals below `0xD800` map directly to code
points; later ordinals add `0x800`. The denominator stays 1,112,064 when only one
partition is selected or an implementation cannot run it.

The oracle implements [RFC 3629 section 3](https://www.rfc-editor.org/rfc/rfc3629.html#section-3)
bit allocation and literal WAP raw-string framing independently. Four
[published UTF-8 examples](https://www.rfc-editor.org/rfc/rfc3629.html#section-7)
qualify that model. Decoded strings are observed as UTF-16 big-endian code units,
using the [UTF-16 mapping](https://www.rfc-editor.org/rfc/rfc2781.html#section-2.1).
Every valid-scalar packed output byte is compared directly. Assertions retain
compact equality, size, hashes and a bounded first mismatch; hashes do not
replace byte comparison. These are finite assertions, not a universal proof.

Use the existing [Subject v2 adapter interface](shared-contract-cli.md) and actual
native codec APIs. Expected outcomes and assertion code stay in the runner.
For manageable receipts, select one explicit partition per command:

```sh
bun scripts/conformance.ts --module ./adapters/my-library.ts --suites wa.critical-wire-unicode.encode-low --receipts ./private-receipts
```

Run the other four explicit IDs to cover the whole family. A local command does
not attest a Sentinel sandbox, a source/bootstrap context or automated revision
execution. Unsupported operations remain `binding-unavailable` and cause exit 1.
Missing providers, loaders, runtimes and unknown faults remain execution errors;
they must not become successful rejections or replacement implementations.

The observation operations are:

| Operation                          | Input and actual observation                                                                                                                             |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wa.node-unicode.encode-scalars@1` | `{offset,count}` with at most 4,096 scalar ordinals; encode the actual U+2603-prefixed strings and return `{count,records:bytes,errors}`.                |
| `wa.node-unicode.decode-packed@1`  | `{count,frames:bytes,includeRaw:false}`; decode the supplied independent wire inputs and return actual tag UTF-16BE records with native error indices.   |
| `wa.node-unicode.generated@1`      | Encode explicit UTF-16 units plus a repeated unit, or decode an explicit byte rope; return actual byte count, SHA-256, first 16 bytes and last 16 bytes. |

`bytes` means `{$type:'bytes',base64:'...'}`. A packed record is its unsigned
32-bit big-endian byte length followed by its bytes. An encode record contains
the actual complete stanza. A decode record contains the actual tag's UTF-16BE
bytes. Error records are empty and accompanied by the actual error's index and
diagnostic. Provider/bootstrap faults are not decoder rejection records.

Effective packed input is at most 65,536 bytes. Existing portable values allow
at most 100,000 base64 characters, and a Subject frame allows 256,000 bytes.
Generated encode input is bounded to 1,048,575 UTF-16 units, which can produce
about 3 MiB of UTF-8; generated decode rope input is bounded to 2 MiB. The exported
`maxExpandedBytes` field is not a universal encoded-output bound. The raw literal
length scenarios can produce about 4 MiB of UTF-16 observation bytes; their
summaries avoid sending that expanded data in one Subject frame. These bounds
do not qualify compressed input, decompression expansion or every native resource
path.

The edge partition checks payload lengths 254, 255, 256, 257, 65,535, 65,536,
1,048,575, 1,048,576 and 1,048,577. Large generated outputs use size, prefix,
suffix and full-output SHA-256 evidence rather than full-byte retention. Eleven
nonempty proper prefixes are followed by a valid frame in the same batch. That
observes subsequent public decoder calls, not rollback of a failed decoder's
cursor. Zero-byte decoder input remains a gap in this binding domain.

Malformed UTF-8 and unpaired UTF-16 behavior belongs in separate policy
characterization, outside the valid-scalar numerator. Declare native string
representation mappings and preserve actual observations. Unknown gate,
provider, bootstrap, current-revision and caller domains remain gaps even when
all finite scalar inputs pass. Statement/branch coverage and formal guarantees
are separate metrics.

Historical version 1 draft source and failed infrastructure evidence remain
unchanged outside this distribution. Version 2 records explicit partitions and
bounded packed evidence. Public artifact checks establish source/metadata/CLI
admission; actual pinned executions, scheduling, UI and release availability
require separate evidence. This package includes no vendor bundles, accounts,
credentials or private execution receipts.
