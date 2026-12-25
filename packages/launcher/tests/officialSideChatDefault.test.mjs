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
const apiContract = 'class Router{deviceApi(host){return host===void 0?this.local:this.clientFor(host)}}' +
  'class Client{async findSession(id){const row=await this.http.get(`/sessions/${encodeURIComponent(id)}`,{hosts:"include"});' +
  'return row;}}';
function prepare(lazy, rows = [{ id: 'A', model: 'main' }]) {
  const env = setup({ subagentDefault: true });
  const getConfig = vi.fn().mockResolvedValue({ secondaryModel: { defaultModel: 'plain', defaultEffort: 'off' } });
  const submitPrompt = vi.fn().mockResolvedValue({ status: 'accepted' });
  const findSession = vi.fn().mockResolvedValue({ id: 'A', hostId: 'remote' });
  const deviceApi = vi.fn(() => ({ getConfig, findSession }));
  const fail = vi.fn();
  const source = apiContract + (lazy ? fixture.replace('api.submitPrompt', 'api().submitPrompt') : fixture);
  const build = env.view.Function('store', 'api', 'fail', `const sid='A',pid='id',text='hi',permission='manual';` +
    `const picker=()=>({resolveSendModel:value=>value??'main'}),thinking=(sid,id)=>id==='main'?'high':'low',once=f=>f();` +
    patchSideChatDefault(source) + ';return send');
  const api = { submitPrompt, deviceApi };
  const send = build({ sessions: rows }, lazy ? () => api : api, fail);
  return { env, getConfig, submitPrompt, deviceApi, findSession, fail, send };
}

describe('native side-chat send defaults', () => {
  it.each([false, true])('reads current subagent config before opening the panel (lazy API=%s)', async (lazy) => {
    const p = prepare(lazy);
    expect(await p.send('new-side')).toBe(true);
    expect(p.deviceApi).toHaveBeenCalledExactlyOnceWith(undefined);
    expect(p.submitPrompt).toHaveBeenCalledExactlyOnceWith('A', { promptId: 'id', content: 'hi', agentId: 'new-side',
      model: 'plain', thinking: 'off', permissionMode: 'manual', planMode: false });
    p.getConfig.mockResolvedValue({ secondaryModel: { model: 'fast', models: { plain: '', fast: '' } } });
    await p.send('new-side'); expect(p.submitPrompt.mock.lastCall[1]).toMatchObject({ model: 'fast', thinking: 'low' });
    p.getConfig.mockResolvedValue({}); await p.send('new-side');
    expect(p.submitPrompt.mock.lastCall[1]).toMatchObject({ model: 'main', thinking: 'high' });
  });
  it.each([[], [{ id: 'A', hostId: 'remote' }]].map((rows) => [rows]))(
    'uses the owner even when the remote session has not been listed (%j)', async (rows) => {
      const p = prepare(true, rows);
      expect(await p.send('side')).toBe(true);
      expect(p.findSession.mock.calls).toEqual(rows.length ? [] : [['A']]);
      expect(p.deviceApi.mock.calls).toEqual(rows.length ? [['remote']] : [[], ['remote']]);
    });
  it('does not submit the prompt on failure or silently fall back to the main model', async () => {
    const p = prepare(true); p.getConfig.mockRejectedValue(new Error('fixture disconnected'));
    expect(await p.send('new-side')).toBe(false); expect(p.submitPrompt).not.toHaveBeenCalled();
    expect(p.fail).toHaveBeenCalledWith('sendSideChatPrompt', expect.any(Error));
  });
  it('keeps an explicit selection per chat and clearing the selection restores the dynamic default', async () => {
    const p = prepare(true); p.env.tabs(['side', 'another']); await p.env.auth(); await p.env.api.load();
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
  it.each([fixture, apiContract + fixture + fixture,
    apiContract.replace('hosts:"include"', 'local:true') + fixture,
    apiContract + fixture.replace('sendSideChatPrompt', 'sendMain')])(
    'leaves missing owner routing, duplicate matches or other send paths untouched (%#)', (source) => {
      expect(patchSideChatDefault(source)).toBe(source);
    });
});
