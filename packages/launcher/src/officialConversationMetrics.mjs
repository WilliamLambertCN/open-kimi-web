const id = '[\\w$]+';
const regex = (pattern) => new RegExp(pattern, 'g');
const terminal = '["completed","failed","interrupted"]';
const capture = (name) => `(?<${name}>${id})`;
const use = (name) => `\\k<${name}>`;
const ownerPattern = regex(`chat:\\{id:${id},sessionId:(${id})\\.sessionId,role:"assistant"`);
const debugComponent = regex(`__name:"RequestDebugRow",props:\\{debug:\\{\\}\\},setup\\((${id})\\)\\{const (${id})=\\1,`);
const debugMapping = `\\(${id},${id}\\)=>\\(${id}\\(\\),${id}\\(${id},\\{key:${id},debug:${id}\\},null,8,\\["debug"\\]\\)\\)`;
const indexedLoop = regex(`for\\(const ${capture('turn')} of ${id}\\)\\{const ${capture('opener')}=` +
  `${use('turn')}\\.items\\.findIndex\\(${id}=>${id}\\.type==="user_message"&&${id}\\.placement==="opener"\\),` +
  `${id}=${use('turn')}\\.items\\[${use('opener')}\\],${id}=[^;]+?,${capture('steps')}=new Map\\(` +
  `${use('turn')}\\.steps\\.map\\(${id}=>\\[${id}\\.index,${id}\\]\\)\\);` +
  `let ${capture('lastChat')},${capture('pending')},${id}=\\[\\],${id};` +
  `(?<push>const ${id}=\\(${capture('record')},${capture('item')},${capture('block')}\\)=>\\{` +
  `${use('record')}\\.blocks\\.push\\(${use('block')}\\),${use('pending')}=\\{stepIndex:${use('item')}\\.step_index,` +
  `block:${use('block')}\\}\\}),${id}=${id}=>\\{[^{}]{1,256}\\};${use('turn')}\\.items\\.forEach\\(\\(${id},${id}\\)=>` +
  `[\\s\\S]{1,6500}?\\}\\);(?<finish>const ${id}=${use('lastChat')};(?=${id}!==void 0&&\\(${use('turn')}\\.duration_ms))`);
const indexedRender = regex(`(${id})\\("div",\\{class:"request-debug",role:"note",title:${id}\\.value\\},` +
  `\\[${id}\\("div",${id},${id}\\(${id}\\.value\\),1\\),${id}\\.value!==""\\?` +
  `\\(${id}\\(\\),${id}\\("div",${id},${id}\\(${id}\\.value\\),1\\)\\):${id}\\("",!0\\)\\],8,${id}\\)`);
const guardedRender = regex(`(?<gate>${id}\\(${id}\\))&&(?<guard>[^?;]{1,128})\\?` +
  `\\(${id}\\(!0\\),${id}\\(${id},\\{key:\\d+\\},${id}\\((?<list>${capture('block')}\\.debug\\?\\?\\[\\]),` +
  `${debugMapping}\\),128\\)\\)`);
const sideOptions = regex(`function (${id})\\((${id})\\)\\{const (${id})=${id}\\(\\2\\),(${id})=${id}\\(\\2\\);` +
  `if\\(\\3===void 0\\|\\|\\4===void 0\\)return\\[\\];let (${id})=(${id})\\.get\\(\\2\\);` +
  `\\5===void 0&&\\(\\5=${id}\\(\\),\\6\\.set\\(\\2,\\5\\)\\);` +
  `const (${id})=\\{sessionId:\\3,getFileUrl:${id},getSessionMediaUrl:${id}\\},${id}=\\5\\(\\4,\\7\\),` +
  `${id}=${id}\\(\\2\\);`);

function withSideAgent(source) {
  const matches = [...source.matchAll(sideOptions)].filter(([, name]) =>
    source.includes(`sideChatTurnsOf:${name},`));
  if (matches.length !== 1) return source;
  const [match, , agent] = matches[0];
  return source.replace(match, () => match.replace(',getFileUrl:', () => `,okwMetricsAgent:${agent},getFileUrl:`));
}

function helper(hasSideAgent) {
  const context = hasSideAgent ? 'options' : 'session';
  const owner = hasSideAgent ? 'session:options.sessionId,agent:options.okwMetricsAgent' : 'session';
  return '\nfunction __okwConversationMetricSlots(turn){const slots=new Map();' +
    'for(const item of turn.items)if(item.type==="tool_call"||' +
    '((item.type==="assistant_message"||item.type==="reasoning")&&item.text.length>0))slots.set(item.step_index,item);' +
    `return slots;}\nfunction __okwConversationMetrics(item,turn,${context},slots,steps){` +
    'const step=steps.get(item.step_index);' +
    `if(!step||!${terminal}.includes(step.outcome)||slots.get(step.index)!==item)return{};` +
    `return{debug:[{...item.debug,__okw:{${owner},turn:turn.turn_id,index:step.index,` +
    'item:item.item_id,type:item.type,state:step.outcome,ended:step.ended_at,usage:step.usage,' +
    'timing:item.debug?.timing}}]};}\n';
}

