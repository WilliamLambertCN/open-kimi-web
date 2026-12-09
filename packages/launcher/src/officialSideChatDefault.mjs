export const SIDE_CHAT_DEFAULT_PREFIX = '/__open-kimi-assets/sidechat-default-v1';

const id = '[\\w$]+';
const capture = (name) => `(?<${name}>${id})`;
const use = (name) => `\\k<${name}>`;
const send = new RegExp(`const ${capture('row')}=${capture('store')}\\.sessions\\.find\\(${capture('item')}=>` +
  `${use('item')}\\.id===${capture('session')}\\),${capture('model')}=(?<main>${id}\\(\\)\\.resolveSendModel\\(` +
  `${use('row')}\\?\\.model\\)\\?\\?void 0),` +
  `${capture('effort')}=${capture('thinking')}\\(${use('session')},${use('model')}\\);` +
  `(?<submit>if\\(\\(await ${id}\\(\\(\\)=>${capture('api')}\\.submitPrompt\\(${use('session')},` +
  `\\{promptId:${id},content:${id},` +
  `[^;]{0,100}?agentId:${capture('agent')},model:${use('model')},thinking:${use('effort')},permissionMode:${id},` +
  `[^;]{0,200}?\\}\\)\\)\\)\\.status==="failed"\\)throw new ${id}\\(${id}\\);return!0\\}catch\\(${id}\\)` +
  `\\{return ${id}\\("sendSideChatPrompt",)`, 'g');

export function patchSideChatDefault(source, version) {
  if (!['2.8.0', '2.8.1'].includes(version)) return source;
  const matches = [...source.matchAll(send)];
  if (matches.length !== 1) return source;
  const { row, store, session, item, model, effort, main, thinking, api, agent, submit } = matches[0].groups;
  const config = `async()=>${api}.deviceApi((${row}??await ${api}.findSession(${session})).hostId).getConfig()`;
  const resolve = `window.__okwSideChatModelApi.resolvePrompt(${session},${agent},${config},${main},` +
    `alias=>${thinking}(${session},alias))`;
  return source.replace(send, () => `const ${row}=${store}.sessions.find(${item}=>${item}.id===${session}),` +
    `{model:${model},thinking:${effort}}=await ${resolve};${submit}`);
}
