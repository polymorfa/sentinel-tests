# Groups, communities and participant authority

Seven ordinary TypeScript contract suites contain 538 authored cases and 918 Subject invocations. Ninety-six invocations are deterministic generated metadata probes. These are authored counts; no original WhatsApp or native library run is qualified by this artifact.

The operations are:

| Operation                             | Input                                                                    | Observation                                                     |
| ------------------------------------- | ------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `wa.groups.local-authority@1`         | Group kind, self role, four state bits                                   | Local subject/description/property/ephemeral permission results |
| `wa.groups.local-authority-history@1` | Kind, ordered role updates, state bits                                   | Permission results after every native model update              |
| `wa.groups.type-history@1`            | Ordered metadata field states                                            | Group kind after each update                                    |
| `wa.groups.invite-link-history@1`     | Ordered code values                                                      | Actual computed links, including null results                   |
| `wa.groups.mutation-identity@1`       | LID, optional PN/username, username permission and required gate context | Actual selected fields or ActionError                           |
| `wa.groups.binary-metadata@1`         | Synthetic binary-node response                                           | Actual native decoder fields with explicit property presence    |

The last operation currently has a private Baileys binding. The other operations have a private WhatsApp binding requiring an admitted original model/getter/provider realm. These are different implementation boundaries. An unbound operation remains unavailable. Library metadata decoding does not qualify WhatsApp model authority or server behavior.

The assertions exhaust the declared four-role/five-kind/four-Boolean authority product, 81 type inputs, directed role and kind transitions, all 64 ordered invite-code pairs, the two modeled username contexts and all 121 ordered participant-role words of length zero through four. Boundary cases cover duplicate identities, malformed responses, unknown roles, identifier alternatives, zero/nonfinite size observations, opaque Unicode codes and explicit property presence. The LCG32 generator uses seeds 1 through 16 and lengths 0, 1, 2, 7, 31 and 127. It supplements the declared finite domains; it does not close unbounded strings, numbers, input sizes or histories.

The tests distinguish missing properties, explicit undefined, null and values. Tagged `float64` values preserve negative zero and nonfinite numbers. Bytes and wide integers retain the shared Subject protocol's rules. Participant order and duplicates cannot be sorted away. Expectations remain in the runner; adapters receive only operations and inputs.

The private source review uses captured identities `whatsapp-1054085650` and `whatsapp-1054073855`, with primary/alternate hashes kept separate. These are archival identities. They make no claim about the current live release. Static gate analysis remains budget/provider incomplete, original assignment domains remain unknown and worker/cache/provider traces have not run. Boolean fixture assignments are synthetic model contexts, not observed server assignments.

Run the host-safe authored controls:

```sh
bun install --frozen-lockfile
bun check --no-script
bun lint
bun test tests/expansion-20261115-groups.test.ts
bun run validate
```

The controls run all authored assertions against explicitly synthetic fixtures, plus seven deliberate mutations, unavailable bindings and implementation faults. Their passing results establish runner/test controls only.

Run the group metadata suite with your adapter.

```sh
bun scripts/conformance.ts --module "$ADMITTED_GROUPS_TRANSPORT" --suites wa.groups.metadata-v1 --receipts "$PRIVATE_RECEIPTS"
```

`metadata/expansion-20261115/groups/coverage.json` retains the untested backlog: real membership notifications and persistence, query races, reparenting, address migration, join approval/revocation, removal/rejoin, sender-key/history access, server authorization, workers and restarts. Local permissions and decoded approval bits do not establish backend authority. Other libraries remain unbound.
