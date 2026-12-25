import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync(new URL('../src/mobile/sessionActionsApi.js', import.meta.url), 'utf8');
const origin = 'https://fixture.invalid';
const sourceId = '28f63d66-f158-4bba-850e-3656b2b7bad0';
const forkId = 'fork_new-1';
const storageKey = 'kimi-web.pinned-sessions';
const bearer = 'Bearer fictional-only';
const envelope = (data = { id: forkId }, { code = 0, status = 200 } = {}) => new Response(JSON.stringify({
  code, msg: 'fixture-server-detail-not-for-display', data, request_id: 'fixture',
}), { status });
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
const at = (response, url, redirected = false) => Object.defineProperties(response, {
  url: { value: url }, redirected: { value: redirected },
});
class PopStateEvent extends Event {
  constructor(type) { super(type); this.state = null; }
}

function install({ path = `/sessions/${sourceId}?view=flat#fixture`, pinIds = [], connected = true, XMLHttpRequest } = {}) {
  const native = vi.fn(async () => envelope());
  const location = new URL(path, origin);
  const values = new Map([[storageKey, '["stale-pin"]'], ['kimi-web.pinned-workspaces', '["workspace-other"]'],
    ['kimi-web.auth-token', 'Bearer storage-must-not-be-read']]);
  const localStorage = {
    getItem: vi.fn((key) => values.get(key) ?? null),
    setItem: vi.fn((key, value) => values.set(key, String(value))),
  };
  const sessionStorage = { getItem: vi.fn(), setItem: vi.fn() };
  const locale = { value: 'en' };
  const window = Object.assign(new EventTarget(), { fetch: native, localStorage, sessionStorage, XMLHttpRequest,
    crypto: { randomUUID: vi.fn(() => 'fixture-request-id') },
    __okwLocale: { text: (zh, en) => locale.value === 'zh' ? zh : en },
  });
  const history = { pushState: vi.fn((_, __, path) => { location.href = new URL(path, location.href).href; }) };
  const timeout = vi.fn((milliseconds) => AbortSignal.timeout(milliseconds));
  const context = { window, location, history, localStorage, sessionStorage, URL, Request, Headers,
    AbortSignal: { timeout }, PopStateEvent, Error };
  runInNewContext(source, context);
  const authorize = async () => {
    await window.fetch('/api/v1/meta', { headers: { authorization: bearer } });
    native.mockClear();
  };
  const api = window.__okwSessionActions;
  const pinState = { ids: [...pinIds] };
  const pin = vi.fn((id) => { pinState.ids = [...new Set([...pinState.ids, id])]; });
  const unpin = vi.fn((id) => { pinState.ids = pinState.ids.filter((value) => value !== id); });
  const connect = () => api.connectPins(() => pinState.ids, pin, unpin);
  if (connected) connect();
  return { window, native, location, history, localStorage, sessionStorage, values, locale, context, timeout,
    api, authorize, pinState, pin, unpin, connect };
}

function xhrFixture() {
  class XMLHttpRequest extends EventTarget {}
  const open = vi.fn(() => 'fixture-open'); const send = vi.fn(() => 'fixture-send');
  Object.assign(XMLHttpRequest.prototype, { open, send });
  return { XMLHttpRequest, open, send };
}

