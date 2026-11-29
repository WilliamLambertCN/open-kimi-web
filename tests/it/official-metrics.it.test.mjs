import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createLauncher as launch } from '../../packages/launcher/src/serve.mjs';
import { availableHttpPort } from '../testkit/httpPort.mjs';
import { METRICS_ASSET_PREFIX as prefix, STREAMING_ASSET_PREFIX as streamingPrefix }
  from '../../packages/launcher/src/officialRequestMetrics.mjs';
import { fixturePrelude, nativeTimingFixture } from '../../packages/launcher/tests/testkit/officialRequestMetrics.mjs';
import { IMAGE_PREVIEW_ASSET_PREFIX as imagePrefix } from '../../packages/launcher/src/officialImagePreview.mjs';
import { SESSION_MEDIA_ASSET_PREFIX as mediaPrefix } from '../../packages/launcher/src/officialSessionMedia.mjs';
import { sessionMediaFixture } from '../../packages/launcher/tests/testkit/officialSessionMedia.mjs';
import { MOBILE_PROVIDERS_ASSET_PREFIX as providersPrefix } from '../../packages/launcher/src/officialMobileProviders.mjs';
import { mobileProvidersFixture } from '../../packages/launcher/tests/testkit/officialMobileProviders.mjs';

const createLauncher = async (options) => launch({ ...options, port: await availableHttpPort() });

const source = fixturePrelude + nativeTimingFixture + '\nexport const preloads=["assets/part.js"];' +
  '\nexport const load=()=>import("./part.js");\nexport const absolute=()=>import("/assets/part.js");';
const html = '<html><head><script type="module" src="/assets/main.js"></script>' +
  '<link rel="stylesheet" href="/assets/main.css"></head><body>Fictional application</body></html>';
const css = '@font-face{src:url(/assets/font.woff2)}.demo{background:url("./image.png")}';
let root; let publicDir; let launcher;

function raw(path, { method = 'GET', headers = {} } = {}) {
  return new Promise((resolve, reject) => {
    const req = request(launcher.url, { path, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.once('error', reject); req.end();
  });
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'okw-metrics-assets-')); publicDir = join(root, 'public');
  const assets = join(publicDir, 'assets'); const outside = join(root, 'outside');
  await mkdir(assets, { recursive: true }); await mkdir(outside);
  for (const [name, body] of Object.entries({ 'index.html': html, 'assets/main.js': source,
    'assets/main.css': css, 'assets/part.js': 'export const sample="Fictional chunk";',
    'assets/font.woff2': Buffer.from([0, 1, 2, 3]), 'assets/image.png': Buffer.from([4, 5, 6]),
    'assets/private.map': 'Fictional sourcemap', 'assets/.hidden': 'Fictional hidden file' })) {
    await writeFile(join(publicDir, name), body);
  }
  await writeFile(join(outside, 'external.js'), 'Fictional external file');
  await symlink(outside, join(assets, 'external'), process.platform === 'win32' ? 'junction' : 'dir');
  launcher = await createLauncher({ publicDir, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
    interfaces: {}, officialPresentation: true, officialWebVersion: '2.5.2' });
});
afterAll(async () => { await launcher?.close(); await rm(root, { recursive: true, force: true }); });

