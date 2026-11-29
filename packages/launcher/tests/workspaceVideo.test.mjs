import { createServer } from 'node:http';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { listenHttp } from '../../../tests/testkit/httpPort.mjs';
import { createWorkspaceVideo } from '../src/workspaceVideo.mjs';

const root = '/__open-kimi-mobile/workspace-video';
const path = '/api/v1/sessions/session-1/fs/folder/a%20clip.MP4:download';
const bearer = 'Bearer fictional-video-test';
const servers = [];
let base;
let service;
let received;
let valid;

async function listen(handler) {
  const server = createServer(handler);
  servers.push(server);
  return `http://127.0.0.1:${await listenHttp(server)}`;
}

function backend(req, res) {
  const { authorization, range, cookie } = req.headers;
  received.push({ path: req.url, authorization, range, cookie });
  if (authorization !== bearer || !valid) return res.writeHead(401).end();
  if (req.url !== path) return res.writeHead(413).end(JSON.stringify({ code: 41304 }));
  const data = Buffer.from('0123456789');
  const intervals = { 'bytes=0-0': [0, 0], 'bytes=6-8': [6, 8] };
  const interval = intervals[range];
  if (!interval) return res.writeHead(200, { 'content-length': data.length }).end(data);
  const [start, end] = interval;
  res.writeHead(206, { 'content-type': 'application/octet-stream', 'content-range': `bytes ${start}-${end}/${data.length}`,
    'content-disposition': 'attachment', 'content-length': end - start + 1 }).end(data.subarray(start, end + 1));
}

function issue(requestPath = path, authorization = bearer) {
  return fetch(base + root + requestPath, { method: 'POST', headers: { authorization } });
}

async function open() {
  const response = await issue();
  expect(response.status).toBe(200);
  const { url, size } = await response.json();
  const cookie = response.headers.get('set-cookie');
  expect(size).toBe('10');
  expect(cookie).toContain(`Path=${url}; HttpOnly; SameSite=Strict`);
  return { url: base + url, cookie: cookie.split(';')[0] };
}

beforeEach(async () => {
  valid = true;
  received = [];
  service = createWorkspaceVideo(await listen(backend));
  base = await listen(async (req, res) => {
    if (!await service.serve(req, res)) res.writeHead(404).end();
  });
});

afterEach(async () => {
  service.close();
  await Promise.all(servers.splice(0).map((server) => new Promise((resolve) => {
    server.close(resolve);
    server.closeAllConnections();
  })));
});

describe('workspace video transport', () => {
  it('relays only the requested original bytes with inline video headers', async () => {
    const { url, cookie } = await open();
    const res = await fetch(url, { headers: { cookie, range: 'bytes=6-8' } });
    expect(res.status).toBe(206);
    expect(res.headers.get('content-type')).toBe('video/mp4');
    expect(res.headers.get('content-disposition')).toBe('inline');
    expect(res.headers.get('content-range')).toBe('bytes 6-8/10');
    expect(res.headers.get('content-length')).toBe('3');
    expect(await res.text()).toBe('678');
    expect(received).toEqual(['bytes=0-0', 'bytes=6-8'].map((range) => ({ path, authorization: bearer, range,
      cookie: undefined })));
  });
  it('does not relay an entire upstream 200 when a range is unsatisfiable', async () => {
    const { url, cookie } = await open();
    const res = await fetch(url, { headers: { cookie, range: 'bytes=10-' } });
    expect(res.status).toBe(416);
    expect(res.headers.get('content-range')).toBe('bytes */10');
    expect(await res.text()).toBe('');
  });
  it('requires valid bearer before issuing a grant and respects upstream rejection', async () => {
    expect((await issue(path, '')).status).toBe(401);
    expect(received).toEqual([]);
    expect((await issue(path, 'Bearer incorrect')).status).toBe(401);
    expect((await issue(path.replace('folder', 'external-symlink'))).status).toBe(413);
  });
  it('does not grant an arbitrary download, external-link option, or non-video route', async () => {
    for (const suffix of [path + '?allow_external_symlinks=true', path.replace('MP4', 'pdf'), path.replace('folder', '%2F'),
      '/api/v1/fs/a.mp4:download', path.replace('folder', 'C%3A')]) {
      expect((await issue(suffix)).status).toBe(400);
    }
    expect(received).toEqual([]);
  });
  it('does not authorize by URL alone and cannot reuse a cookie on another ticket', async () => {
    const first = await open();
    const next = await open();
    expect((await fetch(first.url)).status).toBe(401);
    expect((await fetch(next.url, { headers: { cookie: first.cookie } })).status).toBe(401);
    expect((await fetch(first.url, { headers: { cookie: first.cookie, origin: 'https://other.invalid' } })).status).toBe(403);
    valid = false;
    expect((await fetch(first.url, { headers: { cookie: first.cookie } })).status).toBe(401);
  });
});