describe('session action authorization and native fetch', () => {
  it('requires an observed Bearer without reading stored credentials and installs only once', async () => {
    const ui = install(); const fetch = ui.window.fetch; const api = ui.api;
    runInNewContext(source, ui.context);
    expect(ui.window.fetch).toBe(fetch); expect(ui.window.__okwSessionActions).toBe(api);
    await expect(api.read(sourceId)).rejects.toMatchObject({ code: 'auth' });
    await expect(api.fork(sourceId)).rejects.toMatchObject({ code: 'auth' });
    expect(ui.native).not.toHaveBeenCalled(); expect(ui.localStorage.getItem).not.toHaveBeenCalled();
    expect(ui.sessionStorage.getItem).not.toHaveBeenCalled();
  });
  it.each([
    ['non-API request', `${origin}/assets/config`, bearer],
    ['cross-origin request', 'https://other.invalid/api/v1/meta', bearer],
    ['Basic scheme', '/api/v1/meta', 'Basic fixture'], ['invalid Bearer', '/api/v1/meta', 'Bearer two words'],
    ['oversized Bearer', '/api/v1/meta', `Bearer ${'x'.repeat(4096)}`],
  ])('does not capture credentials from %s', async (_, url, authorization) => {
    const ui = install(); await ui.window.fetch(url, { headers: { authorization } }); ui.native.mockClear();
    await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code: 'auth' });
    expect(ui.native).not.toHaveBeenCalled(); expect(ui.localStorage.getItem).not.toHaveBeenCalled();
  });
  it('unions Request and init client headers without changing native arguments, promises or responses', async () => {
    const ui = install(); const response = envelope(); const promise = Promise.resolve(response);
    ui.native.mockReturnValueOnce(promise);
    const input = new Request(`${origin}/api/v1/meta`, { method: 'POST', body: 'native-body', headers: {
      authorization: bearer, 'x-kimi-client-id': 'fixture-client', 'x-kimi-client-version': 'old', cookie: 'native-only',
    } });
    const options = { headers: { 'x-kimi-client-name': 'Web', 'x-kimi-client-version': '2.4.1',
      'x-kimi-client-ui-mode': 'mobile', 'x-unrelated': 'do-not-copy' }, credentials: 'include' };
    expect(ui.window.fetch(input, options)).toBe(promise);
    expect(await promise).toBe(response); expect(ui.native).toHaveBeenCalledWith(input, options);
    expect(response.bodyUsed).toBe(false); expect(await input.text()).toBe('native-body');
    expect(input.headers.get('x-kimi-client-version')).toBe('old');
    await ui.window.fetch('https://other.invalid/api/v1/meta', { headers: {
      authorization: 'Bearer other-origin', 'x-kimi-client-id': 'other-client',
    } });
    await ui.api.fork(sourceId);
    expect(Object.fromEntries(ui.native.mock.calls.at(-1)[1].headers)).toEqual({
      authorization: bearer, 'content-type': 'application/json', 'x-kimi-client-id': 'fixture-client',
      'x-kimi-client-name': 'Web', 'x-kimi-client-version': '2.4.1', 'x-kimi-client-ui-mode': 'mobile',
      'x-request-id': 'fixture-request-id',
    });
    expect(ui.localStorage.setItem).not.toHaveBeenCalled(); expect(ui.sessionStorage.setItem).not.toHaveBeenCalled();
  });
});

it('does not wrap XHR or inspect an in-flight fetch upload while changing a pin', async () => {
  const xhr = xhrFixture(); const ui = install(xhr);
  expect(xhr.XMLHttpRequest.prototype.open).toBe(xhr.open);
  expect(xhr.XMLHttpRequest.prototype.send).toBe(xhr.send);
  const pending = Promise.withResolvers(); const response = envelope();
  const input = new Request(`${origin}/api/v1/files`, { method: 'POST', body: new FormData() });
  const requestClone = vi.spyOn(input, 'clone'); const responseClone = vi.spyOn(response, 'clone');
  ui.native.mockReturnValueOnce(pending.promise);
  expect(ui.window.fetch(input)).toBe(pending.promise);
  ui.api.setPinned(sourceId, true); expect(ui.pin).toHaveBeenCalledExactlyOnceWith(sourceId);
  pending.resolve(response); expect(await pending.promise).toBe(response);
  expect(ui.native).toHaveBeenCalledExactlyOnceWith(input);
  expect(input.bodyUsed).toBe(false); expect(response.bodyUsed).toBe(false);
  expect(requestClone).not.toHaveBeenCalled(); expect(responseClone).not.toHaveBeenCalled();
});

