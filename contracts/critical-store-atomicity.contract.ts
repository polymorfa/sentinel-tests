// Library-specific persistent-store policy. This is not a WhatsApp wire/crypto equivalence claim.
// Synthetic faults are authored SQLite controls. Expected state lives only in this shared TS source.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Context = {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
};
interface API {
  contractTest(
    id: string,
    run: (context: Context) => Promise<void>,
  ): { id: string; run(context: Context): Promise<void> };
  bytes(value: Uint8Array): Value;
}
export const criticalStoreOperation = 'library.app-state.store-atomicity@1';
export const criticalStoreSeeds = [0x53544f52, 0x41544f4d] as const;
export function criticalStoreSuite(api: API) {
  const generated = (seed: number, size: number) => {
    let state = seed >>> 0;
    return Uint8Array.from({ length: size }, () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state >>> 24;
    });
  };
  const mac = (index: number, seed: number) => {
    const id = new Uint8Array(32);
    id[0] = index >>> 8;
    id[1] = index & 255;
    id.set(generated(seed, 30), 2);
    return { indexMac: api.bytes(id), valueMac: api.bytes(generated((seed + index) >>> 0, 32)) };
  };
  const initialMACs = [mac(60000, criticalStoreSeeds[0]), mac(60001, criticalStoreSeeds[0])];
  const hash = (n: number) => api.bytes(new Uint8Array(128).fill(n));
  const initial = { version: '1', hash: hash(1), macs: initialMACs };
  const before = {
    version: '1',
    hash: hash(1),
    macs: initialMACs.map((m) => ({ version: '1', ...m })),
  };
  const diagnostics = {
    version: 'sentinel synthetic version fault',
    delete: 'sentinel synthetic delete fault',
    insert: 'sentinel synthetic insert fault',
    'insert-at-index': 'sentinel synthetic later batch fault',
  };
  const cases = [
    { id: 'commit-remove-retain-add', count: 1, fault: 'none', mode: 'atomic', remove: true },
    { id: 'commit-empty-mac-delta', count: 0, fault: 'none', mode: 'atomic', remove: false },
    ...(['version', 'delete', 'insert'] as const).map((fault) => ({
      id: 'rollback-' + fault + '-fault',
      count: 1,
      fault,
      mode: 'atomic',
      remove: true,
    })),
    {
      id: 'rollback-after-first-400-row-batch',
      count: 401,
      fault: 'insert-at-index',
      mode: 'atomic',
      remove: true,
    },
    ...[399, 400, 401].map((count) => ({
      id: 'commit-' + count + '-macs-and-reopen',
      count,
      fault: 'none',
      mode: 'atomic',
      remove: true,
    })),
    { id: 'outer-context-rollback', count: 1, fault: 'none', mode: 'outer-rollback', remove: true },
    ...(['version', 'delete', 'insert', 'insert-at-index'] as const).map((fault) => ({
      id: 'outer-context-rollback-' + fault + '-fault',
      count: fault === 'insert-at-index' ? 401 : 1,
      fault,
      mode: 'outer-rollback',
      remove: true,
    })),
  ];
  return {
    id: 'library.app-state.store-atomicity',
    version: 2,
    tests: cases.map((c) =>
      api.contractTest(
        'library.app-state.store-atomicity/' + c.id + '@1',
        async ({ subject, assert }) => {
          const added = Array.from({ length: c.count }, (_, i) => mac(i, criticalStoreSeeds[1]));
          const input = {
            collection: 'critical_block',
            initial,
            update: {
              version: '2',
              hash: hash(2),
              removedIndexMacs: c.remove ? [initialMACs[0]!.indexMac] : [],
              addedMacs: added,
            },
            mode: c.mode,
            fault: c.fault,
            faultIndexMac: c.fault === 'insert-at-index' ? added[400]!.indexMac : null,
          };
          const observed = await subject.invoke(criticalStoreOperation, input);
          assert.equal(
            typeof observed === 'object' && observed !== null && !Array.isArray(observed),
            true,
          );
          const out = observed as Record<string, Value>;
          assert.equal(out.before ?? null, before);
          const rejected = c.fault !== 'none' || c.mode === 'outer-rollback';
          assert.equal(out.status ?? null, rejected ? 'rejected' : 'accepted');
          assert.equal(
            out.errorClass ?? null,
            c.fault !== 'none'
              ? 'synthetic-storage-fault'
              : c.mode === 'outer-rollback'
                ? 'caller-rollback'
                : null,
          );
          assert.equal(
            out.syntheticDiagnostic ?? null,
            c.fault !== 'none'
              ? diagnostics[c.fault as keyof typeof diagnostics]
              : c.mode === 'outer-rollback'
                ? 'sentinel synthetic outer rollback'
                : null,
          );
          assert.equal(typeof out.diagnostic === 'string', true);
          if (c.fault !== 'none')
            assert.equal(
              (out.diagnostic as string).includes(diagnostics[c.fault as keyof typeof diagnostics]),
              true,
            );
          const committed = {
            version: '2',
            hash: hash(2),
            macs: [
              ...(c.remove ? before.macs.slice(1) : before.macs),
              ...added.map((m) => ({ version: '2', ...m })),
            ],
          };
          assert.equal(
            out.insideOuterTransaction ?? null,
            c.mode === 'outer-rollback' && c.fault === 'none' ? committed : null,
          );
          const expected = rejected ? before : committed;
          assert.equal(out.after ?? null, expected);
          assert.equal(out.afterReopen ?? null, expected);
        },
      ),
    ),
  };
}
