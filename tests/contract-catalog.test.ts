import assert from 'node:assert/strict';
import test from 'node:test';
import { publicContractInventory } from '../scripts/conformance.ts';
import inventory from '../metadata/contract-catalog.json';

test('published inventory matches every selectable suite and its generated case count', () => {
  const actual = publicContractInventory();
  assert.deepEqual(actual, inventory);
  assert.equal(new Set(actual.suites.map((suite) => suite.id)).size, actual.suiteCount);
  assert.ok(actual.suites.every((suite) => suite.cases > 0));
});
