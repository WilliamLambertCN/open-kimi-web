import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createLauncher } from '../../packages/launcher/src/serve.mjs';
import { availableHttpPort, listenHttp } from '../testkit/httpPort.mjs';

const alias = 'demo/review.v2';
const targetLine = '"demo/review.v2" = "old note"\n';
const original = 'default_model = "main"\n[secondary_model]\ndefault_model = "other"\n' +
  '[secondary_model.models]\nother = "keep"\n' + targetLine + '[models."demo/review.v2"]\nmodel = "review"\n';
const input = { alias, expectedDefault: 'other', expectedDescription: 'old note' };
const words = { authorization: 'Bearer fixture', 'content-type': 'application/json' };
let root, file, upstream, target, launcher, version, bypass, stale;

async function upstreamResponse(req) {
  if (req.headers.authorization !== words.authorization) return { code: 40101, data: {} };
  if (req.url.endsWith('/meta')) return { code: 0, data: { server_version: version, dangerous_bypass_auth: bypass } };
  const models = { other: 'keep' };
  if (stale || (await readFile(file, 'utf8')).includes(targetLine)) models[alias] = 'old note';
  return { code: 0, data: { default_model: 'main', secondary_model: { defaultModel: 'other', models } } };
}

async function start(home = root, web = '2.8.1') {
  launcher = await createLauncher({ target, publicDir: root, host: '127.0.0.1', port: await availableHttpPort(),
    officialPresentation: true, usageHome: home, officialWebVersion: web });
}

function send(body = input, headers = words, method = 'POST') {
  return fetch(launcher.url + '/api/v1/okw/subagent-pool/remove', {
    method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'pool-remove-')); file = join(root, 'config.toml');
  version = '2.8.1'; bypass = false; stale = false;
  await writeFile(file, original); await writeFile(join(root, 'index.html'), '<html><head></head></html>');
  upstream = createServer(async (req, res) => {
    const envelope = await upstreamResponse(req);
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(envelope));
  });
  target = `http://127.0.0.1:${await listenHttp(upstream)}`;
});

afterEach(async () => {
  await launcher?.close(); launcher = undefined;
  await new Promise((done) => upstream.close(done)); await rm(root, { recursive: true, force: true });
});

describe('managed subagent pool entry removal', () => {
  it.each(['2.8.1', '2.9.1'])('removes only the requested entry and verifies readback on %s', async (web) => {
    version = web;
    await start(root, web);
    expect(await (await fetch(launcher.url)).text()).toContain('name="okw-pool-file-edit"');
    const res = await send(); expect(res.status).toBe(200); expect((await res.json()).data).toEqual({ removed: true });
    const text = await readFile(file, 'utf8'); expect(text).not.toContain('old note');
    expect(text).toContain('[models."demo/review.v2"]'); expect(text).toContain('other = "keep"');
    expect((await send()).status).toBe(409);
  });
  it.each([[null, '2.8.1'], [true, '2.7.2']])('does not advertise or write for home=%s web=%s', async (home, web) => {
    await start(home && root, web); expect(await (await fetch(launcher.url)).text()).not.toContain('name="okw-pool-file-edit"');
    expect((await send()).status).toBe(404); expect(await readFile(file, 'utf8')).toBe(original);
  });
  it('requires the authenticated same-origin caller and a supported authenticated backend', async () => {
    await start();
    expect((await send(input, {})).status).toBe(401);
    expect((await send(input, { ...words, authorization: 'Bearer wrong' })).status).toBe(401);
    expect((await send(input, { ...words, origin: 'https://example.invalid' })).status).toBe(403);
    expect((await send(input, words, 'GET')).status).toBe(405);
    bypass = true; expect((await send()).status).toBe(403);
    bypass = false; version = '9.9.9'; expect((await send()).status).toBe(403);
    expect(await readFile(file, 'utf8')).toBe(original);
  });
  it('refuses a changed description or default, invalid shape, and arbitrary path fields', async () => {
    await start();
    for (const change of [{ expectedDescription: 'stale' }, { expectedDefault: 'main' }, { alias: 'other' }, { alias: 'gone' }]) {
      expect((await send({ ...input, ...change })).status).toBe(409);
    }
    for (const body of [null, { ...input, path: 'other.toml' }, { ...input, expectedDefault: 123 }]) {
      expect((await send(body)).status).toBe(400);
    }
    expect(await readFile(file, 'utf8')).toBe(original);
  });
  it('does not claim success if the backend has not reloaded the edit', async () => {
    stale = true; await start(); const first = send();
    await expect.poll(async () => (await readFile(file, 'utf8')).includes(targetLine)).toBe(false);
    expect((await send()).status).toBe(409);
    const res = await first; expect(res.status).toBe(409); expect((await res.json()).msg).toBe('saveMismatch');
  });
});
