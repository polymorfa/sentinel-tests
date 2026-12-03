// Example adapter module for both CLIs: it launches the authored reference as a native
// JSON Lines process. A library maintainer copies this file and points it at their own adapter.
// PORTABILITY_REFERENCE_STORE names a retained private scratch directory (never /tmp).
import { connectNativeSubject } from '../../../../../support/conformance/process.ts';

export function createContractTransport() {
  const store = process.env.PORTABILITY_REFERENCE_STORE;
  if (
    !store ||
    !store.startsWith('/') ||
    store.startsWith('/tmp/') ||
    store.startsWith('/private/tmp/')
  )
    throw Error('Set PORTABILITY_REFERENCE_STORE to an absolute retained scratch directory.');
  const entry = new URL('./reference-subject.ts', import.meta.url).pathname;
  return connectNativeSubject(process.execPath, ['--no-env-file', entry, store]);
}
