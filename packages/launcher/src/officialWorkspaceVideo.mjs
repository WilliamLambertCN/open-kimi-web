export const VIDEO_ASSET_PREFIX = '/__open-kimi-assets/workspace-video-v1';

const id = '[\\w$]+';
const name = (group) => `(?<${group}>${id})`;
const use = (group) => `\\k<${group}>`;
const read = new RegExp(`try\\{const ${name('file')}=await ${name('client')}\\.readFileContent\\(` +
  `${name('clientPath')}\\(${name('normalized')}\\.path\\)\\);if\\(${id}!==${id}\\)return;` +
  `${use('file')}\\?\\(${id}\\.value=\\{\\.\\.\\.${use('file')},` +
  `path:${use('file')}\\.path\\|\\|${use('normalized')}\\.path`, 'g');
const host = new RegExp(`else\\{try\\{const ${name('file')}=await ${name('client')}\\.readHostFileContent\\(` +
  `${name('target')}\\.path\\);if\\(${id}!==${id}\\)return;${id}\\.value=null,${id}\\.value=\\{` +
  `path:${use('target')}\\.path,content:${use('file')}\\.content,encoding:${use('file')}\\.encoding`, 'g');
const render = new RegExp(`:${name('kind')}\\.value==="text"\\?\\(${name('block')}\\(\\),${name('element')}\\("div",` +
  `[^;]{1,260}?"line-numbers","wrap"\\]\\)\\]\\)\\):\\(${use('block')}\\(\\),${use('element')}\\("div",` +
  `[^;]{1,260}?"filePreview.binaryNoPreview",\\{mime:${name('props')}\\.file\\.mime`, 'g');

function replaceRead(match) {
  const { client, clientPath, normalized } = match.groups;
  const path = `${clientPath}(${normalized}.path)`;
  const original = `${client}.readFileContent(${path})`;
  const video = `window.__okwReadWorkspaceVideo(${normalized}.path,${client}.getFileDownloadUrl(${path}))`;
  return match[0].replace(`await ${original}`, `await (/\\.mp4$/i.test(${normalized}.path)?${video}:${original})`);
}

function replaceHost(match, translate) {
  const { target } = match.groups;
  const reject = `if(/\\.mp4$/i.test(${target}.path))throw new Error(${translate}("filePreview.errors.outsideWorkspace"));`;
  return match[0].replace('else{try{', `else{try{${reject}`);
}

function replaceRender(match) {
  const { block, element, props } = match.groups;
  const file = `${props}.file`;
  const node = `(${block}(),${element}("video",{key:${file}.okwWorkspaceVideo,class:"fp-body okw-workspace-video",` +
    `src:${file}.okwWorkspaceVideo,controls:true,playsinline:true,preload:"metadata",width:640,height:360,` +
    `"aria-label":${file}.path},null,8,["src","aria-label"]))`;
  return `:${file}.okwWorkspaceVideo?${node}${match[0]}`;
}

function unique(source, pattern) {
  const matches = [...source.matchAll(pattern)];
  return matches.length === 1 ? matches[0] : null;
}

export function patchOfficialWorkspaceVideo(source, version) {
  const unchanged = { text: source, patched: false };
  if (!['2.8.0', '2.8.1'].includes(version) || !source.includes('__name:"FilePreview"')) return unchanged;
  const file = unique(source, read);
  const outside = unique(source, host);
  const view = unique(source, render);
  if (!file || !outside || !view) return unchanged;
  const errorBranch = source.slice(outside.index + outside[0].length, file.index);
  const translate = unique(errorBranch, new RegExp(`${name('translate')}\\("filePreview.errors.notFound"\\)`, 'g'));
  if (!translate || !errorBranch.includes('"filePreview.errors.loadFailed"')) return unchanged;
  const text = source.replace(file[0], () => replaceRead(file))
    .replace(outside[0], () => replaceHost(outside, translate.groups.translate)).replace(view[0], () => replaceRender(view));
  return { text, patched: true };
}
