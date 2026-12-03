# App-state caller publication contracts

`wa.app-state-caller-publication` runs seven shared TypeScript assertions over
nineteen ordered steps. It checks authenticated forward application, stale and
lower-version publication, replay, tamper rejection, cold storage reads and
recovery after authentication failure. The contract source and metadata pin the
synthetic bytes and each test ID.

Run the same assertions against an owned Subject v2 adapter:

```sh
bun install --frozen-lockfile
bun scripts/conformance.ts --module /absolute/owned-adapter.ts --suites wa.app-state-caller-publication --receipts /absolute/private-receipts
```

The adapter module exports `createContractTransport()`. Its transport connects
the existing Subject v2 client to the implementation's native APIs. Operation
`wa.app-state.caller-publication@1` receives keys, selected index MACs and ordered
snapshot/patch inputs. Assertions and expected state never enter that transport.
Byte values use the protocol's `{$type:'bytes',base64:...}` representation.

Observations retain selected state before application, afterward and after a cold
reopen, alongside persistent application state and the actual event boundary.
Keep queued events distinct from dispatched events. An unavailable operation is
a binding gap; provider, loader and runtime faults are execution errors. Neither
counts as a passing contract.

The CLI retains local-command receipts. Sentinel's saved-job controller records
its own sandbox and source-context qualification separately. This finite suite
does not establish all versions, collections, concurrent schedules, transport,
server acceptance or cryptographic security. Decoder acceptance status remains a
separate requirement from publication integrity.

See [the executable assertions](../contracts/appstate-caller-publication.contract.ts)
and [the versioned scope](../metadata/contracts/appstate-caller-publication.json).
