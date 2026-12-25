import { componentRegion } from './officialWebCapabilities.mjs';

const id = '[\\w$]+';
const capture = (name) => `(?<${name}>${id})`;
const ref = (name) => `\\k<${name}>`;
const bridge = 'globalThis.__okwModelControls';
const mobilePage = new RegExp(`(?<title>${capture('page')}\\.value==="providers"\\?${capture('translate')}\\(` +
  `"settings\\.tabs\\.providers"\\))`, 'g');
const mobileMainRow = new RegExp(`${capture('node')}\\("button",\\{type:"button",` +
  `class:"pref-row pref-line-btn pref-conversation-entry",onClick:[^{}]{1,160}\\},\\[` +
  `[^;]{1,350}?"mobile\\.tabSessions"[^;]{1,240}?"aria-hidden":"true"\\}\\)\\]\\)`, 'g');
const mobileProvider = new RegExp(`(?<providerPage>${capture('page')}\\.value==="providers"\\?` +
  `\\(${id}\\(\\),${id}\\("div",${id},\\[${capture('component')}\\(${capture('unref')}\\(${id}\\),` +
  `\\{onLogin:[^{}]+\\}\\)\\]\\)\\):${id}\\("",!0\\))`, 'g');
const mobileModelRow = new RegExp(`${capture('node')}\\("button",\\{type:"button",class:"srow",onClick:${id}\\},` +
  `\\[${ref('node')}\\("span",${id},\\[${ref('node')}\\("span",${id},` +
  `${id}\\(${id}\\(${id}\\)\\("status\\.statusModel"\\)\\),1\\)[^;]{1,190}?"›",-1\\)\\)\\]\\)`, 'g');
const desktopComposerSection = new RegExp(`${capture('node')}\\("section",${id},\\[` +
  `${ref('node')}\\("h3",${id},${id}\\(${id}\\(${id}\\)\\("settings\\.composerSection"\\)\\),1\\),`, 'g');
const desktopPool = new RegExp(
  `config:${id}\\.config\\.secondaryModel,groups:${id}\\.value,"model-info-by-id":${id}\\.value,onUpdate:${id}`, 'g');
const poolComponent = new RegExp(`${id}\\(${id}\\(${capture('pool')}\\),\\{key:0,${desktopPool.source}\\}`, 'g');
const desktopPoolRow = new RegExp(`${id}\\.config\\?\\(${id}\\(\\),${poolComponent.source}` +
  `,null,8,\\["config","groups","model-info-by-id"\\]\\)\\):${id}\\("",!0\\),`, 'g');
const catalogGroups = new RegExp(`${id}\\(\\(\\)=>${capture('group')}\\(${id}\\.value,${id},` +
  `${capture('catalog')}\\.providers\\)\\)`, 'g');
const catalogStore = new RegExp(`[,;]${capture('catalog')}=${capture('store')}\\(\\),\\{vibrancy:`, 'g');
const descriptionEditor = new RegExp(`modelValue:${capture('draft')}\\.value,"onUpdate:modelValue":` +
  `${id}\\[\\d+\\]\\|\\|\\(${id}\\[\\d+\\]=${capture('input')}=>${ref('draft')}\\.value=${ref('input')}\\),` +
  `class:"sm-desc-ta",[^;]{1,540}?"settings\\.secondaryModelDescriptionPlaceholder"[^;]{1,420}?` +
  `onBlur:${id}\\},null,8,\\["modelValue","placeholder","aria-label"\\]\\),${capture('node')}\\("div",`, 'g');

function unique(source, pattern) {
  const matches = [...source.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : null;
}

function addPresets(pool) {
  const editor = unique(pool, descriptionEditor);
  if (!editor || !pool.includes('data-sm-skip-blur-save')) return null;
  const { node, draft } = editor.groups;
  return pool.replace(editor[0], () => editor[0].replace(/,([^,]+)\("div",$/, (_, div) =>
    `,${bridge}.descriptionPresets(${node},text=>${draft}.value=text),${div}("div",`));
}

function mobilePoolEntry(row, { page }) {
  const { node } = row.groups;
  return `${row[0]},${node}("button",{type:"button",class:"pref-row pref-line-btn okw-native-pool-entry",` +
    `onClick:()=>${page}.value="okwPool"},[${node}("span",null,${bridge}.poolTitle()),` +
    `${node}("span",{"aria-hidden":"true"},"›")])`;
}

function mobilePoolPage(provider, { node, pool, group, catalog, store, translate }) {
  const { page, component, unref } = provider.groups;
  const config = `${store}.config`;
  const info = `${catalog}.models`;
  const models = `${bridge}.catalogEntries(${info},${config}.models)`;
  return `${page}.value==="okwPool"&&${config}?${node}("div",{class:"okw-mobile-native-pool"},[` +
    `${component}(${unref}(${pool}),{config:${config}.secondaryModel,groups:${group}(${models},${translate},` +
    `${catalog}.providers),"model-info-by-id":Object.fromEntries(${info}.map(model=>[model.id,model])),` +
    `onUpdate:patch=>${store}.updateConfig({secondaryModel:patch})})]):null,${provider[0]}`;
}

function mountMobilePool(mobile, binding) {
  const main = unique(mobile, mobileMainRow);
  const title = unique(mobile, mobilePage);
  const panels = unique(mobile, mobileProvider);
  if (!main || !title || !panels || title.groups.page !== panels.groups.page || !mobile.includes('"show-back":')) return null;
  return mobile.replace(main[0], () => mobilePoolEntry(main, title.groups))
    .replace(title[0], () => `${title.groups.page}.value==="okwPool"?${bridge}.poolTitle():${title[0]}`)
    .replace(panels[0], () => mobilePoolPage(panels, { ...binding, node: main.groups.node, translate: title.groups.translate }));
}

export function patchOfficialNativePool(source, store) {
  const unchanged = { text: source, patched: false };
  if (!store) return unchanged;
  const desktop = componentRegion(source, 'SettingsDialog');
  const native = componentRegion(source, 'SecondaryModelSettings');
  const mobile = componentRegion(source, 'MobileSettingsSheet');
  const component = unique(desktop, poolComponent);
  const group = unique(desktop, catalogGroups);
  const catalog = unique(desktop, catalogStore);
  const pool = addPresets(native);
  if (!component || !group || !catalog || !pool || group.groups.catalog !== catalog.groups.catalog) return unchanged;
  const sheet = mountMobilePool(mobile, { pool: component.groups.pool, group: group.groups.group,
    catalog: `${catalog.groups.store}()`, store });
  if (!sheet) return unchanged;
  return { text: source.replace(native, () => pool).replace(mobile, () => sheet), patched: true };
}

export function patchOfficialGlobalThinking(source, store) {
  const unchanged = { text: source, patched: false };
  if (!store) return unchanged;
  const desktop = componentRegion(source, 'SettingsDialog');
  const mobile = componentRegion(source, 'MobileSettingsSheet');
  const section = unique(desktop, desktopComposerSection);
  const row = unique(mobile, mobileMainRow) ?? unique(mobile, mobileModelRow);
  if (!section || !row) return unchanged;
  const render = (node) => `${bridge}.thinkingSetting(${node},${store})`;
  const first = unique(desktop, desktopPoolRow)?.[0] ?? section[0];
  const desktopWithForm = desktop.replace(first, () => `${render(section.groups.node)},${first}`);
  const mobileWithForm = mobile.replace(row[0], () => `${row[0]},${render(row.groups.node)}`);
  return { text: source.replace(desktop, () => desktopWithForm).replace(mobile, () => mobileWithForm), patched: true };
}
