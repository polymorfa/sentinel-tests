import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  measurementSuite,
  measurementScope,
} from '../contracts/expansion-20261115/measurement/wire-measurement.contract.ts';
import { contractTest, runContractSuite } from '../support/conformance/runner.ts';
import { bytes } from '../support/conformance/values.ts';
import { createMeasurementControl as control } from '../contracts/expansion-20261115/measurement/control-binding.ts';

const suite = measurementSuite({ contractTest, bytes });
const source = await readFile(
  new URL(
    '../contracts/expansion-20261115/measurement/wire-measurement.contract.ts',
    import.meta.url,
  ),
);
test('measurement suite uses stable unique IDs and the full octet product', () => {
  assert.equal(suite.tests.length, 29);
  assert.equal(new Set(suite.tests.map((test) => test.id)).size, 29);
  assert.equal(measurementScope.generatedOctetValues, 256);
});
test('shared runner green calibration has 29 cells and 540 independent assertions', async () => {
  const result = await runContractSuite(suite, source, async () => control());
  assert.equal(result.summary.pass, 29);
  assert.equal(
    result.cells.reduce((sum, cell) => sum + cell.assertions.length, 0),
    540,
  );
  assert.ok(result.cells.every((cell) => cell.target?.kind === 'authored-fixture'));
});
for (const mutant of ['last-byte', 'empty-null', 'length-byte'] as const)
  test(`shared assertions kill ${mutant} mutation`, async () => {
    const result = await runContractSuite(suite, source, async () => control(mutant));
    assert.ok(result.summary['assertion-failed'] > 0);
    assert.equal(result.summary['execution-error'], 0);
  });
test('infrastructure errors stay separate from assertion failures', async () => {
  const result = await runContractSuite(suite, source, async () => control('error'));
  assert.equal(result.summary['execution-error'], 29);
  assert.equal(result.summary.pass, 0);
});
