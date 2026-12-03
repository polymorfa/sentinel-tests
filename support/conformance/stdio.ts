import type { Transport } from './protocol.ts';
/** Portable process lifecycle seam; this interface does not attest OS sandboxing. */
export interface SubjectConnection {
  transport: Transport;
  finish(): Promise<{
    processExit: number | null;
    cleanup: string;
    containers: number;
    containerCleanup: string;
  }>;
}
