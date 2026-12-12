export const MODEL_PICKER_291_PREFIX = '/__open-kimi-assets/model-picker-291-v2';

const id = '[\\w$]+';
const capture = (name) => `(?<${name}>${id})`;
const ref = (name) => `\\k<${name}>`;
const resolver = new RegExp(
  `function ${capture('configured')}\\(${capture('config')},${capture('target')}\\)\\{` +
  `if\\(!${ref('config')}\\|\\|typeof ${ref('config')}!="object"\\)return;[^{}]*\\{enabled:${id},effort:${id}\\}` +
  `=[^{}]+\\}function ${capture('pick')}\\(${capture('model')},${capture('current')},${capture('changed')},${id}\\)\\{` +
  `return!${ref('changed')}\\|\\|${ref('model')}===void 0\\?${ref('current')}:[^{}]*\\?\\?` +
  `${capture('fallback')}\\(${ref('model')}\\)\\}`, 'g');

const storePick = new RegExp(
  `(?<choice>${capture('pick')}\\(${id},${id},${capture('changed')},` +
  `(?<thinkingArg>${id}\\?void 0:(?<thinkingConfig>${id}\\.config\\?\\.thinking))\\));` +
  `if\\(!${id}\\)return ${id}\\.setDraftModel\\(${id}\\),[^{}]*?\\.draftThinkingExplicit=!1\\),[^{}]*?;` +
  `[^{}]*?await ${id}\\(${id},${id},(?<omit>${capture('next')}===${capture('current')}\\?void 0:${ref('next')})\\);`, 'g');

const preview = new RegExp(
  `(?<choice>${capture('pick')}\\(${capture('model')}\\.value,${capture('session')}===${capture('active')}\\.value\\?` +
  `${id}\\.value:void 0,${ref('session')}!==${ref('active')}\\.value\\|\\|${ref('model')}\\.value\\?\\.id!==` +
  `${id}\\.value\\?\\.id,(?<thinkingArg>${ref('active')}\\.value===null\\|\\|${ref('active')}\\.value===void 0\\?` +
  `(?<thinkingConfig>${id}\\.config\\.value\\?\\.thinking):void 0)\\))`, 'g');

const outside = new RegExp(
  `function ${capture('listener')}\\(${capture('event')}\\)\\{const ${capture('target')}=${ref('event')}\\.target,` +
  `${capture('inside')}=${id}\\.value\\?\\.contains\\(${ref('target')}\\)\\?\\?!1,` +
  `${capture('other')}=${id}\\.value\\?\\.contains\\(${ref('target')}\\)\\?\\?!1;` +
  `!${ref('inside')}&&!${ref('other')}&&\\(${capture('close')}\\(\\),${id}\\(\\),${id}\\(\\),${id}\\(\\)\\)\\}` +
  `${id}\\(\\(\\)=>\\{document\\.removeEventListener\\("click",${ref('listener')},!0\\)\\}\\)`, 'g');

function unique(text, pattern) {
  const matches = [...text.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : null;
}

function applyGlobalDefault({ choice, thinkingArg, thinkingConfig }) {
  return choice.replace(thinkingArg, () => thinkingConfig);
}

function patchComposer(source, pick) {
  const start = source.indexOf('__name:"Composer",props:');
  if (start < 0) return null;
  const end = source.indexOf('__name:', start + 7);
  if (end < 0) return null;
  const composer = source.slice(start, end);
  const selection = unique(composer, preview);
  const dismissal = unique(composer, outside);
  const menu = unique(composer, new RegExp(`ref_key:"modelDropdownRef",ref:${capture('menu')},class:"model-dropdown"`, 'g'));
  const triggers = new Set([...composer.matchAll(/ref_key:"modelPillRef",ref:([\w$]+)/g)].map((match) => match[1]));
  if (!selection || selection.groups.pick !== pick || !dismissal || !menu || triggers.size !== 1) return null;
  const [trigger] = triggers;
  const { target, inside, other, close } = dismissal.groups;
  const condition = `!${inside}&&!${other}&&(${close}(),`;
  const root = `${menu.groups.menu}.value?.el`;
  const within = `${root}?.contains(${target})||${trigger}.value?.contains(${target})`;
  const dismiss = dismissal[0].replace(condition,
    `if(${root}){if(${within})return;if(${inside}||${other})${close}()}${condition}`);
  const patched = composer.replace(selection[0], () => applyGlobalDefault(selection.groups))
    .replace(dismissal[0], () => dismiss);
  return source.slice(0, start) + patched + source.slice(end);
}

export function patchOfficialModelPicker291(source, version) {
  const unchanged = { text: source, patched: false };
  if (version !== '2.9.1') return unchanged;
  const helpers = unique(source, resolver);
  const store = unique(source, storePick);
  if (!helpers || !store || store.groups.pick !== helpers.groups.pick) return unchanged;
  const composer = patchComposer(source, helpers.groups.pick);
  if (composer === null) return unchanged;
  const { choice, changed, omit, next, current } = store.groups;
  const updated = store[0].replace(choice, () => applyGlobalDefault(store.groups))
    .replace('.draftThinkingExplicit=!1', `.draftThinkingExplicit=${next}!==void 0`)
    .replace(omit, `${changed}||${next}!==${current}?${next}:void 0`);
  return { text: composer.replace(store[0], () => updated), patched: true };
}
