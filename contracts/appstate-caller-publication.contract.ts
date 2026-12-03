// Independently composed synthetic authenticated bytes; expectations never enter target adapters.
// Publication requirements are independent of a decoder's accepted/no-op/rejected status.
type Value = null | boolean | string | number | Value[] | { [key: string]: Value };
type Context = {
  subject: { invoke(operation: string, input: Value): Promise<Value> };
  assert: { equal(actual: unknown, expected: Value): void };
};
interface API {
  contractTest(
    id: string,
    run: (ctx: Context) => Promise<void>,
  ): { id: string; run(ctx: Context): Promise<void> };
}
const f = {
  base: {
    collection: 'critical_block',
    keys: [
      {
        id: { $type: 'bytes', base64: 'AQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyA=' },
        data: { $type: 'bytes', base64: 'AAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8=' },
      },
    ],
    inspectIndexMacs: [{ $type: 'bytes', base64: 'jm36heuhhmQaAXg9M45MZJLBgJkHfEtz6SGujRuyt8o=' }],
  },
  snap: {
    kind: 'snapshot',
    data: {
      $type: 'bytes',
      base64:
        'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD2dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
    },
    fault: 'none',
  },
  p2: {
    kind: 'patch',
    data: {
      $type: 'bytes',
      base64:
        'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAICAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPJO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD/C0A8HjyNIkUWXhdDJrVkz5Fnt0w28ZCIL+V494mGRjIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
    },
    fault: 'none',
  },
  badSnap: {
    kind: 'snapshot',
    data: {
      $type: 'bytes',
      base64:
        'CgIIARK8AQoiCiCObfqF66GGZBoBeD0zjkxkksGAmQd8S3PpIa6NG7K3yhJyCnABAQEBAQEBAQEBAQEBAQEBK5aYDkmL//1QsM4a+FIjP8V4O/1cKI7pk8641+cPbipHqOswYJjJUJjkDhw/NxtKFKsWZd3s8VbBzqf5syw/X7EUxEe6vBi7+FX+76vHQ1XcGEcpRnWPNl8LFyvza7jxGiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8gGiD3dRO6ecq6WZrsRtURnWHgy29rtOzgSZBINVUpAGCV+yIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
    },
    fault: 'none',
  },
  badPatch: {
    kind: 'patch',
    data: {
      $type: 'bytes',
      base64:
        'CgIIAhLBAQgAErwBCiIKII5t+oXroYZkGgF4PTOOTGSSwYCZB3xLc+khro0bsrfKEnIKcAICAgICAgICAgICAgICAgKQySHY1MNzETBYHJfg70sPDcH1gOvDodFs0ZpSCfhlYk5JiXxSLcRXgzD8Z2d1I4OQqZ8CsEICLQjIcmawtjb3VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4YaIgogAQIDBAUGBwgJCgsMDQ4PEBESExQVFhcYGRobHB0eHyAiIPJO5iNsQ326eoAPmV5BAoSxOo4mLzmlmdgMPBZxIHZkKiD+C0A8HjyNIkUWXhdDJrVkz5Fnt0w28ZCIL+V494mGRjIiCiABAgMEBQYHCAkKCwwNDg8QERITFBUWFxgZGhscHR4fIA==',
    },
    fault: 'none',
  },
  empty2: {
    kind: 'patch',
    data: {
      $type: 'bytes',
      base64:
        'CgIIAiIg8k7mI2xDfbp6gA+ZXkEChLE6jiYvOaWZ2Aw8FnEgdmQqIIHO4fHrk8kwL+VgzG2ZMfbN3UYAN2lAk6xnpmddBUf2MiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
    },
    fault: 'none',
  },
  lower1: {
    kind: 'patch',
    data: {
      $type: 'bytes',
      base64:
        'CgIIASIg1TQHRqNt0jvW5sjImzQzhYFtf85uy8YLfb+3GgzE9pgqIIDpKj7a0pQTiNoIU/znIJH4SA7sNtuC1LY48TYjnGO4MiIKIAECAwQFBgcICQoLDA0ODxAREhMUFRYXGBkaGxwdHh8g',
    },
    fault: 'none',
  },
  s1: {
    version: '1',
    hash: {
      $type: 'bytes',
      base64:
        'juB6Bm4KVIMCxz/sggrveLfCTckEcM+K2hdNc55EVOxOl2uxG6tO23aBRAoMfCC3luyg9ZJXYFHNz6whlGSvfMtEjbpim5LkHX/ijhbexBfCVnaO9Jqxt5VnNDmJNyPjUCuWzYvVTd1gbBJRskV6RVwKR8hidVE2YSF3MOhPR2k=',
    },
    macs: [{ $type: 'bytes', base64: 'sRTER7q8GLv4Vf7vq8dDVdwYRylGdY82XwsXK/NruPE=' }],
  },
  s2: {
    version: '2',
    hash: {
      $type: 'bytes',
      base64:
        'xRUjukV7YM+tP+RAkO872/k/t8BWmCHixCd4M5VKMoHnIsz7y8DTXErD9JeCXRmMFl1wGqXmAW3jhdvW1ZjvAq7i6EGyafkiwbOXun5GfUgvQv2m5RYfVIhBZ04a6yBsj/M8IhRj/KPPcaoaXZtVt21VaGjx5hTRJ165PO2B/40=',
    },
    macs: [{ $type: 'bytes', base64: 'VQ5YktMUIhWeI7EqM1tuk57JYRXA+4WuIq4K0W7Wt4Y=' }],
  },
};
const operation = 'wa.app-state.caller-publication@1';
type Cell = {
  status: Value;
  errorClass: Value;
  before: Value;
  after: Value;
  afterReopen: Value;
  beforePublication: Record<string, Value>;
  afterPublication: Record<string, Value>;
  reopenedPublication: Record<string, Value>;
};
const named = (value: string) => ({ type: 'string', value });
async function run(ctx: Context, steps: Value[]) {
  const value = (await ctx.subject.invoke(operation, { ...f.base, steps })) as { steps: Cell[] };
  ctx.assert.equal(value.steps.length, steps.length);
  return value.steps;
}
function settled(ctx: Context, cell: Cell, state: Value, name: string) {
  ctx.assert.equal(cell.after, state);
  ctx.assert.equal(cell.afterReopen, state);
  ctx.assert.equal(cell.afterPublication.persistentPushName, named(name));
  ctx.assert.equal(cell.reopenedPublication.persistentPushName, named(name));
}
function unchanged(ctx: Context, cell: Cell) {
  ctx.assert.equal(cell.after, cell.before);
  ctx.assert.equal(cell.afterReopen, cell.before);
  ctx.assert.equal(
    cell.afterPublication.persistentPushName,
    cell.beforePublication.persistentPushName,
  );
  ctx.assert.equal(
    cell.reopenedPublication.persistentPushName,
    cell.beforePublication.persistentPushName,
  );
  ctx.assert.equal(cell.afterPublication.events, []);
}
export const appStateCallerCases = [
  { id: 'forward-authenticated-application-and-cold-storage', steps: [f.snap, f.p2] },
  {
    id: 'stale-snapshot-selected-state-and-application-publication',
    steps: [f.snap, f.p2, f.snap],
  },
  { id: 'lower-version-patch-selected-state-and-publication', steps: [f.snap, f.p2, f.lower1] },
  { id: 'replayed-empty-patch-preserves-state-and-publication', steps: [f.snap, f.p2, f.empty2] },
  { id: 'tampered-snapshot-cannot-publish-over-live-state', steps: [f.snap, f.p2, f.badSnap] },
  { id: 'tampered-patch-cannot-publish-and-recovery-applies', steps: [f.snap, f.badPatch, f.p2] },
  {
    id: 'initial-authentication-failure-cannot-publish-and-recovery-applies',
    steps: [f.badSnap, f.snap],
  },
] as const;
export function appStateCallerSuite({ contractTest }: API) {
  return {
    id: 'wa.app-state-caller-publication',
    version: 1,
    tests: appStateCallerCases.map((c, index) =>
      contractTest('wa.app-state.caller-publication/' + c.id + '@1', async (ctx) => {
        const cells = await run(ctx, c.steps as unknown as Value[]);
        if (index === 0) {
          ctx.assert.equal(cells[0]!.status, 'accepted');
          settled(ctx, cells[0]!, f.s1, 'Synthetic fixture one');
          ctx.assert.equal(cells[1]!.status, 'accepted');
          settled(ctx, cells[1]!, f.s2, 'Synthetic fixture two');
        } else if (index < 4) {
          settled(ctx, cells[1]!, f.s2, 'Synthetic fixture two');
          settled(ctx, cells[2]!, f.s2, 'Synthetic fixture two');
        } else if (index === 4) {
          ctx.assert.equal(cells[2]!.status, 'rejected');
          unchanged(ctx, cells[2]!);
        } else if (index === 5) {
          ctx.assert.equal(cells[1]!.status, 'rejected');
          unchanged(ctx, cells[1]!);
          settled(ctx, cells[2]!, f.s2, 'Synthetic fixture two');
        } else {
          ctx.assert.equal(cells[0]!.status, 'rejected');
          unchanged(ctx, cells[0]!);
          settled(ctx, cells[1]!, f.s1, 'Synthetic fixture one');
        }
      }),
    ),
  };
}
