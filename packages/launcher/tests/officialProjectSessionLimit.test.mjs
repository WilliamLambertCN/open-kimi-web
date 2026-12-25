import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';
import { patchOfficialProjectSessionLimit } from '../src/officialProjectSessionLimit.mjs';

const projection = [
  'function project(w){const offline=false;return{workspace:w,sessions:loaded,',
  'hasMore:!offline&&(store().sessionsHasMoreByWorkspace[w.id]??!1),',
  'loadingMore:!offline&&(store().sessionsLoadingMoreByWorkspace[w.id]??!1),',
  'initialCount:store().sessionsInitialCountByWorkspace[w.id]??initialPage}}',
].join('');
const desktopSlice = [
  'const $limit=computed(()=>p.visibleLimit(p.group.workspace.id)??p.group.initialCount),',
  'rows=computed(()=>{const list=p.group.sessions.slice(0,$limit.value);',
  'if(p.activeId&&!list.some(item=>item.id===p.activeId)){',
  'const extra=p.group.sessions.find(item=>item.id===p.activeId);if(extra)return[...list,extra]}return list}),',
].join('');
const desktop = [
  'const WorkspaceGroup={__name:"WorkspaceGroup",setup(p){', desktopSlice,
  'more=computed(()=>p.group.sessions.length>$limit.value||p.group.hasMore||p.group.loadingMore);',
  'return{rows,more}}};',
].join('');
const keyboard = [
  'const SessionListPanel={__name:"SessionListPanel",setup(){const limits=new Map;',
  'function visible(id){return limits.get(id)}',
  'function siblingIds(g){const n=visible(g.workspace.id)??g.initialCount,list=g.sessions.slice(0,n);',
  'if(selected.value&&!list.some(a=>a.id===selected.value)){',
  'const extra=g.sessions.find(b=>b.id===selected.value);if(extra)return[...list,extra].map(c=>c.id)}',
  'return list.map(a=>a.id)}',
  'function expand(g){const n=(visible(g.workspace.id)??g.initialCount)+pageStep;limits.set(g.workspace.id,n);',
  'g.sessions.length<n&&g.hasMore&&loadMore(g.workspace.id)}',
  'return{visible,siblingIds,expand,collapse:(id)=>limits.delete(id)}}};',
].join('');
const legacyMobile = [
  'const mobile={__name:"MobileSwitcherSheet",setup(p){const limits={value:new Map};',
  'function limit(g){return limits.value.get(g.workspace.id)??g.initialCount}',
  'function slice(g){const rows=g.sessions.slice(0,limit(g));if(p.activeId&&!rows.some(a=>a.id===p.activeId)){',
  'const extra=g.sessions.find(b=>b.id===p.activeId);if(extra)return[...rows,extra]}return rows}',
  'return{rows:computed(()=>slice(p.group)),expand(){limits.value.set(p.group.workspace.id,limit(p.group)+pageStep)}}}};',
].join('');
const modernMobile = [
  'const mobile={__name:"MobileSessionGroup",setup(p){const rows=computed(()=>{const shown=p.items.slice(0,p.displayLimit);',
  'if(p.activeId&&!shown.some(a=>a.id===p.activeId)){const extra=p.items.find(b=>b.id===p.activeId);',
  'if(extra)return[...shown,extra]}return shown}),',
  'more=computed(()=>p.items.length>p.displayLimit||p.group.hasMore||p.group.loadingMore);',
  'return{rows,more,expand(){p.displayLimit+=pageStep}}}};',
  'const parent={__name:"MobileSessionListView",prepare(g,query){return g.sessions.filter(a=>a.title.includes(query))}};',
].join('');
const fixture = (mobile) => [projection, desktop, keyboard, mobile,
  '({project,WorkspaceGroup,SessionListPanel,mobile,flat:loaded,pin:pinned,initialPage,',
  'search(q){return typeof parent==="undefined"?loaded.filter(a=>a.title.includes(q)):parent.prepare(project({id:"w"}),q)}})',
].join('');
const ids = (rows) => rows.map((row) => row.id);

