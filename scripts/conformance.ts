import { expansionCatalog } from '../contracts/expansion-20261115/catalog.ts';
import { criticalWirePackedSuite } from '../contracts/critical-wire-breadth-packed.contract.ts';
import { authenticatedStoreFaultV4Suite } from '../contracts/appstate-store-fault-v4.contract.ts';
import { authenticatedPublicationV3SuiteV2 } from '../contracts/appstate-authenticated-publication-v3.contract.ts';
import {
  authenticatedReplacementSuite,
  type AuthenticatedReplacementFixture,
} from '../contracts/critical-signal-client-authenticated-replacement-v2.contract.ts';
import replacementMetadata from '../metadata/contracts/critical-signal-client-authenticated-replacement-v2.json';
import { signalClientFailureStateSuite } from '../contracts/critical-signal-client-contract.ts';
import { appStateUnitV2Suite } from '../contracts/appstate-unit-publication-v2.contract.ts';
import { appStateUnitSuite } from '../contracts/appstate-unit-publication.contract.ts';
import { criticalGraphqlCallerSuiteV2 } from '../contracts/critical-graphql-caller-v2.contract.ts';
import { appStateCallerSuite } from '../contracts/appstate-caller-publication.contract.ts';
import { criticalWireUnsignedLengthSuite } from '../contracts/critical-wire-unsigned-length.contract.ts';
import { criticalSnapshotSuite } from '../contracts/critical-snapshot/verification.contract.ts';
import { criticalStoreSuite } from '../contracts/critical-store-atomicity.contract.ts';
import { criticalNoiseSuite } from '../contracts/critical-noise.contract.ts';
import { criticalCurveSuite } from '../contracts/critical-curve.contract.ts';
import { criticalWireJidSuite } from '../contracts/critical-wire-jid.contract.ts';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { subjectModuleUrl } from '../support/subject.ts';
import {
  contractTest,
  runContractSuite,
  digest,
  type ContractSuite,
} from '../support/conformance/runner.ts';
import type { SubjectConnection } from '../support/conformance/stdio.ts';
import { bytes } from '../support/conformance/values.ts';
import { criticalWireSuite } from '../contracts/critical-wire.contract.ts';
import { criticalWireAttributeSuite } from '../contracts/critical-wire-attributes.contract.ts';
import { criticalStateIntegritySuite } from '../contracts/critical-state/integrity.contract.ts';
import { criticalStateAuthenticationSuite } from '../contracts/critical-state/authentication.contract.ts';
import { criticalGraphQLSuite } from '../contracts/critical-graphql/mex-fatal-error.contract.ts';
import { criticalGraphqlCatalogV2Suite } from '../contracts/critical-graphql-catalog-v2.contract.ts';
import { criticalSignalV2Suite } from '../contracts/critical-signal-v2.contract.ts';
import { criticalSignalSessionSuite } from '../contracts/critical-signal-session-contract.ts';
import { criticalSenderKeyLifecycleSuite } from '../contracts/sender-key-lifecycle.contract.ts';
import { criticalSenderKeySuite } from '../contracts/critical-sender-key.contract.ts';
import { criticalSenderKeyCallerSuite } from '../contracts/critical-sender-key-callers.contract.ts';
import { criticalSenderKeyCallerV2Suite } from '../contracts/critical-sender-key-callers-v2.contract.ts';
import {
  criticalProtobufV2Suite,
  criticalProtobufV2Scope,
} from '../contracts/critical-protobuf-v2.contract.ts';
import {
  criticalWireUnicodeEncodeLowSuite,
  criticalWireUnicodeEncodeHighSuite,
  criticalWireUnicodeDecodeLowSuite,
  criticalWireUnicodeDecodeHighSuite,
  criticalWireUnicodeEdgesSuite,
} from '../contracts/critical-wire-unicode.contract.ts';
import { offlineProtocolSuite } from '../contracts/offline-protocol.contract.ts';
import { pqxdhSuite } from '../contracts/pqxdh.contract.ts';
const api = { bytes, contractTest };
type CatalogEntry =
  | { suite: ContractSuite; path: string }
  | { id: string; createSuite: () => ContractSuite; path: string };
