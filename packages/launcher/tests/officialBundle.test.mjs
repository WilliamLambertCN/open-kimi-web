// Unit tests for the official-bundle machinery: version resolution, patch
// functions, and the cache/staging state machine. Downloads are fakes; the
// one real process spawn is `tar`, because the staging path genuinely
// extracts a tarball (created here with the same system tar).
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  ensureOfficialBundle,
  isBundleVersion,
  isBundleComplete,
  officialCacheDir,
  officialCacheRoot,
  patchIndexHtml,
  patchRuntimeTitle,
  resolveOfficialVersion,
  tarballUrls,
  OFFICIAL_FALLBACK_VERSION,
  OFFICIAL_PAGE_TITLE,
} from '../src/officialBundle.mjs';

const tar = promisify(execFile);

// Matches the 2.1.1 minified title composer (see patchRuntimeTitle).
const BUNDLE_TITLE_SNIPPET = 'function KXe(e,t){return e!==""?e:t?`${VXe(t)} | Kimi Code`:"Kimi Code"}';
const INDEX_HTML = [
  '<!doctype html><html><head>',
  '<script src="/boot.js"></script>',
  '<title>Kimi Code Web</title>',
  '</head><body></body></html>',
].join('\n');

let root;

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), 'official-bundle-ut-'));
});

afterAll(() => {
  rmSync(root, { recursive: true, force: true });
});

function metaFetch(version, { status = 200 } = {}) {
  return vi.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({ code: 0, data: { server_version: version } }),
  }));
}

describe('resolveOfficialVersion', () => {
  it.each(['2.1.1', '2.4.1', '2.6.0', '2.6.1', '2.7.2', '2.8.0', '9.8.7'])
    ('returns the target server version %s from /api/v1/meta instead of the fallback', async (version) => {
      const fetchImpl = metaFetch(version);
      const url = 'http://127.0.0.1:58627';
      await expect(resolveOfficialVersion(url, null, fetchImpl)).resolves.toBe(version);
      expect(fetchImpl).toHaveBeenCalledWith(`${url}/api/v1/meta`, {
        headers: {},
        signal: expect.any(AbortSignal),
      });
    });

  it('sends the bearer token when one is available', async () => {
    const fetchImpl = metaFetch('2.0.2');
    await resolveOfficialVersion('http://127.0.0.1:58627', 'tok', fetchImpl);
    expect(fetchImpl).toHaveBeenCalledWith('http://127.0.0.1:58627/api/v1/meta', {
      headers: { authorization: 'Bearer tok' },
      signal: expect.any(AbortSignal),
    });
  });

  it.each([
    ['http error', metaFetch('2.0.2', { status: 404 })],
    ['network failure', async () => { throw new Error('ECONNREFUSED'); }],
    ['missing version', metaFetch(undefined)],
    ['path-like version', metaFetch('../../etc')],
  ])('falls back to the pinned version on %s', async (_name, fetchImpl) => {
    expect(OFFICIAL_FALLBACK_VERSION).toBe('2.8.0');
    await expect(resolveOfficialVersion('http://127.0.0.1:58627', null, fetchImpl)).resolves.toBe(
      OFFICIAL_FALLBACK_VERSION,
    );
  });
});

describe('isBundleVersion', () => {
  it.each(['0.43.1', '1.2.3-beta.1', '1.2.3+build.7'])('accepts exact package version %s', (version) => {
    expect(isBundleVersion(version)).toBe(true);
  });

  it.each(['.', '..', 'latest', '1', '1.2', '../1.2.3', '1.2.3/other', '1.2.3-'])(
    'rejects unsafe or non-exact version %s',
    (version) => {
      expect(isBundleVersion(version)).toBe(false);
    },
  );
});

describe('tarballUrls', () => {
  it('tries npmjs first and npmmirror as the mirror fallback', () => {
    expect(tarballUrls('0.43.1')).toEqual([
      'https://registry.npmjs.org/@moonshot-ai/kimi-code/-/kimi-code-0.43.1.tgz',
      'https://registry.npmmirror.com/@moonshot-ai/kimi-code/-/kimi-code-0.43.1.tgz',
    ]);
  });
});

describe('patchIndexHtml', () => {
  it('rewrites the static document title', () => {
    const { count, text } = patchIndexHtml(INDEX_HTML);
    expect(count).toBe(1);
    expect(text).toContain(`<title>${OFFICIAL_PAGE_TITLE}</title>`);
    expect(text).not.toContain('Kimi Code Web');
  });

  it('leaves everything else untouched and tolerates a missing title', () => {
    expect(patchIndexHtml('<html>no title</html>')).toEqual({ count: 0, text: '<html>no title</html>' });
  });
});