describe('official step metrics static delivery', () => {
  it('rewrites the entry and patches only the revisioned representation, leaving the official files unchanged', async () => {
    const index = await raw('/');
    expect(index.status).toBe(200);
    expect(index.body.toString()).toContain(`src="${prefix}/assets/main.js"`);
    expect(index.body.toString()).toContain(`href="${prefix}/assets/main.css"`);
    const original = await raw('/assets/main.js'); expect(original.body.toString()).toBe(source);
    const result = await raw(`${prefix}/assets/main.js?revision=fixture`); const text = result.body.toString();
    expect(result.status).toBe(200); expect(result.headers['content-type']).toContain('text/javascript');
    expect(result.headers['cache-control']).toContain('immutable');
    expect(result.headers['x-content-type-options']).toBe('nosniff');
    expect(text).toContain('"data-okw-step-id":O.stepId');
    expect(text).toContain(`preloads=["${prefix.slice(1)}/assets/part.js"]`);
    expect(text).toContain('import("./part.js")'); expect(text).toContain(`import("${prefix}/assets/part.js")`);
    await import(`data:text/javascript;base64,${Buffer.from(text).toString('base64')}`);
    expect(await readFile(join(publicDir, 'assets/main.js'), 'utf8')).toBe(source);
  });
  it('keeps dependent modules, CSS fonts and images in the same namespace and streams binary assets intact', async () => {
    const chunk = await raw(`${prefix}/assets/part.js`);
    expect(chunk.status).toBe(200); expect(chunk.body.toString()).toBe('export const sample="Fictional chunk";');
    const style = await raw(`${prefix}/assets/main.css`);
    expect(style.headers['content-type']).toContain('text/css');
    expect(style.body.toString()).toContain(`url(${prefix}/assets/font.woff2)`);
    expect(style.body.toString()).toContain('url("./image.png")');
    expect((await raw(`${prefix}/assets/font.woff2`)).body).toEqual(Buffer.from([0, 1, 2, 3]));
    expect((await raw(`${prefix}/assets/image.png`)).body).toEqual(Buffer.from([4, 5, 6]));
  });
  it('returns transformed byte lengths for HEAD and compresses the transformed JavaScript for GET', async () => {
    const get = await raw(`${prefix}/assets/main.js`);
    const head = await raw(`${prefix}/assets/main.js`, { method: 'HEAD', headers: { 'accept-encoding': 'gzip' } });
    expect(Number(get.headers['content-length'])).toBe(get.body.length);
    expect(head.status).toBe(200); expect(head.body.length).toBe(0);
    expect(head.headers['content-length']).toBe(String(get.body.length));
    const gzip = await raw(`${prefix}/assets/main.js`, { headers: { 'accept-encoding': 'gzip' } });
    expect(gzip.headers['content-encoding']).toBe('gzip'); expect(gunzipSync(gzip.body)).toEqual(get.body);
  });
  it.each(['/assets/missing.js', '/assets/private.map', '/assets/.hidden', '/assets/external/external.js',
    '/assets/external/missing.js', '/not-assets/main.js', ''])('does not fall back to application HTML for %s', async (path) => {
    const result = await raw(prefix + path);
    expect([400, 404]).toContain(result.status); expect(result.body.toString()).not.toContain('<html');
    expect(result.body.toString()).not.toContain('Fictional');
  });
  it.each(['/assets/%GG', '/assets/%2e%2e/index.html', '/assets/%2e%2e%2f%2e%2e/outside/external.js'])(
    'rejects malformed and escaping paths %s before serving any bytes', async (path) => {
      const result = await raw(prefix + path); expect(result.status).toBe(400);
      expect(result.body.toString()).toBe('Bad Request');
    });
  it('leaves custom web directories on their original module graph and reserves the private namespace', async () => {
    const other = await createLauncher({ publicDir, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: false, officialWebVersion: '2.5.2' });
    try {
      const index = await (await fetch(other.url)).text();
      expect(index).toBe(html); expect(other.requestMetricsState).toBe('disabled');
      expect(await (await fetch(other.url + '/assets/main.js')).text()).toBe(source);
      const missing = await fetch(other.url + prefix + '/assets/main.js');
      expect(missing.status).toBe(404); expect(await missing.text()).not.toContain('<html');
    } finally { await other.close(); }
  });
});

describe('verified streaming activation', () => {
  it.each([false, true])('serves verified 2.6.3 streaming independently of metrics match=%s', async (withMetrics) => {
    const directory = join(root, withMetrics ? 'streaming-with-metrics' : 'streaming-only');
    await mkdir(join(directory, 'assets'), { recursive: true });
    const streaming = 'const Markdown={__name:"Markdown"};const props={mode:"chat",final:x.value,' +
      '"show-tooltips":!1,"smooth-streaming":y.streaming,"batch-rendering":z.value};';
    const original = (withMetrics ? source : '') + streaming;
    await writeFile(join(directory, 'index.html'), html); await writeFile(join(directory, 'assets/main.js'), original);
    await writeFile(join(directory, 'assets/part.js'), 'export const sample="fictional"');
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: '2.6.3' });
    try {
      expect(other.requestMetricsState).toBe(withMetrics ? 'active' : 'incompatible-bundle');
      expect(await (await fetch(other.url)).text()).toContain(`src="${streamingPrefix}/assets/main.js"`);
      expect(await (await fetch(other.url + '/assets/main.js')).text()).toBe(original);
      const module = await fetch(other.url + streamingPrefix + '/assets/main.js');
      expect(module.status).toBe(200);
      const patched = await module.text(); expect(patched).toContain('"smooth-streaming":!1');
      expect(patched.includes('__okwTimingSlots')).toBe(withMetrics);
      expect((await fetch(other.url + streamingPrefix + '/assets/part.js')).status).toBe(200);
      expect((await fetch(other.url + prefix + '/assets/main.js')).status).toBe(404);
      await writeFile(join(directory, 'assets/main.js'), original + 'changed');
      expect((await fetch(other.url + streamingPrefix + '/assets/main.js')).status).toBe(500);
    } finally { await other.close(); }
  });
});

