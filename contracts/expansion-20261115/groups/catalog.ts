import { groupsSuites } from './groups.contract.ts';
import { contractTest } from '../../../support/conformance/runner.ts';
/** Integration owner adds these rows to the existing CLI's fixed trusted catalog. */
export const groupsPublicCatalog = groupsSuites({ contractTest }).map((suite) => ({
  suite,
  path: 'contracts/expansion-20261115/groups/groups.contract.ts',
  metadataPath: `metadata/expansion-20261115/groups/${suite.id}.json`,
}));
