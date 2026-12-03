// Local runner for the MEX expansion suites until the integration owner adds the catalog fragment
// to scripts/conformance.ts. Same Subject v2 engine (support/conformance/runner.ts), same flags.
// Only operation/input frames reach the adapter; expected values stay in this process.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { subjectModuleUrl } from '../../../support/subject.ts';
import { runContractSuite, digest } from '../../../support/conformance/runner.ts';
import type { SubjectConnection } from '../../../support/conformance/stdio.ts';
import { mexExpansionCatalog } from './registration.ts';

export async function runMexExpansion(options: {
  module: string;
  suites: string[];
  receipts?: string;
}) {
  const selected = mexExpansionCatalog.filter((e) => options.suites.includes(e.id));
  if (
    !selected.length ||
    selected.length !== new Set(options.suites).size ||
    new Set(options.suites).size !== options.suites.length
  )
    throw Error('Select explicit registered MEX expansion suite IDs.');
  const loaded = await import(subjectModuleUrl(options.module));
  if (typeof loaded.createContractTransport !== 'function')
    throw Error('Adapter module must export createContractTransport().');
  const runs = [];
  const deadlineAt = Date.now() + 15 * 60 * 1000;
  for (const entry of selected) {
    const source = await readFile(new URL('../../../' + entry.path, import.meta.url));
    const result = await runContractSuite(
      entry.createSuite(),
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
    await writeFile(join(root, digest(data) + '.json'), data, { flag: 'wx', mode: 0o600 });
  }
  return result;
}
if (import.meta.main) {
  const args = process.argv.slice(2),
    flags: Record<string, string> = {};
  if (args.length % 2)
    throw Error(
      'Usage: bun contracts/expansion-20261115/mex/run.ts --module OWNED_ADAPTER_TS --suites SUITE_ID[,ID] [--receipts PRIVATE_DIR]',
    );
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i]!;
    if (!['--module', '--suites', '--receipts'].includes(key) || flags[key])
      throw Error('Unknown or duplicate CLI flag.');
    flags[key] = args[i + 1]!;
  }
  if (!flags['--module'] || !flags['--suites'])
    throw Error('Explicit module and suite selection required.');
  const result = await runMexExpansion({
    module: flags['--module'],
    suites: flags['--suites'].split(','),
    receipts: flags['--receipts'],
  });
  if (result.runs.some((run) => run.cells.some((c) => c.status !== 'pass'))) process.exitCode = 1;
}