function replacementSuite() {
  const setup = replacementMetadata.suiteSetup;
  if (
    setup.kind !== 'fixed-native-generated-synthetic-fixture@1' ||
    setup.fixture.kind !== 'native-authenticated-replacement-fixture@1' ||
    setup.fixtureRawSha256 !== '2b9a7bbc5f0ad375c1df2235b6d8b5638c53f9bd780cc1bb976bedfbd7e786a7' ||
    setup.fixtureBytes !== 4305 ||
    setup.fixtureLogicalSha256 !==
      'bb50105218320abdb827d92d26b0fb3c0488d64be505488b6f9ca78528e48c61' ||
    digest(JSON.stringify(setup.fixture)) !==
      'bb50105218320abdb827d92d26b0fb3c0488d64be505488b6f9ca78528e48c61' ||
    Object.keys(setup).sort().join(',') !==
      'fixture,fixtureBytes,fixtureLogicalSha256,fixtureRawSha256,kind'
  )
    throw Error('Fixed replacement suite setup changed');
  return authenticatedReplacementSuite(api, setup.fixture as AuthenticatedReplacementFixture);
}
const catalog: CatalogEntry[] = [
  ...expansionCatalog,
  { suite: offlineProtocolSuite(api), path: 'contracts/offline-protocol.contract.ts' },
  {
    id: 'wa.wire.packed-grammar-v1',
    createSuite: () => criticalWirePackedSuite(api),
    path: 'contracts/critical-wire-breadth-packed.contract.ts',
  },
  {
    id: 'wa.app-state-authenticated-store-fault-v4',
    createSuite: () => authenticatedStoreFaultV4Suite(api),
    path: 'contracts/appstate-store-fault-v4.contract.ts',
  },
  {
    id: 'wa.app-state-authenticated-publication-v3',
    createSuite: () => authenticatedPublicationV3SuiteV2(api),
    path: 'contracts/appstate-authenticated-publication-v3.contract.ts',
  },
  {
    id: 'wa.signal.client-authenticated-identity-replacement-v2',
    createSuite: replacementSuite,
    path: 'contracts/critical-signal-client-authenticated-replacement-v2.contract.ts',
  },
  {
    id: 'wa.signal.client-identity-failure-state',
    createSuite: () => signalClientFailureStateSuite(api),
    path: 'contracts/critical-signal-client-contract.ts',
  },
  {
    id: 'wa.signal.session-state',
    createSuite: () => criticalSignalSessionSuite(api),
    path: 'contracts/critical-signal-session-contract.ts',
  },
  {
    id: 'wa.app-state-unit-publication-v2',
    createSuite: () => appStateUnitV2Suite(api),
    path: 'contracts/appstate-unit-publication-v2.contract.ts',
  },
  {
    id: 'wa.app-state-unit-publication',
    createSuite: () => appStateUnitSuite(api),
    path: 'contracts/appstate-unit-publication.contract.ts',
  },
  {
    id: 'wa.graphql.caller-local',
    createSuite: () => criticalGraphqlCallerSuiteV2(api),
    path: 'contracts/critical-graphql-caller-v2.contract.ts',
  },
  {
    id: 'wa.app-state-caller-publication',
    createSuite: () => appStateCallerSuite(api),
    path: 'contracts/appstate-caller-publication.contract.ts',
  },
  {
    id: 'wa.wire.unsigned-length-v1',
    createSuite: () => criticalWireUnsignedLengthSuite(api),
    path: 'contracts/critical-wire-unsigned-length.contract.ts',
  },
  {
    id: 'wa.sender-key-lifecycle',
    createSuite: () => criticalSenderKeyLifecycleSuite(api),
    path: 'contracts/sender-key-lifecycle.contract.ts',
  },
  {
    id: 'wa.critical-wire-unicode.encode-low',
    createSuite: () => criticalWireUnicodeEncodeLowSuite(api),
    path: 'contracts/critical-wire-unicode.contract.ts',
  },
  {
    id: 'wa.critical-wire-unicode.encode-high',
    createSuite: () => criticalWireUnicodeEncodeHighSuite(api),
    path: 'contracts/critical-wire-unicode.contract.ts',
  },
  {
    id: 'wa.critical-wire-unicode.decode-low',
    createSuite: () => criticalWireUnicodeDecodeLowSuite(api),
    path: 'contracts/critical-wire-unicode.contract.ts',
  },
  {
    id: 'wa.critical-wire-unicode.decode-high',
    createSuite: () => criticalWireUnicodeDecodeHighSuite(api),
    path: 'contracts/critical-wire-unicode.contract.ts',
  },
  {
    id: 'wa.critical-wire-unicode.edges',
    createSuite: () => criticalWireUnicodeEdgesSuite(api),
    path: 'contracts/critical-wire-unicode.contract.ts',
  },
  {
    suite: criticalSenderKeyCallerV2Suite(api),
    path: 'contracts/critical-sender-key-callers-v2.contract.ts',
  },
  {
    suite: criticalSenderKeyCallerSuite(api),
    path: 'contracts/critical-sender-key-callers.contract.ts',
  },
  {
    suite: criticalSenderKeySuite(api),
    path: 'contracts/critical-sender-key.contract.ts',
  },
  {
    suite: criticalSignalV2Suite(api),
    path: 'contracts/critical-signal-v2.contract.ts',
  },
  {
    suite: {
      id: criticalProtobufV2Scope.id,
      version: criticalProtobufV2Scope.version,
      tests: criticalProtobufV2Suite(api),
    },
    path: 'contracts/critical-protobuf-v2.contract.ts',
  },
  {
    suite: criticalGraphqlCatalogV2Suite(api),
    path: 'contracts/critical-graphql-catalog-v2.contract.ts',
  },
  {
    suite: criticalWireJidSuite(api),
    path: 'contracts/critical-wire-jid.contract.ts',
  },
  {
    suite: criticalCurveSuite(api),
    path: 'contracts/critical-curve.contract.ts',
  },
  {
    suite: criticalNoiseSuite(api),
    path: 'contracts/critical-noise.contract.ts',
  },
  {
    suite: criticalStoreSuite(api),
    path: 'contracts/critical-store-atomicity.contract.ts',
  },
  {
    suite: criticalSnapshotSuite(api),
    path: 'contracts/critical-snapshot/verification.contract.ts',
  },
  {
    suite: criticalWireSuite(api),
    path: 'contracts/critical-wire.contract.ts',
  },
  {
    suite: criticalWireAttributeSuite(api),
    path: 'contracts/critical-wire-attributes.contract.ts',
  },
  {
    suite: criticalStateIntegritySuite(api),
    path: 'contracts/critical-state/integrity.contract.ts',
  },
  {
    suite: criticalStateAuthenticationSuite(api),
    path: 'contracts/critical-state/authentication.contract.ts',
  },
  {
    suite: criticalGraphQLSuite(api),
    path: 'contracts/critical-graphql/mex-fatal-error.contract.ts',
  },
  { suite: pqxdhSuite(), path: 'contracts/pqxdh.contract.ts' },
];
export function publicContractInventory() {
  const suites = catalog.map((entry) => {
    const suite = 'createSuite' in entry ? entry.createSuite() : entry.suite;
    return {
      id: suite.id,
      version: suite.version,
      cases: suite.tests.length,
      contract: entry.path,
    };
  });
  return {
    schemaVersion: 1,
    scope: 'authored shared CLI selections',
    suites,
    suiteCount: suites.length,
    caseSelections: suites.reduce((count, suite) => count + suite.cases, 0),
  };
}
/** Same Subject v2 assertion engine as Sentinel. Only operation/input frames reach an adapter. */
export async function runPublicContracts(options: {
  module: string;
  suites: string[];
  receipts?: string;
}) {
  const selectedEntries = catalog.filter((entry) =>
    options.suites.includes('createSuite' in entry ? entry.id : entry.suite.id),
  );
  if (
    !selectedEntries.length ||
    selectedEntries.length !== new Set(options.suites).size ||
    new Set(options.suites).size !== options.suites.length
  )
    throw Error('Select explicit registered suite IDs.');
  const selected = selectedEntries.map((entry) =>
    'createSuite' in entry ? { suite: entry.createSuite(), path: entry.path } : entry,
  );
  const loaded = await import(subjectModuleUrl(options.module));
  if (typeof loaded.createContractTransport !== 'function')
    throw Error('Adapter module must export createContractTransport().');
  const runs = [];
  const deadlineAt = Date.now() + 15 * 60 * 1000;
  for (const { suite, path } of selected) {
    const source = await readFile(new URL('../' + path, import.meta.url));
    const result = await runContractSuite(
      suite,
      source,
      () => loaded.createContractTransport() as Promise<SubjectConnection>,
      { deadlineAt },
    );
    for (const cell of result.cells) console.log(`${cell.status} ${cell.testId}`);
    runs.push(result);
  }
  const result = {
    kind: 'local-shared-contract-run',
    qualification: 'local-command-not-sentinel-sandbox-attestation',
    runs,
  };
  if (options.receipts) {
    const root = resolve(options.receipts);
    if (root.startsWith('/tmp/') || root.startsWith('/private/tmp/'))
      throw Error('Use a retained private receipt directory.');
    await mkdir(root, { recursive: true, mode: 0o700 });
    const data = JSON.stringify(result, null, 2) + '\n';
    await writeFile(join(root, digest(data) + '.json'), data, {
      flag: 'wx',
      mode: 0o600,
    });
  }
  return result;
}
if (import.meta.main && process.argv.length === 3 && process.argv[2] === '--list') {
  for (const entry of catalog) console.log('createSuite' in entry ? entry.id : entry.suite.id);
} else if (import.meta.main && process.argv.length === 3 && process.argv[2] === '--catalog') {
  console.log(JSON.stringify(publicContractInventory(), null, 2));
} else if (import.meta.main) {
  const args = process.argv.slice(2),
    flags: Record<string, string> = {};
  if (args.length % 2)
    throw Error(
      'Usage: bun scripts/conformance.ts --module OWNED_ADAPTER_TS --suites SUITE_ID[,ID] [--receipts PRIVATE_DIR]',
    );
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]!;
    if (!['--module', '--suites', '--receipts'].includes(key) || flags[key])
      throw Error('Unknown or duplicate CLI flag.');
    flags[key] = args[i + 1]!;
  }
  if (!flags['--module'] || !flags['--suites'])
    throw Error('Explicit module and suite selection required.');
  const result = await runPublicContracts({
    module: flags['--module'],
    suites: flags['--suites'].split(','),
    receipts: flags['--receipts'],
  });
  if (result.runs.some((run) => run.cells.some((c) => c.status !== 'pass'))) process.exitCode = 1;
}