describe('official read and fork requests', () => {
  it('reads the exact source, forks once with empty JSON, and leaves source, route and preferences unchanged', async () => {
    const ui = install({ pinIds: [sourceId] }); await ui.authorize();
    const item = { id: sourceId, title: 'Source', metadata: { cwd: '/fixture/project' } };
    ui.native.mockResolvedValueOnce(envelope(item));
    const original = await ui.api.read(sourceId); const originalRecord = { ...ui.api.record(sourceId) };
    const [readUrl, readOptions] = ui.native.mock.calls[0];
    expect(readUrl).toBe(`/api/v1/sessions/${encodeURIComponent(sourceId)}`);
    expect(readOptions.method).toBe('GET'); expect(readOptions.body).toBeUndefined();
    const beforeRoute = ui.location.href; const beforeStorage = [...ui.values];
    const branch = await ui.api.fork(sourceId);
    const [url, options] = ui.native.mock.calls[1];
    expect(url).toBe(`/api/v1/sessions/${encodeURIComponent(sourceId)}:fork`);
    expect(options).toMatchObject({ method: 'POST', body: '{}', cache: 'no-store',
      credentials: 'same-origin', redirect: 'error' });
    expect(options.headers.get('authorization')).toBe(bearer);
    expect(options.headers.get('content-type')).toBe('application/json');
    expect(options.signal).toBeInstanceOf(AbortSignal); expect(ui.timeout.mock.calls).toEqual([[10000], [300000]]);
    expect(branch).toEqual({ id: forkId }); expect(original).toEqual(item);
    expect(ui.api.record(sourceId)).toEqual(originalRecord); expect(ui.api.record(forkId)).toBeUndefined();
    expect(ui.location.href).toBe(beforeRoute); expect([...ui.values]).toEqual(beforeStorage);
    expect(ui.history.pushState).not.toHaveBeenCalled(); expect(ui.native).toHaveBeenCalledTimes(2);
  });
  it.each([{ id: 'another-session' }, { id: 42 }, {}, { id: 'bad/id' }])(
    'rejects a read without the exact requested ID (%j)', async (data) => {
      const ui = install(); await ui.authorize(); ui.native.mockResolvedValueOnce(envelope(data));
      await expect(ui.api.read(sourceId)).rejects.toMatchObject({ code: 'invalid' });
      expect(ui.native).toHaveBeenCalledTimes(1);
    },
  );
  it('blocks a duplicate pending fork and releases the guard after failure without automatic retry', async () => {
    const ui = install(); await ui.authorize(); let reject;
    ui.native.mockReturnValueOnce(new Promise((_, fail) => { reject = fail; }));
    const first = ui.api.fork(sourceId); const failure = expect(first).rejects.toMatchObject({ code: 'unknown' });
    await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code: 'pending' });
    expect(ui.native).toHaveBeenCalledTimes(1); reject(new TypeError('fixture-offline')); await failure; await tick();
    expect(ui.native).toHaveBeenCalledTimes(1);
    await expect(ui.api.fork(sourceId)).resolves.toEqual({ id: forkId });
    expect(ui.native).toHaveBeenCalledTimes(2);
  });
});

describe('fork HTTP and official business failures', () => {
  it.each([
    [401, 0, 'auth'], [403, 0, 'auth'], [404, 0, 'unavailable'], [405, 0, 'unavailable'],
    [200, 40401, 'unavailable'], [200, 40901, 'busy'], [200, 40931, 'occupied'], [200, 40932, 'occupied'],
    [200, 50001, 'failed'], [500, 0, 'failed'],
  ])('reports HTTP %s / code %s as %s and never retries', async (status, code, expected) => {
    const ui = install(); await ui.authorize(); ui.native.mockResolvedValueOnce(envelope({}, { status, code }));
    await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code: expected }); await tick();
    expect(ui.native).toHaveBeenCalledTimes(1); expect(ui.history.pushState).not.toHaveBeenCalled();
    expect(ui.api.failure({ code: expected })).not.toContain('fixture-server-detail');
    expect(ui.location.pathname).toBe(`/sessions/${sourceId}`); expect(ui.localStorage.setItem).not.toHaveBeenCalled();
  });
  it.each([[401, 'auth'], [403, 'auth'], [404, 'unavailable'], [405, 'unavailable']])(
    'recognizes HTTP %s even when a proxy returns a non-JSON body', async (status, code) => {
      const ui = install(); await ui.authorize();
      ui.native.mockResolvedValueOnce(new Response('fixture proxy error', { status }));
      await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code });
      expect(ui.native).toHaveBeenCalledTimes(1);
    },
  );
});

