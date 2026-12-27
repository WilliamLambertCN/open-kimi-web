const deviceClient = /\bdeviceApi\(([\w$]+)\)\{return \1===void 0\?this\.local:this\.clientFor\(\1\)\}/;
const ownerLookup = /\basync findSession\([\w$]+\)\{const [\w$]+=await this\.http\.get\([^;]+,\{hosts:"include"\}\);/;

const id = '[\\w$]+';
const getter = `${id}\\(\\)`;
const capture = (name) => `(?<${name}>${id})`;
const use = (name) => `\\k<${name}>`;
const modelSetup = (store) => `(?<setup>(?<lookup>const ${capture('row')}=${store}\\.sessions\\.find\\(` +
  `${capture('item')}=>${use('item')}\\.id===${capture('session')}\\),)` +
  `${capture('model')}=(?<main>${getter}\\.resolveSendModel\\(${use('row')}\\?\\.model\\)\\?\\?void 0),` +
  `${capture('effort')}=${capture('thinking')}\\(${use('session')},${use('model')}\\);)`;
const submitPrompt = (client, beforeAgent, afterPermission) =>
  `await ${id}\\(\\(\\)=>(?<api>${client})\\.submitPrompt\\(${use('session')},\\{promptId:${id},content:${id},` +
  `${beforeAgent}agentId:${capture('agent')},model:${use('model')},thinking:${use('effort')},permissionMode:${id},` +
  `${afterPermission}\\}\\)\\)`;
const sideChatError = `\\}catch\\(${id}\\)\\{return ${id}\\("sendSideChatPrompt",`;
const legacySubmit = submitPrompt(`${id}(?:\\(\\))?`, '[^;]{0,100}?', '[^;]{0,200}?');
const metadata = `\\.\\.\\.${capture('metadata')}===void 0\\?\\{\\}:\\{metadata:${use('metadata')}\\},`;
const sessionModes = `planMode:(?<modeStore>${getter})\\.planModeBySession\\[${use('session')}\\]\\?\\?!1,` +
  `swarmMode:${use('modeStore')}\\.swarmModeBySession\\[${use('session')}\\]\\?\\?!1`;
const sendShapes = [
  new RegExp(`${modelSetup(id)}if\\(\\(${legacySubmit}\\)\\.status==="failed"\\)throw new ${id}\\(${id}\\);` +
    `return!0${sideChatError}`, 'g'),
  new RegExp(`${modelSetup(getter)}return ${submitPrompt(getter, metadata, sessionModes)},!0${sideChatError}`, 'g'),
];

export function patchSideChatDefault(source) {
  const matches = sendShapes.flatMap((shape) => [...source.matchAll(shape)]);
  if (matches.length !== 1 || !deviceClient.test(source) || !ownerLookup.test(source)) return source;
  const { index, groups } = matches[0];
  const { setup, lookup, row, session, model, effort, main, thinking, api, agent } = groups;
  const owner = `(${row}??await ${api}.deviceApi().findSession(${session})).hostId??void 0`;
  const config = `async()=>${api}.deviceApi(${owner}).getConfig()`;
  const resolve = `window.__okwSideChatModelApi.resolvePrompt(${session},${agent},${config},${main},` +
    `alias=>${thinking}(${session},alias))`;
  return source.slice(0, index) + `${lookup}{model:${model},thinking:${effort}}=await ${resolve};` +
    source.slice(index + setup.length);
}