function projection(source, hasSideAgent) {
  const patterns = [...source.matchAll(regex(`for\\(const (${id}) of ${id}\\)\\{const ${id}=` +
    `\\1\\.items\\.find\\(${id}=>${id}\\.type==="user_message"&&${id}\\.placement==="opener"\\),` +
    `${id}=[^;]+?,(${id})=new Map\\(\\1\\.steps\\.map\\(${id}=>\\[${id}\\.index,${id}\\]\\)\\);` +
    `let ${id};\\1\\.items\\.forEach\\(\\((${id}),${id}\\)=>`))];
  const metadata = [...source.matchAll(ownerPattern)];
  const debug = [...source.matchAll(regex(`function (${id})\\((${id})\\)\\{return \\2\\.debug===void 0` +
    `\\?\\{\\}:\\{debug:\\[\\2\\.debug\\]\\}\\}`))];
  if (patterns.length !== 1 || metadata.length !== 1 || debug.length !== 1) return null;
  const [header, turn, steps, item] = patterns[0];
  const literal = (value) => value.replaceAll('$', '\\$');
  const calls = regex(`\\.\\.\\.${literal(debug[0][1])}\\(${literal(item)}\\)`);
  if ([...source.matchAll(calls)].length !== 3) return null;
  const indexed = source.replace(header, () => header.replace(';let ',
    `;const __okwMetricSlots=__okwConversationMetricSlots(${turn});let `));
  const options = metadata[0][1];
  const owner = hasSideAgent ? options : `${options}.sessionId`;
  return indexed.replace(calls, () => `...__okwConversationMetrics(${item},${turn},${owner},__okwMetricSlots,${steps})`);
}

function metricSlot(node, props) {
  const entry = `${props}.debug.__okw`;
  return `${node}("div",{class:"step-timing",` +
    `"data-okw-step-id":JSON.stringify([${entry}?.turn,${entry}?.index,${entry}?.item]),` +
    `"data-okw-step-state":${entry}?.state,"data-okw-conversation":JSON.stringify(${entry})},null,8,` +
    '["data-okw-step-id","data-okw-step-state","data-okw-conversation"])';
}

function row(source, indexed = false) {
  const component = [...source.matchAll(debugComponent)];
  const renderPattern = indexed ? indexedRender : regex(`(${id})\\("div",\\{class:"request-debug",role:"note",` +
    `title:${id}\\.value\\},${id}\\(${id}\\.value\\),9,${id}\\)`);
  const renders = [...source.matchAll(renderPattern)];
  const consumers = [...source.matchAll(regex(`\\.debug\\?\\?\\[\\],${debugMapping}`))];
  if (component.length !== 1 || renders.length !== 1 || consumers.length !== 3) return null;
  const props = component[0][2];
  const [native, node] = renders[0];
  const slot = metricSlot(node, props);
  return source.replace(native, () => indexed ? `${props}.debug.__okw===void 0?${native}:${slot}` : slot);
}

function indexedProjection(source) {
  const loops = [...source.matchAll(indexedLoop)];
  const owners = [...source.matchAll(ownerPattern)];
  if (loops.length !== 1 || owners.length !== 1) return null;
  const { push, turn, item, block, steps, finish } = loops[0].groups;
  const owned = owners[0][1];
  const record = `;__okwVisibleBlocks.set(${item}.step_index,{item:${item},block:${block}})}`;
  const attach = `__okwAttachConversationMetrics(__okwVisibleBlocks,${turn},${owned},${steps});`;
  return source.replace(loops[0][0], () => loops[0][0].replace(';let ', ';const __okwVisibleBlocks=new Map;let ')
    .replace(push, () => push.slice(0, -1) + record).replace(finish, () => attach + finish));
}

function knownGuard({ guard, block }) {
  return guard === `${block}.kind!=="browser-retry"` ||
    guard === `(${block}.kind==="thinking"||${block}.kind==="text"||${block}.kind==="tool")`;
}

function exposeMetricRows(source) {
  const consumers = [...source.matchAll(guardedRender)];
  if (consumers.length !== 3 || !consumers.every(({ groups }) => knownGuard(groups))) return null;
  let text = source;
  for (const [native, { gate, list, block }] of consumers.map(({ 0: native, groups }) => [native, groups])) {
    text = text.replace(native, () => native.replace(`${gate}&&`, () =>
      `(${gate}||${block}.debug?.some(__okwConversationRecord))&&`)
      .replace(list, () => `__okwConversationRows(${block}.debug,${gate})`));
  }
  return text;
}

const indexedHelpers = '\nfunction __okwConversationRecord(entry){return entry.__okw!==void 0}' +
  '\nfunction __okwConversationRows(entries,debug){return debug?entries??[]:(entries??[]).filter(__okwConversationRecord)}' +
  '\nfunction __okwAttachConversationMetrics(blocks,turn,options,steps){' +
  'for(const [index,{item,block}] of blocks){const step=steps.get(index);' +
  `if(!step||!${terminal}.includes(step.outcome))continue;` +
  'const debug=block.debug??[],timing=debug.findLast(entry=>entry.timing!==void 0)?.timing;' +
  'block.debug=[...debug,{__okw:{session:options.sessionId,agent:options.okwMetricsAgent,turn:turn.turn_id,' +
  'index:step.index,item:item.item_id,type:item.type,state:step.outcome,ended:step.ended_at,usage:step.usage,timing}}]}}\n';

function patchIndexedProjection(source) {
  const projected = indexedProjection(source);
  const rendered = projected === null ? null : row(projected, true);
  const text = rendered === null ? null : exposeMetricRows(rendered);
  return text === null ? null : text + indexedHelpers;
}

export function patchOfficialConversationMetrics(source) {
  if (!source.includes('__name:"RequestDebugRow"')) return { text: source, patched: false };
  const withSide = withSideAgent(source);
  const sideAgent = withSide !== source;
  const flags = sideAgent ? { sideAgent } : {};
  const indexed = patchIndexedProjection(withSide);
  if (indexed !== null) return { text: indexed, patched: true, ...flags };
  const projected = projection(withSide, sideAgent);
  const text = projected === null ? null : row(projected);
  if (text === null) return { text: source, patched: false };
  return { text: text + helper(sideAgent), patched: true, ...flags };
}
