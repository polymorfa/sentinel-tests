interface ExpectedContract {
  id: string;
  version: number;
  sha256: string;
  testIds: string[];
  operations: readonly string[];
  properties: readonly string[];
  gaps: readonly string[];
}
function list(value: unknown): value is string[] {
  return (
    Array.isArray(value) &&
    value.length > 0 &&
    value.every((v) => typeof v === 'string' && v.length > 0) &&
    new Set(value).size === value.length
  );
}
/** Admission checks the explicit immutable suite identity, never a filename convention. */
export function validateCriticalWireManifest(input: unknown, expected: ExpectedContract): void {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new TypeError('Contract manifest object required');
  const value = input as Record<string, unknown>;
  const keys = [
    'schemaVersion',
    'id',
    'version',
    'title',
    'file',
    'contractFile',
    'contractSha256',
    'operations',
    'testIds',
    'properties',
    'inputDomains',
    'gaps',
  ];
  if (
    Object.keys(value).some((key) => !keys.includes(key)) ||
    keys.some((key) => !Object.hasOwn(value, key))
  )
    throw new TypeError('Unknown or missing contract manifest fields');
  if (
    value.schemaVersion !== 1 ||
    value.id !== expected.id ||
    value.version !== expected.version ||
    value.file !== 'tests/critical-wire.test.ts' ||
    value.contractFile !== 'contracts/critical-wire.contract.ts' ||
    typeof value.title !== 'string' ||
    !value.title ||
    value.contractSha256 !== expected.sha256 ||
    !/^[a-f0-9]{64}$/.test(expected.sha256)
  )
    throw new TypeError('Contract manifest source or version mismatch');
  for (const key of ['operations', 'testIds', 'properties', 'gaps'])
    if (!list(value[key]))
      throw new TypeError('Contract manifest requires unique nonempty declarations');
  for (const key of ['operations', 'testIds', 'properties', 'gaps'] as const)
    if (JSON.stringify(value[key]) !== JSON.stringify(expected[key]))
      throw new TypeError('Contract manifest operation, test selection or scope mismatch');
  const domains = value.inputDomains;
  if (!domains || typeof domains !== 'object' || Array.isArray(domains))
    throw new TypeError('Contract input domains required');
  const d = domains as Record<string, unknown>;
  if (
    Object.keys(d).sort().join(',') !==
      'bytePayloadLengths,generatedPayloads,protobufAssignments,protobufFieldDomain,seed,truncatedPrefixes' ||
    JSON.stringify(d.bytePayloadLengths) !==
      JSON.stringify([0, 1, 2, 127, 128, 255, 256, 257, 4096]) ||
    d.generatedPayloads !== 16 ||
    d.seed !== 0x51e17e1 ||
    d.truncatedPrefixes !== 11 ||
    d.protobufAssignments !== 27 ||
    JSON.stringify(d.protobufFieldDomain) !== JSON.stringify(['absent', false, true])
  )
    throw new TypeError('Contract input-domain mismatch');
}
