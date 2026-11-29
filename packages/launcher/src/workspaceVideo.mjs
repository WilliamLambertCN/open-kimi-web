import { randomBytes, randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { sendResponse } from './responseCompression.mjs';

const ROOT = '/__open-kimi-mobile/workspace-video';
const PLAY = `${ROOT}/play/`;
const COOKIE = 'okwVideo';
const IDLE_MS = 2 * 60 * 60 * 1000;
const HEADERS = { 'cache-control': 'private, no-store', 'cross-origin-resource-policy': 'same-origin',
  'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' };

function safePart(part) {
  return part && part !== '.' && part !== '..' && !/[\\/:\x00-\x1f\x7f]/u.test(part);
}

function downloadPath(raw) {
  const match = /^\/api\/v1\/sessions\/([\w-]+)\/fs\/(.+):download$/.exec(raw);
  if (!match || /[?#\\]/.test(raw)) return null;
  try {
    const parts = match[2].split('/').map(decodeURIComponent);
    if (!parts.every(safePart) || !/\.mp4$/i.test(parts.at(-1))) return null;
    return `/api/v1/sessions/${match[1]}/fs/${parts.map(encodeURIComponent).join('/')}:download`;
  } catch { return null; }
}

function sameOrigin(req) {
  const origin = `${req.socket.encrypted ? 'https' : 'http'}://${req.headers.host}`;
  return (!req.headers.origin || req.headers.origin === origin) &&
    (!req.headers['sec-fetch-site'] || ['same-origin', 'none'].includes(req.headers['sec-fetch-site']));
}

function empty(res, status, headers = {}) {
  res.writeHead(status, { ...HEADERS, ...headers }).end();
}

function upstream(target, path, authorization, range, signal) {
  return fetch(new URL(path, target), {
    headers: { authorization, 'accept-encoding': 'identity', ...(range ? { range } : {}) },
    redirect: 'manual', signal,
  });
}

async function issue(req, res, target, path, grants) {
  const authorization = req.headers.authorization;
  if (!/^Bearer \S+$/i.test(authorization ?? '')) return empty(res, 401);
  if (!path) return empty(res, 400);
  const response = await upstream(target, path, authorization, 'bytes=0-0', AbortSignal.timeout(10000));
  const size = /^bytes 0-0\/(\d+)$/.exec(response.headers.get('content-range'))?.[1];
  await response.body?.cancel();
  if (response.status !== 206 || !size) return empty(res, upstreamFailure(response.status));
  const url = PLAY + randomUUID();
  const secret = randomBytes(24).toString('base64url');
  const timer = setTimeout(() => grants.delete(url), IDLE_MS).unref();
  grants.set(url, { path, authorization, secret, timer });
  const cookie = `${COOKIE}=${secret}; Path=${url}; HttpOnly; SameSite=Strict${req.socket.encrypted ? '; Secure' : ''}`;
  res.writeHead(200, { ...HEADERS, 'content-type': 'application/json', 'set-cookie': cookie }).end(JSON.stringify({ url, size }));
}

function upstreamFailure(status) {
  return [400, 401, 403, 404, 413, 416].includes(status) ? status : 502;
}

function mediaHeaders(response) {
  const headers = { ...HEADERS, 'accept-ranges': 'bytes', 'content-type': 'video/mp4', 'content-disposition': 'inline' };
  for (const key of ['content-length', 'content-range', 'etag', 'last-modified']) {
    if (response.headers.has(key)) headers[key] = response.headers.get(key);
  }
  return headers;
}

async function stream(req, res, target, grant, signal) {
  const range = req.headers.range;
  const response = await upstream(target, grant.path, grant.authorization, range, signal);
  if (range && response.status === 200) {
    const length = response.headers.get('content-length');
    await response.body?.cancel();
    return empty(res, 416, length ? { 'content-range': `bytes */${length}` } : {});
  }
  if (![200, 206].includes(response.status) || !response.body) {
    await response.body?.cancel();
    return empty(res, upstreamFailure(response.status));
  }
  await sendResponse(req, res, { statusCode: response.status, headers: mediaHeaders(response),
    body: Readable.fromWeb(response.body) });
}

async function play(req, res, target, grant) {
  if (!grant || !req.headers.cookie?.split(/;\s*/).includes(`${COOKIE}=${grant.secret}`)) return empty(res, 401);
  const controller = new AbortController();
  const stop = () => controller.abort();
  res.once('close', stop);
  grant.timer.refresh();
  try { await stream(req, res, target, grant, controller.signal); }
  finally { res.off('close', stop); }
}

export function createWorkspaceVideo(target) {
  const grants = new Map();
  return {
    async serve(req, res) {
      if (!req.url.startsWith(ROOT + '/')) return false;
      if (!sameOrigin(req)) empty(res, 403);
      else if (req.url.startsWith(PLAY)) {
        if (req.method === 'GET') await play(req, res, target, grants.get(req.url));
        else empty(res, 405, { allow: 'GET' });
      } else if (req.method === 'POST') await issue(req, res, target, downloadPath(req.url.slice(ROOT.length)), grants);
      else empty(res, 405, { allow: 'POST' });
      return true;
    },
    close() {
      for (const grant of grants.values()) clearTimeout(grant.timer);
      grants.clear();
    },
  };
}
