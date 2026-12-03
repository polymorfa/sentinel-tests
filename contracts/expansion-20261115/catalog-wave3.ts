import { contractTest } from '../../support/conformance/runner.ts';
import { bytes } from '../../support/conformance/values.ts';
import { wamWireSuites } from './wam/wam-wire.contract.ts';
import { workersStorageQueuesSuite } from './workers-storage/queues.contract.ts';
import { valueFidelitySuite } from './portability/value-fidelity-v1.contract.ts';
import {
  sessionLifetimeNodeSuite,
  sessionLifetimeCurveSuite,
} from './portability/session-lifetime-v1.contract.ts';
import { signalSessionStoreSuite } from './portability/signal-session-store-v1.contract.ts';
const api = { contractTest, bytes };
export const expansionWave3Catalog = [
  ...wamWireSuites(api).map((suite) => ({
    suite,
    path: 'contracts/expansion-20261115/wam/wam-wire.contract.ts',
  })),
  {
    suite: workersStorageQueuesSuite(api),
    path: 'contracts/expansion-20261115/workers-storage/queues.contract.ts',
  },
  {
    suite: valueFidelitySuite(api),
    path: 'contracts/expansion-20261115/portability/value-fidelity-v1.contract.ts',
  },
  ...[sessionLifetimeNodeSuite(api), sessionLifetimeCurveSuite(api)].map((suite) => ({
    suite,
    path: 'contracts/expansion-20261115/portability/session-lifetime-v1.contract.ts',
  })),
  {
    suite: signalSessionStoreSuite(api),
    path: 'contracts/expansion-20261115/portability/signal-session-store-v1.contract.ts',
  },
];
