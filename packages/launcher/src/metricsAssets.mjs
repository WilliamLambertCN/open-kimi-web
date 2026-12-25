import { createHash } from 'node:crypto';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, sep } from 'node:path';
import { metricsAssetPaths, patchOfficialRequestMetrics } from './officialRequestMetrics.mjs';
import { patchOfficialModelThinking } from './officialModelThinking.mjs';
import { patchOfficialModelPicker291 } from './officialModelPicker291.mjs';
import { patchOfficialGlobalThinking, patchOfficialNativePool } from './officialNativeModelSettings.mjs';
import { configuredThinkingStore, patchOfficialSplitModelPicker } from './officialSplitModelPicker.mjs';
import { patchOfficialProjectSessionLimit } from './officialProjectSessionLimit.mjs';
import { patchOfficialImagePreview } from './officialImagePreview.mjs';
import { patchOfficialSessionMedia } from './officialSessionMedia.mjs';
import { patchOfficialStreaming } from './officialStreaming.mjs';
import { patchOfficialWorkspaceVideo } from './officialWorkspaceVideo.mjs';
import { patchMobileSessionIds, patchOfficialSessionPins } from './officialMobileSessionIds.mjs';
import { patchOfficialMobileProviders } from './officialMobileProviders.mjs';
import { patchSideChatDefault } from './officialSideChatDefault.mjs';
import { officialWebCapabilities } from './officialWebCapabilities.mjs';
import { resolveStaticPath, serveStatic } from './staticFiles.mjs';

const SOURCE_LIMIT = 16 * 1024 * 1024;
const ASSET_ROOT = '/__open-kimi-assets';
const state = (result) => result.patched ? 'active' : 'disabled';

async function readBundleFile(root, urlPath) {
  const requested = resolveStaticPath(root, urlPath);
  if (!requested) throw new Error('unsafe-bundle');
  const file = await realpath(requested);
  const rel = relative(root, file);
  if (!rel || isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`) ||
      !resolveStaticPath(root, '/' + rel.split(sep).join('/'))) throw new Error('unsafe-bundle');
  const info = await stat(file);
  if (!info.isFile() || info.size > SOURCE_LIMIT) throw new Error('unavailable-bundle');
  return { file, text: await readFile(file, 'utf8') };
}

function moduleEntry(html) {
  const modules = [...html.matchAll(/<script\b[^>]*>/gi)].map(([tag]) => tag)
    .filter((tag) => /\btype\s*=\s*["']module["']/i.test(tag));
  if (modules.length !== 1) return null;
  const src = modules[0].match(/\bsrc\s*=\s*(["'])([^"']+)\1/i)?.[2];
  return /^\/?assets\/[^?#]+\.js$/.test(src ?? '') ? '/' + src.replace(/^\//, '') : null;
}

function prepareModelControls(source) {
  const store = configuredThinkingStore(source);
  const pool = patchOfficialNativePool(source, store);
  const split = patchOfficialSplitModelPicker(pool.text);
  const picker = split.patched ? split : patchOfficialModelPicker291(pool.text);
  const global = patchOfficialGlobalThinking(picker.text, split.patched ? store : undefined);
  return { text: global.text, patched: picker.patched, capabilities: {
    nativeSecondaryPool: pool.patched, globalModelThinking: global.patched,
  } };
}

function patchBundle(text) {
  const picker = prepareModelControls(text);
  const metrics = patchOfficialRequestMetrics(picker.text);
  const streaming = patchOfficialStreaming(metrics.text);
  const thinking = picker.patched ? { text: streaming.text, patched: false } : patchOfficialModelThinking(streaming.text);
  const projects = patchOfficialProjectSessionLimit(thinking.text);
  const image = patchOfficialImagePreview(projects.text);
  const media = patchOfficialSessionMedia(image.text);
  const video = patchOfficialWorkspaceVideo(media.text);
  const sessionMenu = patchOfficialSessionPins(patchMobileSessionIds(video.text));
  const mobile = patchOfficialMobileProviders(sessionMenu);
  const patched = patchSideChatDefault(mobile.text);
  return { patched, state: metrics.patched ? 'active' : 'incompatible-bundle', hasSubagentDefault: patched !== mobile.text,
    streamingState: state(streaming), modelThinkingState: state(picker.patched ? picker : thinking),
    imagePreviewState: state(image), sessionMediaState: state(media), capabilities: picker.capabilities };
}

function prepareBundle(index, entry, { file, text }) {
  const patches = patchBundle(text);
  const capabilities = { ...officialWebCapabilities(text), ...patches.capabilities };
  if (patches.patched === text) return { state: patches.state, capabilities };
  const hash = createHash('sha256').update(patches.patched).digest('hex').slice(0, 24);
  const prefix = `${ASSET_ROOT}/bundle-v1-${hash}`;
  return { ...patches, capabilities, prefix, index, entry, file, original: text };
}

export async function prepareMetricsAssets(publicDir, enabled) {
  if (!enabled) return { state: 'disabled' };
  try {
    const root = await realpath(publicDir);
    const index = await readBundleFile(root, '/index.html');
    const entry = moduleEntry(index.text);
    if (!entry) return { state: 'incompatible-bundle' };
    return prepareBundle(index.text, entry, await readBundleFile(root, entry));
  } catch {
    return { state: 'unavailable-bundle' };
  }
}

export function metricsPresentationState(metrics) {
  return metrics?.state ?? 'disabled';
}

export function metricsStartupMessage(metrics) {
  const state = metricsPresentationState(metrics);
  if (state === 'disabled') return null;
  return state === 'active' ? 'request metrics: active (bundle structure verified; no version restriction)' :
    `request metrics: unavailable (${state}); official metrics rendering retained`;
}

export function metricsHtml(html, metrics) {
  if (!metrics?.prefix) return html;
  if (html !== metrics.index) throw new Error('official bundle changed; restart the launcher');
  return metricsAssetPaths(html, metrics.prefix);
}

export async function serveMetricsAssets(req, res, { publicDir, metrics }) {
  const path = (req.url ?? '').split('?')[0];
  if (path !== ASSET_ROOT && !path.startsWith(`${ASSET_ROOT}/`)) return false;
  const { prefix } = metrics;
  const transformAsset = (source, file) => {
    if (path.slice(prefix.length) === metrics.entry || file === metrics.file) {
      if (file !== metrics.file || source !== metrics.original) throw new Error('official bundle changed; restart the launcher');
      return metricsAssetPaths(metrics.patched, prefix);
    }
    return metricsAssetPaths(source, prefix);
  };
  if (prefix && path.startsWith(`${prefix}/assets/`) && await serveStatic(publicDir, req, res, undefined, {
    urlPath: path.slice(prefix.length),
    transformAsset: (source, file) => ['.js', '.css'].includes(extname(file)) ? transformAsset(source, file) : source,
  })) return true;
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' }).end('Not Found');
  return true;
}