describe('uncertain fork results and transport failures', () => {
  it.each([{}, { id: sourceId }, { id: 42 }, { id: 'bad/id' }])(
    'does not treat an unverified new ID as success (%j)', async (data) => {
      const ui = install(); await ui.authorize(); ui.native.mockResolvedValueOnce(envelope(data));
      await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code: 'unknown' }); await tick();
      expect(ui.native).toHaveBeenCalledTimes(1); expect(ui.location.pathname).toBe(`/sessions/${sourceId}`);
    },
  );
  it.each([['fork', 'unknown'], ['read', 'invalid']])('reports malformed JSON from %s as %s', async (method, code) => {
    const ui = install(); await ui.authorize(); ui.native.mockResolvedValueOnce(new Response('not json'));
    await expect(ui.api[method](sourceId)).rejects.toMatchObject({ code }); expect(ui.native).toHaveBeenCalledTimes(1);
  });
  it.each([['fork', 'unknown'], ['read', 'connection']])('does not retry %s after network failure', async (method, code) => {
    const ui = install(); await ui.authorize(); ui.native.mockRejectedValueOnce(new TypeError('fixture-offline'));
    await expect(ui.api[method](sourceId)).rejects.toMatchObject({ code }); await tick();
    expect(ui.native).toHaveBeenCalledTimes(1);
  });
  it.each([
    ['fork', 'unknown', `${origin}/login`, true], ['fork', 'unknown', 'https://other.invalid/api/v1/sessions/new', false],
    ['read', 'connection', `${origin}/login`, true],
  ])('rejects redirected %s responses without retry (%s, %s)', async (method, code, url, redirected) => {
    const ui = install(); await ui.authorize();
    ui.native.mockResolvedValueOnce(at(envelope({ id: method === 'fork' ? forkId : sourceId }), url, redirected));
    await expect(ui.api[method](sourceId)).rejects.toMatchObject({ code }); await tick();
    expect(ui.native).toHaveBeenCalledTimes(1); expect(ui.history.pushState).not.toHaveBeenCalled();
  });
  it('passes the fork deadline signal to fetch and treats its expiration as unknown without retry', async () => {
    const ui = install(); await ui.authorize();
    ui.timeout.mockImplementationOnce(() => AbortSignal.timeout(5));
    ui.native.mockImplementationOnce((_, { signal }) => new Promise((__, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), { once: true });
    }));
    await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code: 'unknown' });
    expect(ui.timeout).toHaveBeenCalledExactlyOnceWith(300000); expect(ui.native).toHaveBeenCalledTimes(1);
  });
});

describe('official session pins', () => {
  it('reads validated IDs and delegates both actions without touching the old browser-stored pins', () => {
    const ui = install({ pinIds: ['other', 'other', 'bad/id', null, 'x'.repeat(257)] });
    const listener = vi.fn(); ui.api.observe(listener);
    expect(ui.api.pins()).toEqual(['other']);
    ui.pinState.ids = ['other', 'late-pin'];
    ui.api.setPinned(sourceId, true); expect(ui.api.pins()).toEqual(['other', 'late-pin', sourceId]);
    ui.api.setPinned('other', false); expect(ui.api.pins()).toEqual(['late-pin', sourceId]);
    expect(ui.pin).toHaveBeenCalledExactlyOnceWith(sourceId); expect(ui.unpin).toHaveBeenCalledExactlyOnceWith('other');
    expect(ui.values.get(storageKey)).toBe('["stale-pin"]');
    expect(ui.localStorage.getItem).not.toHaveBeenCalled(); expect(ui.localStorage.setItem).not.toHaveBeenCalled();
    expect(listener).toHaveBeenCalledTimes(2); expect(ui.native).not.toHaveBeenCalled();
  });
  it('does not allow writes without an official store or valid row ID', () => {
    const ui = install({ connected: false, pinIds: ['other'] });
    expect(ui.api.canPin()).toBe(false); expect(ui.api.pins()).toEqual([]);
    expect(() => ui.api.setPinned(sourceId, true)).toThrow('unavailable');
    ui.connect(); expect(ui.api.canPin()).toBe(true);
    expect(() => ui.api.setPinned('../other', false)).toThrow('identity');
    expect(ui.pin).not.toHaveBeenCalled(); expect(ui.unpin).not.toHaveBeenCalled();
    expect(ui.localStorage.setItem).not.toHaveBeenCalled(); expect(ui.native).not.toHaveBeenCalled();
  });
  it('notifies for official preference updates, not stale local storage events', () => {
    const ui = install({ connected: false, pinIds: ['other'] }); const listener = vi.fn(); ui.api.observe(listener);
    ui.connect(); expect(listener).toHaveBeenCalledOnce();
    ui.window.dispatchEvent(Object.assign(new Event('storage'), { key: storageKey }));
    expect(listener).toHaveBeenCalledOnce();
    ui.pinState.ids = ['synced']; ui.api.pinsChanged();
    expect(ui.api.pins()).toEqual(['synced']); expect(listener).toHaveBeenCalledTimes(2);
  });
  it('reports a synchronous native failure without another write or claiming a changed state', () => {
    const ui = install({ pinIds: ['other'] }); const listener = vi.fn(); ui.api.observe(listener);
    ui.pin.mockImplementationOnce(() => { throw new Error('fixture-denied'); });
    expect(() => ui.api.setPinned(sourceId, true)).toThrow('pin');
    expect(ui.api.pins()).toEqual(['other']); expect(listener).not.toHaveBeenCalled();
    expect(ui.pin).toHaveBeenCalledExactlyOnceWith(sourceId); expect(ui.localStorage.setItem).not.toHaveBeenCalled();
  });
});

