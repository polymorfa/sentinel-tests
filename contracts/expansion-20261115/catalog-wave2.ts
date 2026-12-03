import { contractTest } from '../../support/conformance/runner.ts';
import { bytes } from '../../support/conformance/values.ts';
import { addressingWidSuite, addressingPresenceSuite } from './addressing/identity.contract.ts';
import { messagingSuites } from './messaging/messaging.contract.ts';
import { gateSuites } from './gates/gates.contract.ts';
import { protobufExpansionSuite } from './protobuf/schema-scalars-v1.contract.ts';
import { measurementSuite } from './measurement/wire-measurement.contract.ts';
import { mexExpansionCatalog } from './mex/registration.ts';

const api = { contractTest, bytes };
/** Fixed executable suites. Source admission and a target's supported operations are separate. */
export const expansionWave2Catalog = [
  ...[addressingWidSuite(api), addressingPresenceSuite(api)].map((suite) => ({
    suite,
    path: 'contracts/expansion-20261115/addressing/identity.contract.ts',
  })),
  ...messagingSuites.map((f) => ({
    suite: f.create(api),
    path: 'contracts/expansion-20261115/messaging/messaging.contract.ts',
  })),
  ...gateSuites(api).map((suite) => ({
    suite,
    path: 'contracts/expansion-20261115/gates/gates.contract.ts',
  })),
  {
    suite: protobufExpansionSuite(api),
    path: 'contracts/expansion-20261115/protobuf/schema-scalars-v1.contract.ts',
  },
  {
    suite: measurementSuite(api),
    path: 'contracts/expansion-20261115/measurement/wire-measurement.contract.ts',
  },
  ...mexExpansionCatalog.map((entry) => ({ suite: entry.createSuite(), path: entry.path })),
];
