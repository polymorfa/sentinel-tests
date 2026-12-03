// Catalog fragment for scripts/conformance.ts, in its existing CatalogEntry shape. The shared
// integration owner merges these entries; this lane does not edit the global CLI catalog.
import { contractTest } from '../../../support/conformance/runner.ts';
import { bytes } from '../../../support/conformance/values.ts';
import { messagingSuites } from './messaging.contract.ts';

export const messagingCliCatalog = messagingSuites.map(({ scope, create }) => ({
  id: scope.id,
  createSuite: () => create({ bytes, contractTest }),
  path: 'contracts/expansion-20261115/messaging/messaging.contract.ts',
}));