describe('mobile provider settings delivery', () => {
  it.each(['2.8.0', '2.8.1'])('serves the patched form and styles without changing the upstream %s files', async (version) => {
    const directory = join(root, `mobile-providers-${version}`);
    await mkdir(join(directory, 'assets'), { recursive: true });
    await writeFile(join(directory, 'index.html'), html);
    await writeFile(join(directory, 'assets/main.js'), mobileProvidersFixture);
    const app = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1',
      officialPresentation: true, officialWebVersion: version });
    try {
      const index = await (await fetch(app.url)).text();
      expect(index).toContain(`src="${providersPrefix}/assets/main.js"`);
      const path = '/__open-kimi-mobile/mobileProviderSettings.css';
      expect(index).toContain(`rel="stylesheet" href="${path}"`);
      expect(await (await fetch(app.url + path)).text()).toContain('.okw-mobile-providers .okw-provider-model-field');
      const script = await fetch(app.url + providersPrefix + '/assets/main.js');
      expect(script.headers.get('cache-control')).toContain('immutable');
      const patched = await script.text();
      expect(patched).toContain('okw-mobile-providers-entry');
      expect(patched).toContain('okw-provider-model-label');
      expect(await (await fetch(app.url + '/assets/main.js')).text()).toBe(mobileProvidersFixture);
    } finally { await app.close(); }
  });

  it('does not publish a partial form when an upstream model field is missing', async () => {
    const directory = join(root, 'mobile-providers-drift');
    const changed = mobileProvidersFixture.replace('providers.modelContextPlaceholder', 'providers.unknown');
    await mkdir(join(directory, 'assets'), { recursive: true });
    await writeFile(join(directory, 'index.html'), html);
    await writeFile(join(directory, 'assets/main.js'), changed);
    const app = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1',
      officialPresentation: true, officialWebVersion: '2.8.1' });
    try {
      expect(await (await fetch(app.url)).text()).toContain('src="/assets/main.js"');
      expect((await fetch(app.url + providersPrefix + '/assets/main.js')).status).toBe(404);
      expect(await (await fetch(app.url + '/assets/main.js')).text()).toBe(changed);
    } finally { await app.close(); }
  });
});

describe('verified image preview delivery', () => {
  it.each(['2.7.2', '2.8.0'])('serves the %s preview fix without mutating the cached upstream bundle', async (version) => {
    const directory = join(root, `image-preview-${version}`);
    await mkdir(join(directory, 'assets'), { recursive: true });
    const preview = 'const lightbox={__name:"MediaLightbox"};async function resolve(api,media,thumbnail,signal){' +
      'const dimensions=metadata(media)??await probe(url,signal);return dimensions?{src:url,...dimensions,' +
      'objectUrl:objectUrl}:(objectUrl&&URL.revokeObjectURL(objectUrl),null)}';
    await writeFile(join(directory, 'index.html'), html);
    await writeFile(join(directory, 'assets/main.js'), preview);
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: version });
    try {
      expect(other.imagePreviewState).toBe('active');
      expect(await (await fetch(other.url)).text()).toContain(`src="${imagePrefix}/assets/main.js"`);
      expect(await (await fetch(other.url + imagePrefix + '/assets/main.js')).text())
        .toContain('await probe(url,signal)??metadata(media)');
      expect(await (await fetch(other.url + '/assets/main.js')).text()).toBe(preview);
      expect(await readFile(join(directory, 'assets/main.js'), 'utf8')).toBe(preview);
    } finally { await other.close(); }
  });
});

describe('exact 2.7.2 session media delivery', () => {
  it('serves the synchronized route fix in a new graph and preserves the upstream bundle', async () => {
    const directory = join(root, 'session-media-272');
    await mkdir(join(directory, 'assets'), { recursive: true });
    await writeFile(join(directory, 'index.html'), html);
    await writeFile(join(directory, 'assets/main.js'), sessionMediaFixture);
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: '2.7.2' });
    try {
      expect(other.sessionMediaState).toBe('active');
      expect(await (await fetch(other.url)).text()).toContain(`src="${mediaPrefix}/assets/main.js"`);
      const fixed = await fetch(other.url + mediaPrefix + '/assets/main.js');
      expect(fixed.status).toBe(200);
      const text = await fixed.text();
      expect(text).toContain('getFileDownloadUrl:"sessionSync"');
      expect(text).toContain('getSessionMediaUrl:"sessionSync"');
      expect(text).toContain('getSessionMediaBlob:"session"');
      expect(await (await fetch(other.url + '/assets/main.js')).text()).toBe(sessionMediaFixture);
      expect((await fetch(other.url + imagePrefix + '/assets/main.js')).status).toBe(404);
      expect(await readFile(join(directory, 'assets/main.js'), 'utf8')).toBe(sessionMediaFixture);
    } finally { await other.close(); }
  });
});

