import fixture from '../fixtures/pqxdh/cases-v2.json' with { type: 'json' };
import { contractTest, type ContractSuite } from '../support/conformance/runner.ts';
import type { Value } from '../support/conformance/values.ts';

export function pqxdhSuite(): ContractSuite {
  return {
    id: fixture.id,
    version: fixture.version,
    tests: fixture.cases.map((row) =>
      contractTest(row.id, async ({ subject, assert }) => {
        assert.equal(
          await subject.invoke(row.operation, row.input as unknown as Value),
          row.expected as Value,
        );
      }),
    ),
  };
}