describe('patchRuntimeTitle', () => {
  it('rewrites the runtime title template and its fallback', () => {
    const { count, text } = patchRuntimeTitle(BUNDLE_TITLE_SNIPPET);
    expect(count).toBe(1);
    expect(text).toBe(
      'function KXe(e,t){return e!==""?e:t?`${VXe(t)} | open Kimi-Code`:"open Kimi-Code"}',
    );
    expect(text).not.toContain('Kimi Code');
  });

  it('leaves non-title brand strings alone (no template, no match)', () => {
    const source = 'i18n={brand:"Kimi Code",notifyTitle:"Kimi Code · Turn finished"}';
    expect(patchRuntimeTitle(source)).toEqual({ count: 0, text: source });
  });

  it('is a no-op when the template shape changed', () => {
    const source = 'function uze(e,t){return t}';
    expect(patchRuntimeTitle(source)).toEqual({ count: 0, text: source });
  });
});

describe('officialCacheDir', () => {
  it('nests the version under the cache root', () => {
    expect(officialCacheDir('0.43.1', '/home/u/.open-kimi-web/official-web')).toBe(
      join('/home/u/.open-kimi-web/official-web', '0.43.1'),
    );
    expect(officialCacheRoot('/home/u')).toBe(join('/home/u', '.open-kimi-web', 'official-web'));
  });

  it.each(['.', '..', 'latest'])('rejects unsafe cache version %s', (version) => {
    expect(() => officialCacheDir(version, '/home/u/.open-kimi-web/official-web')).toThrow(/invalid.*version/);
  });
});

describe('isBundleComplete', () => {
  it('rejects an otherwise-shaped cache with no asset files', async () => {
    const cacheDir = join(root, 'empty-assets');
    mkdirSync(join(cacheDir, 'assets'), { recursive: true });
    writeFileSync(join(cacheDir, 'index.html'), 'index');
    writeFileSync(join(cacheDir, 'boot.js'), 'boot');
    writeFileSync(join(cacheDir, 'LICENSE'), 'MIT');
    await expect(isBundleComplete(cacheDir)).resolves.toBe(false);
  });

  it('requires non-empty index, boot, and license files', async () => {
    const cacheDir = join(root, 'empty-required-file');
    mkdirSync(join(cacheDir, 'assets'), { recursive: true });
    writeFileSync(join(cacheDir, 'index.html'), 'index');
    writeFileSync(join(cacheDir, 'boot.js'), '');
    writeFileSync(join(cacheDir, 'LICENSE'), 'MIT');
    writeFileSync(join(cacheDir, 'assets', 'index.js'), 'asset');
    await expect(isBundleComplete(cacheDir)).resolves.toBe(false);
  });
});

// Builds a real npm-tarball-shaped fixture so staging runs without mocks.
async function makeFixtureTarball(version, webDir = 'dist-web', options = {}) {
  const staging = join(root, `src-${version}-${Math.random().toString(36).slice(2)}`);
  const distWeb = join(staging, 'package', webDir);
  mkdirSync(join(distWeb, 'assets'), { recursive: true });
  writeFileSync(join(distWeb, 'index.html'), INDEX_HTML);
  if (options.omitBoot !== true) writeFileSync(join(distWeb, 'boot.js'), 'upstream boot\n');
  writeFileSync(join(distWeb, 'assets', `index-${version}.js`), BUNDLE_TITLE_SNIPPET);
  if (options.omitLicense !== true) {
    writeFileSync(join(staging, 'package', 'LICENSE'), 'MIT, Copyright (c) Moonshot AI\n');
  }
  const tarball = join(root, `fixture-${version}.tgz`);
  // cwd + relative names: GNU tar reads `C:` as a remote host otherwise.
  await tar('tar', ['-czf', 'fixture.tgz', 'package'], { cwd: staging });
  copyFileSync(join(staging, 'fixture.tgz'), tarball);
  rmSync(staging, { recursive: true, force: true });
  return tarball;
}

const offlineFetch = () => Promise.resolve({ ok: false, status: 404 });

