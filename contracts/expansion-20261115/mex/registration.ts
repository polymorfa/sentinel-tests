// Ready-to-integrate catalog fragment for scripts/conformance.ts (integration owner applies it).
// Entries mirror the existing {id, createSuite, path} catalog shape; metadataPath is admission input.
import { contractTest, type ContractSuite } from '../../../support/conformance/runner.ts';
import { mexFatalSelectSuite } from './fatal-select.contract.ts';
import { mexIqErrorSuite } from './iq-error.contract.ts';
import { mexResultUtf8Suite } from './result-utf8.contract.ts';
import { mexPayloadValidateSuite } from './payload-validate.contract.ts';
import { mexVariablesJsonSuite } from './variables-json.contract.ts';
import { mexRequestTypedSuite } from './request-typed.contract.ts';
import { mexNativeClientSuite } from './native-client.contract.ts';
import { mexResponseOutcomeSuite } from './response-outcome.contract.ts';
import { mexIqStructureSuite } from './iq-structure.contract.ts';
import { mexServiceRequestSuite } from './service-request.contract.ts';
import { mexRetryBackoffSuite } from './retry-backoff.contract.ts';

const api = { contractTest };
const dir = 'contracts/expansion-20261115/mex/';
const meta = 'metadata/expansion-20261115/mex/';
export interface MexCatalogEntry {
  id: string;
  createSuite: () => ContractSuite;
  path: string;
  metadataPath: string;
  /** admitted-context: runnable on the existing admitted WA caller operations; new-operation: needs a new admitted context. */
  waBoundary: 'admitted-caller-operations' | 'new-operation';
}
const entry = (
  id: string,
  file: string,
  createSuite: () => ContractSuite,
  waBoundary: MexCatalogEntry['waBoundary'],
): MexCatalogEntry => ({
  id,
  createSuite,
  path: dir + file + '.contract.ts',
  metadataPath: meta + file + '.json',
  waBoundary,
});
export const mexExpansionCatalog: readonly MexCatalogEntry[] = [
  entry(
    'wa.mex-x.fatal-select',
    'fatal-select',
    () => mexFatalSelectSuite(api),
    'admitted-caller-operations',
  ),
  entry('wa.mex-x.iq-error', 'iq-error', () => mexIqErrorSuite(api), 'admitted-caller-operations'),
  entry(
    'wa.mex-x.result-utf8',
    'result-utf8',
    () => mexResultUtf8Suite(api),
    'admitted-caller-operations',
  ),
  entry(
    'wa.mex-x.payload-validate',
    'payload-validate',
    () => mexPayloadValidateSuite(api),
    'admitted-caller-operations',
  ),
  entry(
    'wa.mex-x.variables-json',
    'variables-json',
    () => mexVariablesJsonSuite(api),
    'admitted-caller-operations',
  ),
  entry(
    'wa.mex-x.request-typed',
    'request-typed',
    () => mexRequestTypedSuite(api),
    'new-operation',
  ),
  entry(
    'wa.mex-x.native-client',
    'native-client',
    () => mexNativeClientSuite(api),
    'new-operation',
  ),
  entry(
    'wa.mex-x.response-outcome',
    'response-outcome',
    () => mexResponseOutcomeSuite(api),
    'new-operation',
  ),
  entry('wa.mex-x.iq-structure', 'iq-structure', () => mexIqStructureSuite(api), 'new-operation'),
  entry(
    'wa.mex-x.service-request',
    'service-request',
    () => mexServiceRequestSuite(api),
    'new-operation',
  ),
  entry(
    'wa.mex-x.retry-backoff',
    'retry-backoff',
    () => mexRetryBackoffSuite(api),
    'new-operation',
  ),
];
