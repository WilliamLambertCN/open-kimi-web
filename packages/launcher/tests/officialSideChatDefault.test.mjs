/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { patchSideChatDefault } from '../src/officialSideChatDefault.mjs';
import { cleanup, setup } from './testkit/sideChatModel.mjs';

afterEach(cleanup);
const fixture = `async function send(agent){try{const row=store.sessions.find(item=>item.id===sid),` +
  `model=picker().resolveSendModel(row?.model)??void 0,effort=thinking(sid,model);` +
  `if((await once(()=>api.submitPrompt(sid,{promptId:pid,content:text,agentId:agent,model:model,thinking:effort,` +
  `permissionMode:permission,planMode:false}))).status==="failed")throw new Error(pid);return!0}catch(error)` +
  `{return fail("sendSideChatPrompt",error),!1}}`;
function prepare(version, rows = [{ id: 'A', model: 'main' }]) {
  const env = setup({ subagentDefault: true });
  const getConfig = vi.fn().mockResolvedValue({ secondaryModel: { defaultModel: 'plain', defaultEffort: 'off' } });
  const submitPrompt = vi.fn().mockResolvedValue({ status: 'accepted' });
  const deviceApi = vi.fn(() => ({ getConfig }));
  const findSession = vi.fn().mockResolvedValue({ id: 'A', hostId: 'remote' });
  const fail = vi.fn();
  const build = env.view.Function('store', 'api', 'fail', `const sid='A',pid='id',text='hi',permission='manual';` +
    `const picker=()=>({resolveSendModel:value=>value??'main'}),thinking=(sid,id)=>id==='main'?'high':'low',once=f=>f();` +
    patchSideChatDefault(fixture, version) + ';return send');
  const send = build({ sessions: rows }, { submitPrompt, findSession, deviceApi }, fail);
  return { env, getConfig, submitPrompt, deviceApi, findSession, fail, send };
}

describe('native side-chat send defaults', () => {
  it.each(['2.8.0', '2.8.1'])('uses the current subagent config even before panel creation in %s', async version => {
    const p = prepare(version);
    expect(await p.send('new-side')).toBe(true);
    expect(p.deviceApi).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(p.submitPrompt).toHaveBeenCalledExactlyOnceWith('A', { promptId: 'id', content: 'hi', agentId: 'new-side',
      model: 'plain', thinking: 'off', permissionMode: 'manual', planMode: false });
    p.getConfig.mockResolvedValue({ secondaryModel: { model: 'fast', models: { plain: '', fast: '' } } });
    await p.send('new-side'); expect(p.submitPrompt.mock.lastCall[1]).toMatchObject({ model: 'fast', thinking: 'low' });
    p.getConfig.mockResolvedValue({}); await p.send('new-side');
    expect(p.submitPrompt.mock.lastCall[1]).toMatchObject({ model: 'main', thinking: 'high' });
  });
  it('uses the session owner when a remote row is already known or not yet listed', async () => {
    for (const rows of [[], [{ id: 'A', hostId: 'remote' }]]) {
      const p = prepare('2.8.1', rows); await p.send('side');
      expect(p.findSession).toHaveBeenCalledTimes(rows.length ? 0 : 1);
      expect(p.deviceApi).toHaveBeenCalledExactlyOnceWith('remote');
    }
  });
  it('does not submit the prompt on failure or silently fall back to the main model', async () => {
    const p = prepare('2.8.1'); p.getConfig.mockRejectedValue(new Error('fixture disconnected'));
    expect(await p.send('new-side')).toBe(false); expect(p.submitPrompt).not.toHaveBeenCalled();
    expect(p.fail).toHaveBeenCalledWith('sendSideChatPrompt', expect.any(Error));
  });
  it('keeps an explicit selection per chat and clearing the selection restores the dynamic default', async () => {
    const p = prepare('2.8.1'); p.env.tabs(['side', 'another']); await p.env.auth(); await p.env.api.load();
    p.env.api.select('A', 'side', { model: 'fast', effort: 'low' });
    await p.send('side'); expect(p.getConfig).not.toHaveBeenCalled();
    expect(p.submitPrompt.mock.lastCall[1]).toMatchObject({ model: 'fast', thinking: 'low' });
    await p.send('another'); expect(p.submitPrompt.mock.lastCall[1].model).toBe('plain');
    p.env.api.select('A', 'side', { model: null, effort: '' }); await p.send('side');
    expect(p.submitPrompt.mock.lastCall[1]).toMatchObject({ model: 'main', thinking: 'high' });
    p.env.api.select('A', 'side', { model: '', effort: '' }); await p.send('side');
    expect(p.submitPrompt.mock.lastCall[1].model).toBe('plain');
  });
  it('labels the default only when the official send path matched', async () => {
    for (const active of [false, true]) {
      const env = setup({ subagentDefault: active }); env.tabs(); await env.settle();
      expect(env.doc.querySelector('.okw-sidechat-model-trigger').textContent).toContain(active ? 'subagent' : 'main');
      env.locale('zh');
      expect(env.doc.querySelector('.okw-sidechat-model-trigger').textContent).toContain(active ? '子代理' : '主模型');
    }
  });
  it.each([[fixture, '2.7.2'], [fixture + fixture, '2.8.1'], [fixture.replace('sendSideChatPrompt', 'sendMain'), '2.8.0']])(
    'leaves unrecognized or ambiguous paths untouched (%#)', (source, version) => {
      expect(patchSideChatDefault(source, version)).toBe(source);
    });
});
