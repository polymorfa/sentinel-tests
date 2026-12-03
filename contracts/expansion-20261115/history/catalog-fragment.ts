import { contractTest, type ContractSuite } from '../../../support/conformance/runner.ts';
import { bytes } from '../../../support/conformance/values.ts';
import {
  historyConfigSuite,
  historyOriginalSuite,
  historyLibrarySuite,
  historyDateSuite,
  historyDateContexts,
  historyOmissionSuite,
  historyOmissionContexts,
} from './history.contract.ts';
const api = { contractTest, bytes };
export const historyCatalogFragment: {
  id: string;
  createSuite: () => ContractSuite;
  path: string;
}[] = [
  { id: 'wa.history.config-v1', createSuite: () => historyConfigSuite(api) },
  { id: 'wa.history.original-boundaries-v1', createSuite: () => historyOriginalSuite(api) },
  { id: 'library.baileys.history-application-v1', createSuite: () => historyLibrarySuite(api) },
  ...historyDateContexts.map((context) => ({
    id: historyDateSuite(api, context).id,
    createSuite: () => historyDateSuite(api, context),
  })),
  ...historyOmissionContexts.map((context) => ({
    id: historyOmissionSuite(api, context).id,
    createSuite: () => historyOmissionSuite(api, context),
  })),
].map((entry) => ({ ...entry, path: 'contracts/expansion-20261115/history/history.contract.ts' }));
