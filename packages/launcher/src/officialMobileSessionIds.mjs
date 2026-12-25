import { componentRegion } from './officialWebCapabilities.mjs';

const row = /"div",\{key:(?<item>[\w$]+)\.id,class:[\w$]+\(\["(?<kind>srow(?: srow-flat)?)",\{cur:\k<item>\.id===/g;
const id = '[\\w$]+';
const sessionStore = new RegExp(`\\bconst (?<store>${id})=${id}\\("kimi\\.sessions",\\(\\)=>\\{`, 'g');
const pinActions = new RegExp(`return\\{sessions:${id},activeSessionId:${id},pinnedSessionIds:(?<ids>${id}),` +
  `[^{}]{0,300}?pinSession:(?<pin>${id}),unpinSession:(?<unpin>${id}),` +
  `unpinSessions:${id},togglePinSession:${id}\\}\\}\\);function ${id}\\(\\)\\{return (?<store>${id})\\(${id}\\)\\}`, 'g');
const syncedPins = new RegExp(`\\.sidebarPinnedSessions\\],\\(\\)=>\\{(?<ids>${id})\\.value=${id}\\(\\)\\}\\)`, 'g');

function notifySyncedPins(setup, ids) {
  const matches = [...setup.matchAll(syncedPins)];
  if (matches.length !== 1 || matches[0].groups.ids !== ids) return setup;
  return setup.replace(matches[0][0], (match) => `${match.slice(0, -2)};globalThis.__okwSessionActions?.pinsChanged?.()})`);
}

export function patchOfficialSessionPins(source) {
  const stores = [...source.matchAll(sessionStore)];
  if (stores.length !== 1) return source;
  const start = stores[0].index;
  const actions = [...source.slice(start, start + 3000).matchAll(pinActions)];
  if (actions.length !== 1 || actions[0].groups.store !== stores[0].groups.store) return source;
  const at = start + actions[0].index;
  const setup = source.slice(start, at);
  if (setup.includes('__okwSessionActions?.connectPins?.(')) return source;
  const { ids, pin, unpin } = actions[0].groups;
  const register = `globalThis.__okwSessionActions?.connectPins?.(()=>${ids}.value,${pin},${unpin});`;
  return source.slice(0, start) + notifySyncedPins(setup, ids) + register + source.slice(at);
}

export function patchMobileSessionIds(source) {
  const region = componentRegion(source, 'MobileSwitcherSheet');
  const matches = [...region.matchAll(row)];
  if (matches.length !== 2 || matches[0].groups.kind === matches[1].groups.kind) return source;
  const patched = region.replace(row, (match, item) => match.replace(',class:', `,"data-okw-session-id":${item}.id,class:`));
  return source.replace(region, () => patched);
}
