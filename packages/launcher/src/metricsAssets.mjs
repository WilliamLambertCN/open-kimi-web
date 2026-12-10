import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, sep } from 'node:path';
import { METRICS_ASSET_PREFIX, STREAMING_ASSET_PREFIX, metricsAssetPaths,
  patchOfficialRequestMetrics } from './officialRequestMetrics.mjs';
import { patchOfficialModelThinking, THINKING_ASSET_PREFIX, THINKING_PREVIEW_ASSET_PREFIX }
  from './officialModelThinking.mjs';
import { MODEL_PICKER_291_PREFIX, patchOfficialModelPicker291 } from './officialModelPicker291.mjs';
import { IMAGE_PREVIEW_ASSET_PREFIX, patchOfficialImagePreview } from './officialImagePreview.mjs';
import { SESSION_MEDIA_ASSET_PREFIX, patchOfficialSessionMedia } from './officialSessionMedia.mjs';
import { patchOfficialStreaming } from './officialStreaming.mjs';
import { VIDEO_ASSET_PREFIX, patchOfficialWorkspaceVideo } from './officialWorkspaceVideo.mjs';
import { MOBILE_SESSION_IDS_PREFIX, patchMobileSessionIds } from './officialMobileSessionIds.mjs';
import { MOBILE_PROVIDERS_ASSET_PREFIX, patchOfficialMobileProviders } from './officialMobileProviders.mjs';
import { patchSideChatDefault, SIDE_CHAT_DEFAULT_PREFIX } from './officialSideChatDefault.mjs';
import { resolveStaticPath, serveStatic } from './staticFiles.mjs';

const SOURCE_LIMIT = 16 * 1024 * 1024;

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

function bundlePrefix(version, { media, image, thinking, streaming, metrics }) {
  if (version === '2.8.0' && thinking.patched) return THINKING_PREVIEW_ASSET_PREFIX;
  return [
    [media, SESSION_MEDIA_ASSET_PREFIX], [image, IMAGE_PREVIEW_ASSET_PREFIX],
    [thinking, THINKING_ASSET_PREFIX], [streaming, STREAMING_ASSET_PREFIX], [metrics, METRICS_ASSET_PREFIX],
  ].find(([result]) => result.patched)?.[1];
}

function patchBundle(text, version) {
  const picker = patchOfficialModelPicker291(text, version);
  const metrics = patchOfficialRequestMetrics(picker.text);
  const streaming = patchOfficialStreaming(metrics.text, version);
  const thinking = patchOfficialModelThinking(streaming.text, version);
  const image = patchOfficialImagePreview(thinking.text, version);
  const media = patchOfficialSessionMedia(image.text, version);
  const state = (result) => result.patched ? 'active' : 'incompatible-bundle';
  const video = patchOfficialWorkspaceVideo(media.text, version);
  const prefix = video.patched ? VIDEO_ASSET_PREFIX : bundlePrefix(version, { media, image, thinking, streaming, metrics });
  const withIds = patchMobileSessionIds(video.text, version);
  const mobile = patchOfficialMobileProviders(withIds, version);
  const mobilePrefix = withIds === video.text ? prefix : MOBILE_SESSION_IDS_PREFIX;
  const patched = patchSideChatDefault(mobile.text, version);
  const hasSubagentDefault = patched !== mobile.text;
  const previousPrefix = mobile.patched ? MOBILE_PROVIDERS_ASSET_PREFIX : mobilePrefix;
  const prefixWithSideChat = hasSubagentDefault ? SIDE_CHAT_DEFAULT_PREFIX : previousPrefix;
  return { state: state(metrics), patched, prefix: picker.patched ? MODEL_PICKER_291_PREFIX : prefixWithSideChat,
    hasSubagentDefault,
    streamingState: version === '2.6.3' ? state(streaming) : 'disabled',
    modelThinkingState: ['2.7.2', '2.8.0'].includes(version) ? state(thinking) : 'disabled',
    imagePreviewState: ['2.7.2', '2.8.0'].includes(version) ? state(image) : 'disabled',
    sessionMediaState: version === '2.7.2' ? state(media) : 'disabled' };
}

export async function prepareMetricsAssets(publicDir, enabled, version) {
  if (!enabled) return { state: 'disabled' };
  const failure = (state) => ({ state,
    ...(version === '2.6.3' ? { streamingState: state } : {}),
    ...(['2.7.2', '2.8.0'].includes(version) ? { modelThinkingState: state, imagePreviewState: state } : {}),
    ...(version === '2.7.2' ? { sessionMediaState: state } : {}),
  });
  try {
    const root = await realpath(publicDir);
    const index = await readBundleFile(root, '/index.html');
    const entry = moduleEntry(index.text);
    if (!entry) return failure('incompatible-bundle');
    const source = await readBundleFile(root, entry);
    const patches = patchBundle(source.text, version);
    return patches.prefix ? { ...patches, index: index.text, entry, file: source.file, original: source.text } :
      failure('incompatible-bundle');
  } catch {
    return failure('unavailable-bundle');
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
  const prefixes = [MODEL_PICKER_291_PREFIX, SIDE_CHAT_DEFAULT_PREFIX, MOBILE_PROVIDERS_ASSET_PREFIX,
    MOBILE_SESSION_IDS_PREFIX, VIDEO_ASSET_PREFIX, METRICS_ASSET_PREFIX, STREAMING_ASSET_PREFIX,
    THINKING_ASSET_PREFIX, THINKING_PREVIEW_ASSET_PREFIX, IMAGE_PREVIEW_ASSET_PREFIX, SESSION_MEDIA_ASSET_PREFIX];
  const prefix = prefixes.find((value) => path === value || path.startsWith(`${value}/`));
  if (!prefix) return false;
  const transformAsset = (source, file) => {
    if (path.slice(prefix.length) === metrics.entry || file === metrics.file) {
      if (file !== metrics.file || source !== metrics.original) throw new Error('official bundle changed; restart the launcher');
      return metricsAssetPaths(metrics.patched, prefix);
    }
    return metricsAssetPaths(source, prefix);
  };
  if (metrics.prefix === prefix && path.startsWith(`${prefix}/assets/`) && await serveStatic(publicDir, req, res, undefined, {
    urlPath: path.slice(prefix.length),
    transformAsset: (source, file) => ['.js', '.css'].includes(extname(file)) ? transformAsset(source, file) : source,
  })) return true;
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8', 'x-content-type-options': 'nosniff' }).end('Not Found');
  return true;
}
