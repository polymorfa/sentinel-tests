import { callingSuites } from './contract.ts';
import { contractTest } from '../../../support/conformance/runner.ts';
/** Integration fragment for the existing fixed CLI catalog. No arbitrary import or selector. */
export const callingCatalogFragment = () =>
  callingSuites({ contractTest }).map((suite) => ({
    suite,
    path: 'contracts/expansion-20261115/calling/contract.ts',
    metadataPath: `metadata/expansion-20261115/calling/${suite.id}.json`,
  }));