describe('ensureOfficialBundle', () => {
  it('stages, patches, and drops boot.js + LICENSE into the cache on a miss', async () => {
    const tarball = await makeFixtureTarball('1.2.3');
    const cacheDir = join(root, 'official-web', '1.2.3');
    const { copyFileSync } = await import('node:fs');
    const downloadImpl = vi.fn(async (_url, dest) => copyFileSync(tarball, dest));
    const log = vi.fn();
    const result = await ensureOfficialBundle({
      version: '1.2.3', cacheDir, downloadImpl, fetchImpl: offlineFetch, log,
    });
    expect(result).toEqual({ dir: cacheDir, cached: false });
    expect(downloadImpl).toHaveBeenCalledOnce();
    expect(log.mock.calls.some(([line]) => line.includes('registry.npmjs.org'))).toBe(true);
    expect(await isBundleComplete(cacheDir)).toBe(true);
    expect(await import('node:fs/promises').then((fs) => fs.readFile(join(cacheDir, 'index.html'), 'utf8')))
      .toContain(`<title>${OFFICIAL_PAGE_TITLE}</title>`);
    expect(existsSync(join(cacheDir, 'LICENSE'))).toBe(true);
    expect(existsSync(join(cacheDir, 'boot.js'))).toBe(true);
    expect(await import('node:fs/promises').then((fs) => fs.readFile(join(cacheDir, 'boot.js'), 'utf8')))
      .toBe('upstream boot\n');
    const patchedJs = await import('node:fs/promises').then((fs) =>
      fs.readFile(join(cacheDir, 'assets', 'index-1.2.3.js'), 'utf8'));
    expect(patchedJs).toContain(' | open Kimi-Code');
    expect(patchedJs).not.toContain('Kimi Code');
  });

  it('stages and patches packages shipped under package/web-dist', async () => {
    const tarball = await makeFixtureTarball('2.9.1', 'web-dist');
    const cacheDir = join(root, 'official-web', '2.9.1');
    const downloadImpl = vi.fn(async (_url, dest) => copyFileSync(tarball, dest));
    const fetchImpl = integrityFetch('2.9.1', tarball);
    const result = await ensureOfficialBundle({ version: '2.9.1', cacheDir, downloadImpl, fetchImpl });
    expect(result).toEqual({ dir: cacheDir, cached: false });
    expect(downloadImpl).toHaveBeenCalledOnce();
    expect(await isBundleComplete(cacheDir)).toBe(true);
    expect(readFileSync(join(cacheDir, 'index.html'), 'utf8')).toContain(`<title>${OFFICIAL_PAGE_TITLE}</title>`);
  });

  it.each([
    ['unknown web root', '2.9.9', 'unknown-web', {}, /no web entry in package\/web-dist or package\/dist-web/],
    ['missing LICENSE', '2.9.8', 'web-dist', { omitLicense: true }, /missing package\/LICENSE/],
    ['incomplete bundle', '2.9.7', 'web-dist', { omitBoot: true }, /missing required files or assets/],
  ])('rejects valid tarballs with %s without mirror fallback or cache write', async (_label, version, webDir, opts, msg) => {
    const tarball = await makeFixtureTarball(version, webDir, opts);
    const cacheDir = join(root, 'official-web', version);
    const downloadImpl = vi.fn(async (_url, dest) => copyFileSync(tarball, dest));
    await expect(
      ensureOfficialBundle({ version, cacheDir, downloadImpl, fetchImpl: integrityFetch(version, tarball) }),
    ).rejects.toThrow(msg);
    expect(downloadImpl).toHaveBeenCalledOnce();
    expect(existsSync(cacheDir)).toBe(false);
  });

  it('hits the cache without downloading', async () => {
    const cacheDir = join(root, 'official-web', '4.5.6');
    mkdirSync(join(cacheDir, 'assets'), { recursive: true });
    writeFileSync(join(cacheDir, 'index.html'), `<title>${OFFICIAL_PAGE_TITLE}</title>`);
    writeFileSync(join(cacheDir, 'boot.js'), 'x');
    writeFileSync(join(cacheDir, 'LICENSE'), 'MIT');
    writeFileSync(join(cacheDir, 'assets', 'index.js'), 'x');
    const downloadImpl = vi.fn();
    const result = await ensureOfficialBundle({ version: '4.5.6', cacheDir, downloadImpl });
    expect(result).toEqual({ dir: cacheDir, cached: true });
    expect(downloadImpl).not.toHaveBeenCalled();
  });

  it('treats a half-written cache as a miss and restages over it', async () => {
    const tarball = await makeFixtureTarball('7.8.9');
    const cacheDir = join(root, 'official-web', '7.8.9');
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(join(cacheDir, 'index.html'), 'partial');
    const downloadImpl = async (_url, dest) => {
      const { copyFileSync } = await import('node:fs');
      copyFileSync(tarball, dest);
    };
    await ensureOfficialBundle({ version: '7.8.9', cacheDir, downloadImpl, fetchImpl: offlineFetch });
    expect(await isBundleComplete(cacheDir)).toBe(true);
  });
});

