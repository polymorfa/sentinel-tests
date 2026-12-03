import { appstateExpansionSuites, type API } from './appstate.contract.ts';
/** Fixed trusted CLI integration fragment. It does not register code from an HTTP argument. */
export function appstateExpansionCatalog(api: API) {
  return appstateExpansionSuites(api).map((suite) => ({
    suite,
    path: 'contracts/expansion-20261115/appstate/appstate.contract.ts',
    metadataPath: `metadata/expansion-20261115/appstate/${suite.id}.json`,
  }));
}
