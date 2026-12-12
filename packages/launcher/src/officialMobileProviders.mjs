export const MOBILE_PROVIDERS_ASSET_PREFIX = '/__open-kimi-assets/mobile-providers-v1';

const id = '[\\w$]+';
const capture = (name) => `(?<${name}>${id})`;
const use = (name) => `\\k<${name}>`;
const modelRow = new RegExp(`${capture('node')}\\("button",\\{type:"button",class:"srow",onClick:${id}\\},` +
  `\\[${use('node')}\\("span",${id},\\[${use('node')}\\("span",${id},` +
  `${capture('text')}\\(${capture('unref')}\\(${capture('translate')}\\)\\("status.statusModel"\\)\\),1\\)` +
  `[^;]{1,170}?"›",-1\\)\\)\\]\\)`, 'g');
const sheetPage = new RegExp(`title:${capture('page')}\\.value==="providers"\\?` +
  `${id}\\(${id}\\)\\("settings\\.tabs\\.providers"\\)`, 'g');
const confirmation = new RegExp(`\\{isConfirmOpen:${id}\\}=${capture('confirm')}\\(\\)`, 'g');
const providersPage = /class:"providers-page"/g;
const modelField = new RegExp(`${id}\\(${capture('unref')}\\(${id}\\),` +
  `\\{modelValue:${id}\\.${id},[^;]{1,200}?placeholder:${use('unref')}\\(${capture('translate')}\\)` +
  `\\("providers\\.model(?<kind>Id|Context|Name)Placeholder"\\)[^;]{1,180}?` +
  `\\},null,8,\\["modelValue","onUpdate:modelValue","placeholder","disabled"\\]\\)`, 'g');
const columnByField = { Id: 'colModelId', Context: 'colContext', Name: 'colDisplayName' };
const removeModel = new RegExp(`label:${capture('unref')}\\(${capture('translate')}\\)\\("providers.removeModel"\\),` +
  `tooltip:${use('unref')}\\(${use('translate')}\\)\\("providers.removeModel"\\),` +
  `disabled:${id}\\.value\\.length<=1,onClick:${id}=>${capture('remove')}\\(${capture('model')}\\)`, 'g');

function unique(source, pattern) {
  const matches = [...source.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : null;
}

function component(source, name, nextName) {
  const start = unique(source, new RegExp(`__name:"${name}"`, 'g'));
  const end = unique(source, new RegExp(`__name:"${nextName}"`, 'g'));
  return start && end && start.index < end.index ? source.slice(start.index, end.index) : '';
}

function settingsEntry(row, { page }) {
  const { node, text, unref, translate } = row.groups;
  return `${row[0]},${node}("button",{type:"button",class:"srow okw-mobile-providers-entry",` +
    `onClick:()=>${page}.value="providers"},[` +
    `${node}("span",{class:"srow-main"},[${node}("span",{class:"srow-label"},` +
    `${text}(${unref}(${translate})("settings.tabs.providers")),1)]),` +
    `${node}("span",{class:"chev","aria-hidden":"true"},"›")])`;
}

function labelModelFields(table, fields, node) {
  for (const field of fields) {
    const { kind, unref, translate } = field.groups;
    const key = columnByField[kind];
    const label = `${unref}(${translate})("providers.${key}")`;
    const wrapped = `${node}("label",{class:"okw-provider-model-field"},[` +
      `${node}("span",{class:"okw-provider-model-label"},${label}),${field[0]}])`;
    table = table.replace(field[0], () => wrapped);
  }
  return table;
}

function confirmRemoval(action, { confirm }) {
  const { unref, translate, remove, model } = action.groups;
  const label = `${unref}(${translate})("providers.removeModel")`;
  const handler = `onClick:async okwEvent=>{const okwButton=okwEvent.currentTarget,okwModel=${model}.model.trim();` +
    `if(!okwButton.closest(".providers-page")||!okwModel){${remove}(${model});return}` +
    `const okwConfirm=${confirm}();if(okwConfirm.isConfirmOpen.value)return;` +
    `if(await okwConfirm.confirm({title:${label},message:okwModel,confirmLabel:${label},` +
    `cancelLabel:${unref}(${translate})("common.cancel"),variant:"danger",initialFocus:"cancel"})` +
    `&&okwButton.isConnected){${remove}(${model})}}`;
  return action[0].replace(/onClick:.*$/, handler);
}

function matchesFields(fields) {
  return fields.length === 3 && new Set(fields.map(({ groups }) => groups.kind)).size === 3;
}

function patchComponents(sheet, table) {
  if (!sheet.includes('class:"srow back-row"')) return null;
  const row = unique(sheet, modelRow);
  const page = unique(sheet, sheetPage);
  const confirm = unique(sheet, confirmation);
  const remove = unique(table, removeModel);
  const fields = [...table.matchAll(modelField)];
  if (!row || !page || !confirm || !remove || !matchesFields(fields)) return null;
  return {
    sheet: sheet.replace(row[0], () => settingsEntry(row, page.groups)),
    table: labelModelFields(table, fields, row.groups.node)
      .replace(remove[0], () => confirmRemoval(remove, confirm.groups)),
  };
}

export function patchOfficialMobileProviders(source, version) {
  const unchanged = { text: source, patched: false };
  if (!['2.8.0', '2.8.1', '2.9.1'].includes(version) || !unique(source, providersPage)) return unchanged;
  const sheet = component(source, 'MobileSettingsSheet', 'OnboardingLoginStep');
  const table = component(source, 'ProviderModelTable', 'ProviderForm');
  const patched = patchComponents(sheet, table);
  if (!patched) return unchanged;
  const text = source.replace(sheet, () => patched.sheet).replace(table, () => patched.table)
    .replace(providersPage, 'class:"providers-page okw-mobile-providers"');
  return { text, patched: true };
}
