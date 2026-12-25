const deviceClient = /\bdeviceApi\(([\w$]+)\)\{return \1===void 0\?this\.local:this\.clientFor\(\1\)\}/;
const ownerLookup = /\basync findSession\([\w$]+\)\{const [\w$]+=await this\.http\.get\([^;]+,\{hosts:"include"\}\);/;

const id = '[\\w$]+';
const capture = (name) => `(?<${name}>${id})`;
const use = (name) => `\\k<${name}>`;
const send = new RegExp(`const ${capture('row')}=${capture('store')}\\.sessions\\.find\\(${capture('item')}=>` +
  `${use('item')}\\.id===${capture('session')}\\),${capture('model')}=(?<main>${id}\\(\\)\\.resolveSendModel\\(` +
  `${use('row')}\\?\\.model\\)\\?\\?void 0),` +
  `${capture('effort')}=${capture('thinking')}\\(${use('session')},${use('model')}\\);` +
  `(?<submit>if\\(\\(await ${id}\\(\\(\\)=>(?<api>${id}(?:\\(\\))?)\\.submitPrompt\\(${use('session')},` +
  `\\{promptId:${id},content:${id},` +
  `[^;]{0,100}?agentId:${capture('agent')},model:${use('model')},thinking:${use('effort')},permissionMode:${id},` +
  `[^;]{0,200}?\\}\\)\\)\\)\\.status==="failed"\\)throw new ${id}\\(${id}\\);return!0\\}catch\\(${id}\\)` +
  `\\{return ${id}\\("sendSideChatPrompt",)`, 'g');

export function patchSideChatDefault(source) {
  const matches = [...source.matchAll(send)];
  if (matches.length !== 1 || !deviceClient.test(source) || !ownerLookup.test(source)) return source;
  const { row, store, session, item, model, effort, main, thinking, api, agent, submit } = matches[0].groups;
  const owner = `(${row}??await ${api}.deviceApi().findSession(${session})).hostId??void 0`;
  const config = `async()=>${api}.deviceApi(${owner}).getConfig()`;
  const resolve = `window.__okwSideChatModelApi.resolvePrompt(${session},${agent},${config},${main},` +
    `alias=>${thinking}(${session},alias))`;
  return source.replace(send, () => `const ${row}=${store}.sessions.find(${item}=>${item}.id===${session}),` +
    `{model:${model},thinking:${effort}}=await ${resolve};${submit}`);
}