describe('native streaming delivery', () => {
  it.each(['2.7.2', '2.8.0'])('serves %s metrics without the 2.6.3 streaming patch', async (version) => {
    const directory = join(root, `native-streaming-${version}`);
    await mkdir(join(directory, 'assets'), { recursive: true });
    const streaming = 'const Markdown={__name:"Markdown"};const props={mode:"chat",final:x.value,' +
      '"show-tooltips":!1,"smooth-streaming":y.streaming,"batch-rendering":z.value};';
    const original = source + streaming;
    await writeFile(join(directory, 'index.html'), html);
    await writeFile(join(directory, 'assets/main.js'), original);
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: version });
    try {
      expect(other.requestMetricsState).toBe('active');
      expect(other.streamingState).toBe('disabled');
      const index = await (await fetch(other.url)).text();
      expect(index).toContain(`src="${prefix}/assets/main.js"`);
      expect(index).not.toContain(streamingPrefix);
      const module = await fetch(other.url + prefix + '/assets/main.js');
      expect(module.status).toBe(200);
      const patched = await module.text();
      expect(patched).toContain('__okwTimingSlots');
      expect(patched).toContain(streaming);
      expect(await (await fetch(other.url + '/assets/main.js')).text()).toBe(original);
      expect((await fetch(other.url + streamingPrefix + '/assets/main.js')).status).toBe(404);
      expect(await readFile(join(directory, 'assets/main.js'), 'utf8')).toBe(original);
    } finally { await other.close(); }
  });
});

describe('version-independent metrics activation', () => {
  it.each(['0.43.1', '2.4.1', '2.5.3', '2.6.0', '3.0.0', '3.0.0-beta.1', undefined])(
    'activates only from matching structure regardless of version %s', async (officialWebVersion) => {
      const other = await createLauncher({ publicDir, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
        interfaces: {}, officialPresentation: true, officialWebVersion });
      try {
        expect(other.requestMetricsState).toBe('active');
        const index = await (await fetch(other.url)).text();
        expect(index).toContain(`src="${prefix}/assets/main.js"`);
        expect(index).toContain('<meta name="open-kimi-web-request-metrics" content="active">');
        const module = await fetch(other.url + prefix + '/assets/main.js');
        expect(module.headers.get('content-type')).toContain('text/javascript');
        expect(await module.text()).toContain('__okwTimingSlots');
      } finally { await other.close(); }
    });
  it.each([false, true])('keeps the original graph when actual module missing=%s fails validation', async (missing) => {
    const directory = join(root, missing ? 'missing-module' : 'incompatible');
    await mkdir(join(directory, 'assets'), { recursive: true });
    await writeFile(join(directory, 'index.html'), html);
    if (!missing) await writeFile(join(directory, 'assets/main.js'), '__name:"StepTimingDebug"');
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: '2.5.3' });
    try {
      const state = missing ? 'unavailable-bundle' : 'incompatible-bundle';
      expect(other.requestMetricsState).toBe(state);
      const index = await (await fetch(other.url)).text();
      expect(index).toContain('src="/assets/main.js"'); expect(index).not.toContain(prefix);
      expect(index).toContain(`<meta name="open-kimi-web-request-metrics" content="${state}">`);
      const unavailable = await fetch(other.url + prefix + '/assets/main.js');
      expect(unavailable.status).toBe(404); expect(await unavailable.text()).not.toContain('<html');
    } finally { await other.close(); }
  });
  it('rejects a replaced module symlink rather than serving unverified original code under the active graph', async () => {
    const directory = join(root, 'relinked'); await mkdir(join(directory, 'assets'), { recursive: true });
    await mkdir(join(directory, 'replacement'));
    await writeFile(join(directory, 'index.html'), html); await writeFile(join(directory, 'assets/main.js'), source);
    await writeFile(join(directory, 'replacement/main.js'), source);
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: '2.5.3' });
    try {
      await rm(join(directory, 'assets'), { recursive: true });
      await symlink(join(directory, 'replacement'), join(directory, 'assets'), process.platform === 'win32' ? 'junction' : 'dir');
      expect((await fetch(other.url + prefix + '/assets/main.js')).status).toBe(500);
    } finally { await other.close(); }
  });
  it('rejects changed index or entry bytes rather than silently mixing an unverified graph', async () => {
    const directory = join(root, 'changed'); await mkdir(join(directory, 'assets'), { recursive: true });
    await writeFile(join(directory, 'index.html'), html); await writeFile(join(directory, 'assets/main.js'), source);
    const other = await createLauncher({ publicDir: directory, target: 'http://127.0.0.1:1', host: '127.0.0.1', port: 0,
      interfaces: {}, officialPresentation: true, officialWebVersion: '3.0.0' });
    try {
      await writeFile(join(directory, 'assets/main.js'), source + '\nchanged');
      expect((await fetch(other.url + prefix + '/assets/main.js')).status).toBe(500);
      await writeFile(join(directory, 'index.html'), html + '\nchanged');
      expect((await fetch(other.url)).status).toBe(500);
    } finally { await other.close(); }
  });
});
