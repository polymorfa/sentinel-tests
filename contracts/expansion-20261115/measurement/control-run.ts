import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, isAbsolute } from 'node:path';
import { measurementSuite } from './wire-measurement.contract.ts';
import { createMeasurementControl } from './control-binding.ts';
import { contractTest, runContractSuite, digest } from '../../../support/conformance/runner.ts';
import { bytes } from '../../../support/conformance/values.ts';

/** Retained synthetic controls using the public shared engine. Never WA/library or sandbox evidence. */
export async function runMeasurementControls(directory: string) {
  if (
    !isAbsolute(directory) ||
    directory.split('/').includes('..') ||
    directory.startsWith('/tmp/') ||
    directory.startsWith('/private/tmp/')
  )
    throw Error('measurement-private-control-receipt-directory');
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const source = await readFile(new URL('./wire-measurement.contract.ts', import.meta.url));
  const results = [];
  for (const mutant of ['none', 'last-byte', 'empty-null', 'length-byte', 'error'] as const) {
    const run = await runContractSuite(
      measurementSuite({ contractTest, bytes }),
      source,
      async () => createMeasurementControl(mutant),
    );
    const receipt =
      JSON.stringify({ qualification: 'synthetic-controls-only', mutant, run }, null, 2) + '\n';
    const name = `synthetic-${mutant}-${digest(receipt)}.json`;
    await writeFile(join(directory, name), receipt, { flag: 'wx', mode: 0o600 });
    results.push({ mutant, file: name, sha256: digest(receipt), summary: run.summary });
  }
  return results;
}
if (import.meta.main) {
  const directory = process.argv[2];
  if (!directory) throw Error('Usage: bun control-run.ts PRIVATE_ARTIFACT_DIRECTORY');
  console.log(JSON.stringify(await runMeasurementControls(directory), null, 2));
}