function harness(mobile, initialCount) {
  const source = fixture(mobile);
  const { text, patched } = patchOfficialProjectSessionLimit(source);
  expect(patched).toBe(true);
  const loaded = ['d', 'b', 'e', 'a', 'c'].map((id) => ({ id, title: id === 'a' ? 'match' : 'other' }));
  const selected = { value: 'a' };
  const loadMore = vi.fn();
  const ui = runInNewContext(text, {
    loaded, pinned: { id: 'pinned' }, initialPage: 10, pageStep: 4, selected, loadMore,
    computed: (evaluate) => ({ get value() { return evaluate(); } }),
    store: () => ({
      sessionsInitialCountByWorkspace: { w: initialCount },
      sessionsHasMoreByWorkspace: { w: true }, sessionsLoadingMoreByWorkspace: {},
    }),
  });
  const group = ui.project({ id: 'w' });
  const panel = ui.SessionListPanel.setup();
  const view = ui.WorkspaceGroup.setup({ group, activeId: selected.value, visibleLimit: panel.visible });
  const mobileView = ui.mobile.setup({
    group, activeId: selected.value, items: group.sessions, displayLimit: group.initialCount,
  });
  return { ui, group, panel, view, mobileView, loadMore };
}

it.each([['desktop and legacy switcher', legacyMobile], ['desktop and split mobile list', modernMobile]])(
  'keeps the first three in native order on %s', (_label, mobile) => {
    const { ui, group, panel, view, mobileView, loadMore } = harness(mobile);
    expect(group.initialCount).toBe(3);
    expect(ui.initialPage).toBe(10);
    expect(ids(view.rows.value)).toEqual(['d', 'b', 'e']);
    expect(panel.siblingIds(group)).toEqual(ids(view.rows.value));
    expect(ids(mobileView.rows.value)).toEqual(['d', 'b', 'e']);
    expect(view.more.value).toBe(true);
    expect(ids(ui.flat)).toEqual(['d', 'b', 'e', 'a', 'c']);
    expect(ui.pin.id).toBe('pinned');
    expect(ids(ui.search('match'))).toEqual(['a']);

    panel.expand(group);
    expect(panel.visible('w')).toBe(7);
    expect(loadMore).toHaveBeenCalledExactlyOnceWith('w');
    expect(ids(view.rows.value)).toEqual(['d', 'b', 'e', 'a', 'c']);
    expect(panel.siblingIds(group)).toEqual(ids(view.rows.value));
    mobileView.expand();
    expect(ids(mobileView.rows.value)).toEqual(ids(view.rows.value));
    panel.collapse('w');
    expect(panel.siblingIds(group)).toEqual(['d', 'b', 'e']);
  },
);

it('keeps a lower native initial count and applies the cap independently for another project', () => {
  const { ui, group, view, mobileView } = harness(modernMobile, 2);
  expect(group.initialCount).toBe(2);
  expect(ids(view.rows.value)).toEqual(['d', 'b']);
  expect(ids(mobileView.rows.value)).toEqual(['d', 'b']);
  expect(ui.project({ id: 'another' }).initialCount).toBe(3);
});

it('returns the original source when a required structure is missing or ambiguous', () => {
  const source = fixture(modernMobile);
  const candidates = [
    fixture(''), source.replace('return[...list,extra].map', 'return[...list,extra].filter'),
    source.replace('p.items.find', 'flat.find'), source.replace(desktopSlice, desktopSlice.repeat(2)),
    source + projection, source + legacyMobile, source + modernMobile,
  ];
  for (const text of candidates) expect(patchOfficialProjectSessionLimit(text)).toEqual({ text, patched: false });
});

it('is idempotent', () => {
  const first = patchOfficialProjectSessionLimit(fixture(legacyMobile));
  expect(first.patched).toBe(true);
  expect(patchOfficialProjectSessionLimit(first.text)).toEqual({ text: first.text, patched: false });
});