describe('ensureOfficialBundle fallback and concurrency', () => {
  it('tries npmjs then the npmmirror when the first response is not a tarball', async () => {
    const tarball = await makeFixtureTarball('0.0.1');
    const cacheDir = join(root, 'official-web', '0.0.1');
    const downloadImpl = vi.fn(async (_url, dest) => {
      if (downloadImpl.mock.calls.length === 1) writeFileSync(dest, '<html>proxy error</html>');
      else copyFileSync(tarball, dest);
    });
    await expect(
      ensureOfficialBundle({ version: '0.0.1', cacheDir, downloadImpl, fetchImpl: offlineFetch }),
    ).resolves.toEqual({
      dir: cacheDir,
      cached: false,
    });
    expect(downloadImpl.mock.calls.map(([url]) => url)).toEqual(tarballUrls('0.0.1'));
  });

  it('serializes concurrent provisioning of the same version', async () => {
    const tarball = await makeFixtureTarball('0.0.2');
    const cacheDir = join(root, 'official-web', '0.0.2');
    const downloadImpl = vi.fn(async (_url, dest) => copyFileSync(tarball, dest));
    const results = await Promise.all([
      ensureOfficialBundle({ version: '0.0.2', cacheDir, downloadImpl, fetchImpl: offlineFetch }),
      ensureOfficialBundle({ version: '0.0.2', cacheDir, downloadImpl, fetchImpl: offlineFetch }),
    ]);
    expect(downloadImpl).toHaveBeenCalledOnce();
    expect(results.map(({ cached }) => cached).sort()).toEqual([false, true]);
  });

  it('rejects an unsafe version before touching the cache path', async () => {
    const cacheDir = join(root, 'do-not-touch');
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(join(cacheDir, 'sentinel'), 'keep');
    await expect(ensureOfficialBundle({ version: '..', cacheDir })).rejects.toThrow(/invalid.*version/);
    expect(existsSync(join(cacheDir, 'sentinel'))).toBe(true);
  });

  it('reports every source when all downloads fail', async () => {
    const cacheDir = join(root, 'official-web', '0.0.0');
    mkdirSync(cacheDir, { recursive: true });
    writeFileSync(join(cacheDir, 'sentinel'), 'keep damaged cache until replacement is ready');
    const downloadImpl = vi.fn(async () => { throw new Error('curl: (56) recv failure'); });
    await expect(
      ensureOfficialBundle({ version: '0.0.0', cacheDir, downloadImpl, fetchImpl: offlineFetch }),
    ).rejects.toThrow(/registry\.npmjs\.org[\s\S]*registry\.npmmirror\.com/);
    expect(downloadImpl.mock.calls.map(([url]) => url)).toEqual(tarballUrls('0.0.0'));
    expect(await isBundleComplete(cacheDir)).toBe(false);
    expect(await import('node:fs/promises').then((fs) => fs.readFile(join(cacheDir, 'sentinel'), 'utf8')))
      .toBe('keep damaged cache until replacement is ready');
  });
});

// Real packument wire shape: registry metadata carries per-version
// `dist.integrity` SRI strings (verified against npmjs + npmmirror 0.43.1).
function integrityFetch(version, tarball) {
  const integrity = `sha512-${createHash('sha512').update(readFileSync(tarball)).digest('base64')}`;
  return vi.fn(async () => ({
    ok: true,
    json: async () => ({ versions: { [version]: { dist: { integrity } } } }),
  }));
}

