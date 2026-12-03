// Portability lane CLI. It reuses the shared assertion engine (`runContractSuite`) and the same
// adapter-module convention as scripts/conformance.ts; it is not a separate test language.
// Root integration adds these suites to the global catalog; until then this entry runs them.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { contractTest, digest, runContractSuite } from '../../../support/conformance/runner.ts';
import { bytes } from '../../../support/conformance/values.ts';
import { SubjectClient } from '../../../support/conformance/client.ts';
import type { SubjectConnection } from '../../../support/conformance/stdio.ts';
import { subjectModuleUrl } from '../../../support/subject.ts';
import { valueFidelityScope, valueFidelitySuite } from './value-fidelity-v1.contract.ts';
import {
  sessionLifetimeCurveScope,
  sessionLifetimeCurveSuite,
  sessionLifetimeNodeScope,
  sessionLifetimeNodeSuite,
} from './session-lifetime-v1.contract.ts';
import {
  signalSessionStoreScope,
  signalSessionStoreSuite,
} from './signal-session-store-v1.contract.ts';
import { checkSubjectProtocol, negotiateSuites, type KitConnection } from './subject-kit.ts';

const api = { contractTest, bytes };
export const portabilityCatalog = [
  {
    id: valueFidelityScope.id,
    operations: valueFidelityScope.operations,
    path: 'value-fidelity-v1.contract.ts',
    create: () => valueFidelitySuite(api),
  },
  {
    id: sessionLifetimeNodeScope.id,
    operations: sessionLifetimeNodeScope.operations,
    path: 'session-lifetime-v1.contract.ts',
    create: () => sessionLifetimeNodeSuite(api),
  },
  {
    id: sessionLifetimeCurveScope.id,
    operations: sessionLifetimeCurveScope.operations,
    path: 'session-lifetime-v1.contract.ts',
    create: () => sessionLifetimeCurveSuite(api),
  },
  {
    id: signalSessionStoreScope.id,
    operations: signalSessionStoreScope.operations,
    path: 'signal-session-store-v1.contract.ts',
    create: () => signalSessionStoreSuite(api),
  },
] as const;

/** Describe-only handshake: read the target descriptor without invoking any operation. */
async function describeTarget(open: () => Promise<SubjectConnection>) {
  const connection = await open();
  const controller = new AbortController();
  const client = new SubjectClient(connection.transport, controller.signal);
  try {
    return await client.open();
  } finally {
    await client.close().catch(() => {});
    controller.abort();
    await connection.finish().catch(() => {});
  }
}

export async function runPortability(options: {
  module: string;
  suites: string[];
  receipts?: string;
  protocolKit?: boolean;
  negotiateOnly?: boolean;
}) {
  const selected = portabilityCatalog.filter((entry) => options.suites.includes(entry.id));
  if (
    !selected.length ||
    selected.length !== options.suites.length ||
    new Set(options.suites).size !== options.suites.length
  )
    throw Error('Select explicit portability suite IDs.');
  const loaded = await import(subjectModuleUrl(options.module));
  if (typeof loaded.createContractTransport !== 'function')
    throw Error('Adapter module must export createContractTransport().');
  const open = () => loaded.createContractTransport() as Promise<SubjectConnection>;
  const target = await describeTarget(open);
  const instances = selected.map((entry) => ({ entry, suite: entry.create() }));
  const negotiation = negotiateSuites(
    target,
    instances.map(({ entry, suite }) => ({
      id: entry.id,
      operations: entry.operations,
      testIds: suite.tests.map((t) => t.id),
    })),
  );
  for (const row of negotiation)
    console.log(
      `${row.runnable ? 'runnable' : 'unsupported'} ${row.suiteId}` +
        (row.missingOperations.length ? ` missing=${row.missingOperations.join(',')}` : ''),
    );
  const runs = [];
  if (!options.negotiateOnly) {
    const deadlineAt = Date.now() + 15 * 60 * 1000;
    for (const { entry, suite } of instances) {
      const source = await readFile(new URL(entry.path, import.meta.url));
      // Unsupported suites still execute: each cell must record its own binding-unavailable result.
      const result = await runContractSuite(suite, source, open, { deadlineAt });
      for (const cell of result.cells) console.log(`${cell.status} ${cell.testId}`);
      runs.push(result);
    }
  }
  const kit = options.protocolKit
    ? await checkSubjectProtocol(open as () => Promise<KitConnection>, {
        probe: target.operations.includes('portability.value-shape@1')
          ? { operation: 'portability.value-shape@1', input: { values: [] } }
          : undefined,
      })
    : null;
  if (kit) for (const c of kit.checks) console.log(`kit:${c.status} ${c.id}`);
  const result = {
    kind: 'local-portability-contract-run',
    qualification: 'local-command-not-sentinel-sandbox-attestation',
    target,
    negotiation,
    runs,
    protocolKit: kit,
  };
  if (options.receipts) {
    const root = resolve(options.receipts);
    if (root.startsWith('/tmp/') || root.startsWith('/private/tmp/'))
      throw Error('Use a retained private receipt directory.');
    await mkdir(root, { recursive: true, mode: 0o700 });
    const data = JSON.stringify(result, null, 2) + '\n';
    await writeFile(join(root, digest(data) + '.json'), data, { flag: 'wx', mode: 0o600 });
  }
  return result;
}

if (import.meta.main) {
  const args = process.argv.slice(2),
    flags: Record<string, string> = {};
  const switches = new Set<string>();
  for (let i = 0; i < args.length; i++) {
    const key = args[i]!;
    if (key === '--protocol-kit' || key === '--negotiate-only') {
      switches.add(key);
      continue;
    }
    if (!['--module', '--suites', '--receipts'].includes(key) || flags[key] || i + 1 >= args.length)
      throw Error(
        'Usage: bun contracts/expansion-20261115/portability/run.ts --module OWNED_ADAPTER_TS --suites ID[,ID] [--receipts PRIVATE_DIR] [--protocol-kit] [--negotiate-only]',
      );
    flags[key] = args[++i]!;
  }
  if (!flags['--module'] || !flags['--suites'])
    throw Error('Explicit module and suite selection required.');
  const result = await runPortability({
    module: flags['--module'],
    suites: flags['--suites'].split(','),
    receipts: flags['--receipts'],
    protocolKit: switches.has('--protocol-kit'),
    negotiateOnly: switches.has('--negotiate-only'),
  });
  if (
    result.runs.some((run) => run.cells.some((c) => c.status !== 'pass')) ||
    (result.protocolKit?.summary.requiredFailures ?? 0) > 0
  )
    process.exitCode = 1;
}