const workspace = { id: 'fixture-workspace', cwd: '/fixture/project' };
const pinnedV1 = { id: 'pin-1', title: 'Pinned', metadata: { cwd: workspace.cwd }, transcript: ['not-cached'] };
const pinnedV2 = { id: 'pin-1', meta: { title: 'Pinned' }, workspace, transcript: ['not-cached'] };
const unpinned = { id: 'not-pinned-1', meta: { title: 'Do not cache' }, workspace };

describe('bounded observation of pinned session metadata', () => {
  it.each([
    ['v1 flat', '/api/v1/sessions?include_archived=false', { items: [pinnedV1, unpinned] }],
    ['unified v1 flat', '/api/v1/sessions?archived=false&has_prompt=true',
      { items: [{ ...pinnedV1, metadata: undefined, cwd: workspace.cwd, activity: 'idle' }, unpinned],
        total: 51, has_more: true, next_page_token: 'next==' }],
    ['unified v1 grouped', '/api/v1/sessions?view=by_workspace&group_page_size=5&archived=false&page_token=next%3D%3D',
      { groups: [{ workspace_id: workspace.id, sessions: [pinnedV1, unpinned], total: 71 }], total: 51, has_more: false }],
    ['v2 flat', '/api/v2/sessions?view=flat', { items: [pinnedV2, unpinned] }],
    ['v2 grouped', '/api/v2/sessions?view=by_workspace', { groups: [{ workspace, sessions: [pinnedV2, unpinned] }] }],
  ])('projects only pinned ID, title and cwd from %s while leaving native bodies readable', async (_, url, data) => {
    const ui = install({ pinIds: ['pin-1'] }); const listener = vi.fn(); ui.api.observe(listener);
    const response = envelope(data); ui.native.mockResolvedValueOnce(response);
    expect(await ui.window.fetch(url)).toBe(response);
    await vi.waitFor(() => expect(ui.api.record('pin-1')).toEqual({ id: 'pin-1', title: 'Pinned', cwd: workspace.cwd }));
    expect(response.bodyUsed).toBe(false); expect((await response.json()).data).toEqual(data);
    expect(ui.api.record(unpinned.id)).toBeUndefined(); expect(listener).toHaveBeenCalledTimes(1);
    ui.native.mockResolvedValueOnce(envelope(data)); await ui.window.fetch(url); await tick();
    expect(listener).toHaveBeenCalledTimes(1); expect(ui.localStorage.setItem).not.toHaveBeenCalled();
    expect(ui.localStorage.getItem).not.toHaveBeenCalled();
    expect(ui.native).toHaveBeenCalledTimes(2);
  });
  it('does not replace local pinned metadata with a remote session sharing its ID', async () => {
    const ui = install({ pinIds: ['pin-1'] });
    ui.native.mockResolvedValueOnce(envelope({ items: [{ ...pinnedV1, host_id: 'fictional-remote' }],
      total: 1, has_more: false }));
    await ui.window.fetch('/api/v1/sessions?archived=false&hosts=include'); await tick();
    expect(ui.api.record('pin-1')).toBeUndefined();
    ui.native.mockResolvedValueOnce(envelope({ groups: [{ workspace_id: 'fictional-workspace',
      host_id: 'fictional-remote', sessions: [pinnedV1], total: 1 }], total: 1, has_more: false }));
    await ui.window.fetch('/api/v1/sessions?archived=false&view=by_workspace&hosts=include'); await tick();
    expect(ui.api.record('pin-1')).toBeUndefined(); expect(ui.native).toHaveBeenCalledTimes(2);
  });
  it('uses last_prompt or the exact ID as display fallbacks without caching other session fields', async () => {
    const ui = install({ pinIds: ['pin-1', 'pin-2'] });
    ui.native.mockResolvedValueOnce(envelope({ items: [
      { id: 'pin-1', meta: { last_prompt: 'Fixture prompt' }, workspace },
      { id: 'pin-2', title: 42, transcript: ['not-cached'] }, { id: 'bad/id', title: 'Invalid' },
    ] }));
    await ui.window.fetch('/api/v2/sessions');
    await vi.waitFor(() => expect(ui.api.record('pin-2')).toEqual({ id: 'pin-2', title: 'pin-2', cwd: '' }));
    expect(ui.api.record('pin-1')).toEqual({ id: 'pin-1', title: 'Fixture prompt', cwd: workspace.cwd });
    expect(ui.api.record('bad/id')).toBeUndefined();
  });
  it.each([
    ['/api/v1/sessions/pin-1/transcript/main', 'GET'], ['/api/v2/sessions/pin-1/transcript', 'GET'],
    ['/api/v1/sessions', 'POST'], ['https://other.invalid/api/v2/sessions', 'GET'],
    ['/api/v1/sessions?archived=true&fields=id,archived', 'GET'],
    ['/api/v1/sessions/pin-1/agents/main/turns', 'GET'],
  ])('never clones transcript, mutation or cross-origin responses (%s %s)', async (url, method) => {
    const ui = install({ pinIds: ['pin-1'] }); const response = envelope({ items: [pinnedV2] });
    const clone = vi.spyOn(response, 'clone'); ui.native.mockResolvedValueOnce(response);
    expect(await ui.window.fetch(url, { method })).toBe(response); await tick();
    expect(clone).not.toHaveBeenCalled(); expect(ui.api.record('pin-1')).toBeUndefined();
  });
});

