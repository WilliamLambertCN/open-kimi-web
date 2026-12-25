import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { patchMobileSessionIds, patchOfficialSessionPins } from '../src/officialMobileSessionIds.mjs';

const row = (item, kind) => `el("div",{key:${item}.id,class:cls(["${kind}",{cur:${item}.id===props.activeId}]),` +
  `onClick:()=>open(${item}.id)},children)`;
const grouped = row('session', 'srow');
const flat = row('$flat', 'srow srow-flat');
const source = `({__name:"MobileSwitcherSheet",render:()=>[${grouped},${flat}]})`;

describe('official mobile session row identities', () => {
  it('uses each official row key without inspecting the version', () => {
    const patched = patchMobileSessionIds(source);
    expect(patched).toBe(source.replaceAll(/key:([\w$]+\.id),/g, 'key:$1,"data-okw-session-id":$1,'));
    expect(patchMobileSessionIds(patched)).toBe(patched);
  });
  it.each([source.replace(flat, ''), source + source, source.replace(flat, `${flat},${grouped}`),
    source.replace(flat, grouped), source.replace('MobileSwitcherSheet', 'X'),
    source.replace('cur:session.id', 'cur:other.id')])('leaves incomplete or ambiguous contracts unchanged', (bundle) => {
    expect(patchMobileSessionIds(bundle)).toBe(bundle);
  });
  it('does not modify a matching row in another component', () => {
    const outside = `;({__name:"Other",render:()=>${grouped}})`;
    expect(patchMobileSessionIds(source + outside)).toBe(patchMobileSessionIds(source) + outside);
  });
});

const nativeStore = 'const store=defineStore("kimi.sessions",()=>{' +
  'const e=ref([]),t=ref(void 0),n=ref(saved());' +
  'watch([prefs.sidebarPinnedSessions],()=>{n.value=saved()});' +
  'function pin(id){n.value=[...n.value,id]}function unpin(id){n.value=n.value.filter(value=>value!==id)}' +
  'return{sessions:e,activeSessionId:t,pinnedSessionIds:n,pinSession:pin,unpinSession:unpin,' +
  'unpinSessions:unpin,togglePinSession:pin}});function sessions(){return store(pinia)};';

function officialEnvironment() {
  let onSync;
  let persisted = ['already-pinned'];
  return {
    globals: { defineStore: (_, setup) => setup, ref: (value) => ({ value }), pinia: {},
      saved: () => persisted, watch: (_, fn) => { onSync = fn; }, prefs: {} },
    sync(ids) { persisted = ids; onSync(); },
  };
}

const openStore = (bundle, globals) => runInNewContext(`${bundle};sessions()`, globals);

describe('official session store pin bridge', () => {
  it('shares native reads, pin and unpin with the actual store and notices authoritative preference updates', () => {
    const env = officialEnvironment();
    const connectPins = vi.fn(); const pinsChanged = vi.fn();
    const patched = patchOfficialSessionPins(nativeStore);
    expect(patchOfficialSessionPins(patched)).toBe(patched);
    const store = openStore(patched, { ...env.globals, __okwSessionActions: { connectPins, pinsChanged } });
    expect(connectPins).toHaveBeenCalledOnce();
    const [[read, pin, unpin]] = connectPins.mock.calls;
    expect(pin).toBe(store.pinSession); expect(unpin).toBe(store.unpinSession);
    expect(read()).toBe(store.pinnedSessionIds.value);
    pin('selected'); unpin('already-pinned'); expect(read()).toEqual(['selected']);
    env.sync(['new-preference']); expect(read()).toEqual(['new-preference']);
    expect(pinsChanged).toHaveBeenCalledOnce();
  });
  it('works without a preference watcher or the enhanced browser script', () => {
    const localStore = nativeStore.replace('watch([prefs.sidebarPinnedSessions],()=>{n.value=saved()});', '');
    const env = officialEnvironment(); const patched = patchOfficialSessionPins(localStore);
    expect(patched).toContain('connectPins'); expect(patched).not.toContain('pinsChanged');
    expect(openStore(patched, env.globals).pinnedSessionIds.value).toEqual(['already-pinned']);
    expect(openStore(patched, { ...env.globals, __okwSessionActions: {} }).pinnedSessionIds.value)
      .toEqual(['already-pinned']);
  });
  it.each([nativeStore + nativeStore, nativeStore.replace('unpinSession:', 'unknown:'),
    nativeStore.replace('return store(pinia)', 'return other(pinia)'),
    nativeStore.replace('"kimi.sessions"', '"unrelated"')])('does not bridge an unverified store contract', (bundle) => {
    expect(patchOfficialSessionPins(bundle)).toBe(bundle);
  });
});
