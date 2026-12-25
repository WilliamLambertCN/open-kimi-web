import { componentRegion } from './officialWebCapabilities.mjs';

const id = '[$A-Z_a-z][$\\w]*';
const groupProjection = new RegExp(
  `hasMore:!(?<offline>${id})&&\\((?<store>${id})\\(\\)\\.sessionsHasMoreByWorkspace\\[(?<workspace>${id})\\.id\\]\\?\\?!1\\),` +
  'loadingMore:!\\k<offline>&&\\(\\k<store>\\(\\)\\.sessionsLoadingMoreByWorkspace\\[\\k<workspace>\\.id\\]\\?\\?!1\\),' +
  `initialCount:(?<original>\\k<store>\\(\\)\\.sessionsInitialCountByWorkspace\\[\\k<workspace>\\.id\\]\\?\\?${id})(?=})`,
  'g',
);

function slicedRows(prefix, items, limit, active, { end, mapsIds = false }) {
  const mapIds = (name) => `\\.map\\((?<${name}>${id})=>\\k<${name}>\\.id\\)`;
  const appendMap = mapsIds ? mapIds('appendedRow') : '';
  const returnMap = mapsIds ? mapIds('visibleRow') : '';
  return new RegExp(
    `(?<head>${prefix}(?<rows>${id})=(?<items>${items})\\.slice\\(0,${limit}\\);)` +
    `if\\((?<active>${active})&&!\\k<rows>\\.some\\((?<row>${id})=>\\k<row>\\.id===\\k<active>\\)\\)\\{` +
    `const (?<extra>${id})=\\k<items>\\.find\\((?<candidate>${id})=>\\k<candidate>\\.id===\\k<active>\\);` +
    `if\\(\\k<extra>\\)return\\[\\.\\.\\.\\k<rows>,\\k<extra>\\]${appendMap}\\}` +
    `(?<tail>return \\k<rows>${returnMap}${end})`,
    'g',
  );
}

const desktopRows = slicedRows(
  `(?<limit>${id})=${id}\\(\\(\\)=>(?<props>${id})\\.visibleLimit\\(\\k<props>\\.group\\.workspace\\.id\\)` +
  `\\?\\?\\k<props>\\.group\\.initialCount\\),${id}=${id}\\(\\(\\)=>\\{const `,
  '\\k<props>\\.group\\.sessions', '\\k<limit>\\.value', '\\k<props>\\.activeId', { end: '\\}\\)' },
);
const keyboardRows = slicedRows(
  `function ${id}\\((?<group>${id})\\)\\{const (?<limit>${id})=${id}\\(\\k<group>\\.workspace\\.id\\)\\?\\?` +
  '\\k<group>\\.initialCount,',
  '\\k<group>\\.sessions', '\\k<limit>', `${id}\\.value`, { end: '\\}', mapsIds: true },
);
const sheetRows = slicedRows(
  `function (?<getLimit>${id})\\((?<arg>${id})\\)\\{return ${id}\\.value\\.get\\(\\k<arg>\\.workspace\\.id\\)` +
  `\\?\\?\\k<arg>\\.initialCount\\}function ${id}\\((?<group>${id})\\)\\{const `,
  '\\k<group>\\.sessions', '\\k<getLimit>\\(\\k<group>\\)', `${id}\\.activeId`, { end: '\\}' },
);
const mobileGroupRows = slicedRows(
  `${id}\\(\\(\\)=>\\{const `, `(?<props>${id})\\.items`, '\\k<props>\\.displayLimit', '\\k<props>\\.activeId',
  {
    end: `\\}\\)(?=,${id}=${id}\\(\\(\\)=>\\k<props>\\.items\\.length>\\k<props>\\.displayLimit` +
      '\\|\\|\\k<props>\\.group\\.hasMore)',
  },
);

function uniqueMatch(source, pattern) {
  const matches = [...source.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : null;
}

function patchRows(source, name, pattern) {
  const region = componentRegion(source, name);
  const match = uniqueMatch(region, pattern);
  if (!match) return null;
  const { head, tail } = match.groups;
  return source.replace(region, () => region.replace(match[0], () => head + tail));
}

export function patchOfficialProjectSessionLimit(source) {
  const unchanged = { text: source, patched: false };
  const projection = uniqueMatch(source, groupProjection);
  if (!projection) return unchanged;

  const desktop = patchRows(source, 'WorkspaceGroup', desktopRows);
  const keyboard = desktop && patchRows(desktop, 'SessionListPanel', keyboardRows);
  if (!keyboard) return unchanged;

  const hasSheet = source.includes('__name:"MobileSwitcherSheet"');
  const hasMobileGroup = source.includes('__name:"MobileSessionGroup"');
  if (hasSheet === hasMobileGroup) return unchanged;
  const mobile = hasSheet
    ? patchRows(keyboard, 'MobileSwitcherSheet', sheetRows)
    : patchRows(keyboard, 'MobileSessionGroup', mobileGroupRows);
  if (!mobile) return unchanged;

  const { original } = projection.groups;
  const capped = projection[0].replace(`initialCount:${original}`, () => `initialCount:Math.min(3,${original})`);
  return { text: mobile.replace(projection[0], () => capped), patched: true };
}