describe('pin observation response and storage failures', () => {
  it.each([
    ['HTTP failure', () => envelope({ items: [pinnedV2] }, { status: 500 })],
    ['business failure', () => envelope({ items: [pinnedV2] }, { code: 50001 })],
    ['redirect', () => at(envelope({ items: [pinnedV2] }), `${origin}/login`, true)],
    ['foreign response', () => at(envelope({ items: [pinnedV2] }), 'https://other.invalid/api/v2/sessions')],
    ['invalid JSON', () => new Response('not json')],
  ])('does not cache metadata from %s', async (_, respond) => {
    const ui = install({ pinIds: ['pin-1'] }); const listener = vi.fn(); ui.api.observe(listener);
    const response = respond(); ui.native.mockResolvedValueOnce(response);
    expect(await ui.window.fetch('/api/v2/sessions')).toBe(response); await tick();
    expect(ui.api.record('pin-1')).toBeUndefined(); expect(listener).not.toHaveBeenCalled();
    expect(ui.localStorage.setItem).not.toHaveBeenCalled();
  });
  it('keeps native fetch successful when the official pin store is unavailable', async () => {
    const ui = install({ connected: false }); const response = envelope({ items: [pinnedV2] });
    ui.native.mockResolvedValueOnce(response);
    expect(await ui.window.fetch('/api/v1/sessions')).toBe(response); await tick();
    expect(ui.api.record('pin-1')).toBeUndefined(); expect(response.bodyUsed).toBe(false);
  });
});