describe('ensureOfficialBundle tarball integrity', () => {
  it('verifies the downloaded tarball against the registry sha512', async () => {
    const tarball = await makeFixtureTarball('2.3.4');
    const cacheDir = join(root, 'official-web', '2.3.4');
    const downloadImpl = vi.fn(async (_url, dest) => copyFileSync(tarball, dest));
    const fetchImpl = integrityFetch('2.3.4', tarball);
    const result = await ensureOfficialBundle({ version: '2.3.4', cacheDir, downloadImpl, fetchImpl });
    expect(result).toEqual({ dir: cacheDir, cached: false });
    expect(downloadImpl).toHaveBeenCalledOnce();
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://registry.npmjs.org/@moonshot-ai/kimi-code',
      { signal: expect.any(AbortSignal) },
    );
    expect(await isBundleComplete(cacheDir)).toBe(true);
  });

  it('falls back to the mirror when the first tarball fails the integrity check', async () => {
    const tarball = await makeFixtureTarball('2.3.5');
    const cacheDir = join(root, 'official-web', '2.3.5');
    // Both registries publish the same upstream integrity, so the metadata
    // expectation stays identical while the first source serves bad bytes.
    const fetchImpl = integrityFetch('2.3.5', tarball);
    const downloadImpl = vi.fn(async (url, dest) => {
      if (url.includes('registry.npmjs.org')) writeFileSync(dest, 'tampered bytes');
      else copyFileSync(tarball, dest);
    });
    const result = await ensureOfficialBundle({ version: '2.3.5', cacheDir, downloadImpl, fetchImpl });
    expect(result).toEqual({ dir: cacheDir, cached: false });
    expect(downloadImpl.mock.calls.map(([url]) => url)).toEqual(tarballUrls('2.3.5'));
    expect(await isBundleComplete(cacheDir)).toBe(true);
  });

  it('rejects with both sources reported when every tarball fails verification', async () => {
    const tarball = await makeFixtureTarball('2.3.6');
    const cacheDir = join(root, 'official-web', '2.3.6');
    const fetchImpl = integrityFetch('2.3.6', tarball);
    const downloadImpl = vi.fn(async (_url, dest) => writeFileSync(dest, 'tampered bytes'));
    await expect(
      ensureOfficialBundle({ version: '2.3.6', cacheDir, downloadImpl, fetchImpl }),
    ).rejects.toThrow(/registry\.npmjs\.org[\s\S]*sha512 integrity[\s\S]*registry\.npmmirror\.com/);
    expect(downloadImpl).toHaveBeenCalledTimes(2);
    expect(await isBundleComplete(cacheDir)).toBe(false);
  });

  it('warns and continues unverified when registry metadata is unreachable', async () => {
    const tarball = await makeFixtureTarball('2.3.7');
    const cacheDir = join(root, 'official-web', '2.3.7');
    const fetchImpl = vi.fn(async () => { throw new Error('fetch failed'); });
    const downloadImpl = vi.fn(async (_url, dest) => copyFileSync(tarball, dest));
    const warn = vi.fn();
    const result = await ensureOfficialBundle({
      version: '2.3.7', cacheDir, downloadImpl, fetchImpl, warn,
    });
    expect(result).toEqual({ dir: cacheDir, cached: false });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('unverified'));
    expect(await isBundleComplete(cacheDir)).toBe(true);
  });
});

describe('ensureOfficialBundle staging sweep', () => {
  it('removes stale .tmp-* staging dirs but keeps fresh ones and the cache', async () => {
    const cacheRoot = join(root, 'sweep');
    const cacheDir = join(cacheRoot, '3.0.0');
    mkdirSync(join(cacheDir, 'assets'), { recursive: true });
    writeFileSync(join(cacheDir, 'index.html'), `<title>${OFFICIAL_PAGE_TITLE}</title>`);
    writeFileSync(join(cacheDir, 'boot.js'), 'x');
    writeFileSync(join(cacheDir, 'LICENSE'), 'MIT');
    writeFileSync(join(cacheDir, 'assets', 'index.js'), 'x');
    const stale = join(cacheRoot, '.tmp-killed-1');
    const fresh = join(cacheRoot, '.tmp-active-2');
    const unrelated = join(cacheRoot, 'keep-me');
    mkdirSync(stale);
    mkdirSync(fresh);
    mkdirSync(unrelated);
    writeFileSync(join(stale, 'bundle.tgz'), 'leftover');
    const old = new Date(Date.now() - 2 * 3_600_000);
    utimesSync(stale, old, old);

    const result = await ensureOfficialBundle({ version: '3.0.0', cacheDir, downloadImpl: vi.fn() });
    expect(result).toEqual({ dir: cacheDir, cached: true });
    expect(existsSync(stale)).toBe(false);
    expect(existsSync(fresh)).toBe(true);
    expect(existsSync(unrelated)).toBe(true);
    expect(await isBundleComplete(cacheDir)).toBe(true);
  });
});
