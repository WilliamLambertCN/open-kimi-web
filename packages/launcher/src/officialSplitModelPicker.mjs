import { componentRegion } from './officialWebCapabilities.mjs';

const id = '[\\w$]+';
const capture = (name) => `(?<${name}>${id})`;
const ref = (name) => `\\k<${name}>`;
const helpers = new RegExp(
  `function ${capture('configured')}\\(${capture('config')},${id}\\)\\{` +
  `if\\(!${ref('config')}\\|\\|typeof ${ref('config')}!="object"\\)return;` +
  `const\\{enabled:${id},effort:${id}\\}=${ref('config')};[^{}]+\\}` +
  `function ${capture('pick')}\\(${capture('model')},${capture('current')},${capture('changed')}\\)\\{` +
  `return!${ref('changed')}\\|\\|${ref('model')}===void 0\\?${ref('current')}:` +
  `(?<fallback>${id}\\(${ref('model')}\\))\\}`, 'g');
const saveGlobal = new RegExp(
  `${capture('prior')}\\?\\.defaultModel===${capture('model')}&&` +
  `\\(${capture('effort')}===void 0\\|\\|${ref('prior')}\\.thinking\\?\\.enabled===${ref('effort')}\\.enabled&&` +
  `${ref('prior')}\\.thinking\\?\\.effort===${ref('effort')}\\.effort\\)\\?Promise\\.resolve\\(!1\\):` +
  `(?<store>${id}\\(\\))\\.updateConfig\\(${ref('effort')}===void 0\\?\\{defaultModel:${ref('model')}\\}:` +
  `\\{defaultModel:${ref('model')},thinking:${ref('effort')}\\}\\)`, 'g');
const selectActive = new RegExp(
  `${capture('chosen')}=${capture('pick')}\\(${capture('model')},${capture('current')},${capture('changed')}\\);` +
  `if\\(!${id}\\)return ${id}\\.setDraftModel\\(${id}\\),[^{}]+?\\.draftThinkingExplicit=` +
  `${ref('model')}!==void 0\\),${id}\\.noteRecentModel\\(${id},${id}\\),!0;` +
  `[^{}]+?await ${id}\\(${id},${id},(?<omit>${ref('chosen')}===${ref('current')}\\?void 0:${ref('chosen')})\\);`, 'g');
const selectOther = new RegExp(
  `${capture('chosen')}=${id}\\?\\?${capture('pick')}\\(${id},${capture('current')},(?<changed>${id}!==${id})\\),` +
  `${id}=await ${id}\\(${id},${id},(?<omit>${ref('chosen')}===${ref('current')}\\?void 0:${ref('chosen')})\\);` +
  `return ${id}&&${id}\\.noteRecentModel\\(`, 'g');
const outsideListener = new RegExp(
  `function ${capture('listen')}\\(${capture('event')}\\)\\{const ${capture('target')}=${ref('event')}\\.target,` +
  `${capture('inside')}=${id}\\.value\\?\\.contains\\(${ref('target')}\\)\\?\\?!1,` +
  `${capture('other')}=${id}\\.value\\?\\.contains\\(${ref('target')}\\)\\?\\?!1` +
  `(?:,${capture('sheet')}=${ref('target')} instanceof Element&&${ref('target')}\\.closest\\("\\.m-ctx-sheet-body"\\)!==null)?;` +
  `(?<closeAll>!${ref('inside')}&&!${ref('other')}(?:&&!${id})?&&\\(${capture('close')}\\(\\),${id}\\(\\),${id}\\(\\),` +
  `${id}\\(\\)\\))\\}[^{}]{0,24}\\(\\(\\)=>\\{[^{}]*document\\.removeEventListener\\("click",${ref('listen')},!0\\)`, 'g');

function unique(source, pattern) {
  const matches = [...source.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : null;
}

export function configuredThinkingStore(source) {
  const match = unique(source, saveGlobal);
  return match?.groups.store;
}

function patchOutside(composer) {
  const outside = unique(composer, outsideListener);
  const menu = unique(composer, new RegExp(`ref_key:"modelDropdownRef",ref:${capture('ref')},class:"model-dropdown"`, 'g'));
  const triggers = new Set([...composer.matchAll(/ref_key:"modelPillRef",ref:([\w$]+)/g)].map((match) => match[1]));
  if (!outside || !menu || triggers.size !== 1) return null;
  const [trigger] = triggers;
  const { target, inside, other, sheet, close, closeAll } = outside.groups;
  const root = `${menu.groups.ref}.value?.el`;
  const isMenu = `${root}?.contains(${target})||${trigger}.value?.contains(${target})`;
  const active = sheet ? `${root}&&!${sheet}` : root;
  const next = `if(${active}){if(${isMenu})return;if(${inside}||${other})${close}()}${closeAll}`;
  return composer.replace(outside[0], () => outside[0].replace(closeAll, () => next));
}

function sendChangedEffort(match) {
  const { chosen, changed, current, omit } = match.groups;
  return match[0].replace(omit, `${changed}||${chosen}!==${current}?${chosen}:void 0`);
}

export function patchOfficialSplitModelPicker(source) {
  const unchanged = { text: source, patched: false };
  const helper = unique(source, helpers);
  const save = unique(source, saveGlobal);
  const active = unique(source, selectActive);
  const other = unique(source, selectOther);
  if (!helper || !save || !active || !other) return unchanged;
  const { configured, pick, model, fallback } = helper.groups;
  const composer = componentRegion(source, 'Composer');
  if (active.groups.pick !== pick || other.groups.pick !== pick || !composer.includes(`${pick}(`)) return unchanged;
  const updated = patchOutside(composer);
  if (!updated) return unchanged;
  const { model: picked, prior, store } = save.groups;
  const keepDefaultModel = `${prior}?.defaultModel===${picked}?Promise.resolve(!1):` +
    `${store}.updateConfig({defaultModel:${picked}})`;
  const withGlobal = `${configured}(${store}.config?.thinking,${model})??${fallback}`;
  const text = source.replace(helper[0], () => helper[0].replace(fallback, withGlobal))
    .replace(save[0], () => keepDefaultModel).replace(active[0], () => sendChangedEffort(active))
    .replace(other[0], () => sendChangedEffort(other)).replace(composer, () => updated);
  return { text, patched: true };
}
