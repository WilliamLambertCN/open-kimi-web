export const MOBILE_SESSION_IDS_PREFIX = '/__open-kimi-assets/mobile-session-ids-v1';

const row = /"div",\{key:(?<item>[\w$]+)\.id,class:[\w$]+\(\["(?<kind>srow(?: srow-flat)?)",\{cur:\k<item>\.id===/g;

export function patchMobileSessionIds(source, version) {
  if (!['2.8.0', '2.8.1'].includes(version) || !source.includes('__name:"MobileSwitcherSheet"')) return source;
  const matches = [...source.matchAll(row)];
  if (matches.length !== 2 || matches[0].groups.kind === matches[1].groups.kind) return source;
  return source.replace(row, (match, item) => match.replace(',class:', `,"data-okw-session-id":${item}.id,class:`));
}
