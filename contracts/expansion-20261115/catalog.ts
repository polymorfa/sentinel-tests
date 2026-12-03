import { appstateExpansionCatalog } from './appstate/catalog.ts';
import { groupsPublicCatalog } from './groups/catalog.ts';
import { historyCatalogFragment } from './history/catalog-fragment.ts';
import { callingCatalogFragment } from './calling/catalog.ts';
import { suiteFactories } from './channels-business/channels-business.contract.ts';
import { contractTest } from '../../support/conformance/runner.ts';
import { bytes } from '../../support/conformance/values.ts';
import { expansionWave2Catalog } from './catalog-wave2.ts';
import { expansionWave3Catalog } from './catalog-wave3.ts';

/** Root-owned fixed catalog composition. Adapters and implementation code remain outside assertions. */
export const expansionCatalog = [
  ...expansionWave3Catalog,
  ...expansionWave2Catalog,
  ...appstateExpansionCatalog({ contractTest }),
  ...groupsPublicCatalog,
  ...historyCatalogFragment,
  ...callingCatalogFragment(),
  ...suiteFactories.map((factory) => ({
    suite: factory({ contractTest, bytes }),
    path: 'contracts/expansion-20261115/channels-business/channels-business.contract.ts',
  })),
];
