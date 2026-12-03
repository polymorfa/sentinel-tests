import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, writeFile, rm } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { runPublicContracts } from '../scripts/conformance.ts';
import { connectNativeSubject } from '../support/conformance/process.ts';
import { SubjectClient } from '../support/conformance/client.ts';

test('portable native JSON Lines uses the same Subject v2 contract and does not attest OS sandboxing', async (t) => {
  const root = process.env.SENTINEL_TEST_WORK_DIR || join(homedir(), '.sentinel-tests', 'work');
  await mkdir(root, { recursive: true });
  const dir = await mkdtemp(join(root, 'native-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const protocol = new URL('../support/conformance/protocol.ts', import.meta.url).href;
  const source = `import {subjectServer} from ${JSON.stringify(protocol)};const target={id:'authored-empty-native',kind:'authored-fixture',pin:'synthetic',bindingSha256:'${'a'.repeat(64)}',operations:[],limitations:['Authored transport control, no library execution.']};const server=subjectServer({target,async invoke(){throw Error('must not invoke')}});let buffer='';for await(const chunk of Bun.stdin.stream()){buffer+=new TextDecoder().decode(chunk);let end;while((end=buffer.indexOf('\\n'))>=0){const request=JSON.parse(buffer.slice(0,end));buffer=buffer.slice(end+1);process.stdout.write(JSON.stringify(await server(request,new AbortController().signal))+'\\n');if(request.method==='subject.close')process.exit(0);}}`;
  const file = join(dir, 'native.ts');
  await writeFile(file, source);
  const connection = connectNativeSubject(process.execPath, ['--no-env-file', file]);
  const controller = new AbortController(),
    client = new SubjectClient(connection.transport, controller.signal);
  try {
    assert.equal((await client.open()).kind, 'authored-fixture');
    await assert.rejects(() => client.invoke('unbound.operation@1', null), /Binding unavailable/);
    await client.close();
    const closed = await connection.finish();
    assert.equal(closed.cleanup, 'native-process-exited');
    assert.equal(closed.containerCleanup, 'not-attested');
  } finally {
    controller.abort();
  }
});
test('public CLI rejects unknown and duplicate suite selections before loading adapter code', async () => {
  await assert.rejects(
    () => runPublicContracts({ module: '/not-loaded.ts', suites: ['not-registered'] }),
    /explicit registered/,
  );
  await assert.rejects(
    () =>
      runPublicContracts({
        module: '/not-loaded.ts',
        suites: ['wa.critical-wire', 'wa.critical-wire'],
      }),
    /explicit registered/,
  );
});