describe('canonical session navigation and identity', () => {
  it('uses only public history and popstate, preserving query and hash', () => {
    const ui = install({ path: '/?view=flat#fixture' }); const listener = vi.fn();
    ui.window.addEventListener('popstate', listener); ui.api.navigate(forkId);
    expect(ui.history.pushState).toHaveBeenCalledExactlyOnceWith(null, '', `/sessions/${forkId}?view=flat#fixture`);
    expect(ui.location.pathname).toBe(`/sessions/${forkId}`); expect(ui.api.routeId()).toBe(forkId);
    expect(listener).toHaveBeenCalledTimes(1); expect(listener.mock.calls[0][0]).toBeInstanceOf(PopStateEvent);
    expect(ui.native).not.toHaveBeenCalled();
  });
  it.each([
    '/devices/fixture/sessions/source', '/devices/fixture', '/settings', '/sessions', '/sessions/source/extra',
    '/sessions/source:fork', '/sessions/bad%2Fid', '/sessions/%',
  ])('refuses navigation, reads and forks on unsupported route %s', async (path) => {
    const ui = install({ path }); await ui.authorize();
    expect(ui.api.routeSupported()).toBe(false); expect(ui.api.routeId()).toBeNull();
    expect(() => ui.api.navigate(forkId)).toThrow('identity');
    await expect(ui.api.read(sourceId)).rejects.toMatchObject({ code: 'identity' });
    await expect(ui.api.fork(sourceId)).rejects.toMatchObject({ code: 'identity' });
    expect(ui.native).not.toHaveBeenCalled(); expect(ui.history.pushState).not.toHaveBeenCalled();
  });
  it('decodes an exact canonical route and bounds IDs without accepting path syntax', async () => {
    const ui = install({ path: '/sessions/%66ixture_1-2/' }); await ui.authorize();
    expect(ui.api.routeId()).toBe('fixture_1-2'); expect(ui.api.routeSupported()).toBe(true);
    expect(ui.api.validId(sourceId)).toBe(true); expect(ui.api.validId('x'.repeat(256))).toBe(true);
    for (const id of ['', 'x'.repeat(257), 'bad/id', 'bad?id', 'bad%2Fid', '.', 42, null]) {
      expect(ui.api.validId(id)).toBe(false); expect(() => ui.api.navigate(id)).toThrow('identity');
      await expect(ui.api.fork(id)).rejects.toMatchObject({ code: 'identity' });
    }
    expect(ui.native).not.toHaveBeenCalled(); expect(ui.history.pushState).not.toHaveBeenCalled();
  });
});

describe('session action localized failure messages', () => {
  it('follows the shared locale dynamically without displaying raw server failures', () => {
    const ui = install();
    for (const [code, english, chinese] of [
      ['auth', 'Authorization', '授权'], ['identity', 'selected session', '所选会话'],
      ['pin', 'pinned status', '置顶状态'], ['busy', 'session is running', '仍在运行'],
      ['occupied', 'Another process', '其他进程'], ['unavailable', 'does not support', '不支持'],
      ['unknown', 'fork result is unknown', '分叉结果'], ['connection', 'Check the connection', '检查连接'],
      ['pending', 'already in progress', '正在分叉'], ['failed', 'original session was not replaced', '原会话未被替换'],
    ]) {
      const failure = { code, message: 'fixture-server-detail-not-for-display' };
      ui.locale.value = 'en'; expect(ui.api.failure(failure)).toContain(english);
      expect(ui.api.failure(failure)).not.toMatch(/[\u4e00-\u9fff]/);
      ui.locale.value = 'zh'; expect(ui.api.failure(failure)).toContain(chinese);
      expect(ui.api.failure(failure)).not.toContain(failure.message);
    }
    expect(ui.api.failure({ code: 'unexpected' })).toBe(ui.api.failure({ code: 'failed' }));
    delete ui.window.__okwLocale;
    expect(ui.api.failure({ code: 'pending' })).toBe('A fork is already in progress. Please wait.');
    expect(ui.native).not.toHaveBeenCalled();
  });
});
