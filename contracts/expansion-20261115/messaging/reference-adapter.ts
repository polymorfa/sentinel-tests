// Adapter module for the shared conformance CLI (`--module`). It serves the authored reference
// control in-process; it is not WhatsApp or a library and does not attest an OS sandbox.
import { subjectServer } from '../../../support/conformance/protocol.ts';
import type { SubjectConnection } from '../../../support/conformance/stdio.ts';
import { referenceBinding } from './reference-subject.ts';

export function createContractTransport(): Promise<SubjectConnection> {
  return Promise.resolve({
    transport: subjectServer(referenceBinding()),
    finish: async () => ({
      processExit: null,
      cleanup: 'in-process-authored-reference',
      containers: 0,
      containerCleanup: 'not-applicable',
    }),
  });
}
