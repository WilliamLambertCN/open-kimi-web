// Integration tests for official-bundle mode: a fake upstream answers
// /api/v1/meta, the system tar extracts a real (fixture) npm tarball, and the
// running launcher serves the staged bundle, fails closed when it is
// unavailable. No real network access anywhere.
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { startFrontend as launchFrontend } from '../../packages/launcher/src/frontend.mjs';
import { availableHttpPort, listenHttp } from '../testkit/httpPort.mjs';

const startFrontend = async (options) => launchFrontend({ ...options, port: await availableHttpPort() });

const tar = promisify(execFile);

// The 2.1.1 runtime title composer, byte-for-byte.
const TITLE_SNIPPET = 'function KXe(e,t){return e!==""?e:t?`${VXe(t)} | Kimi Code`:"Kimi Code"}';
const BOOT_JS = "// upstream boot fixture\nlocalStorage.getItem('kimi-web.color-scheme');\n";
const INDEX_HTML = [
  '<!doctype html><html><head>',
  '<link rel="icon" href="/favicon.ico" sizes="64x64" />',
  '<script src="/boot.js"></script>',
  '<script type="module" src="/assets/index-9.9.9.js"></script>',
  '<title>Kimi Code Web</title>',
  '</head><body><div id="app"></div></body></html>',
].join('\n');

let root;
let upstream;
let upstreamUrl;
let tokenFile;
let fixtureTarball;
let fixtureIntegrity;
let lastMetaAuth = null;

function startFakeUpstream() {
  return new Promise((resolveListen, rejectListen) => {
    const server = createServer((req, res) => {
      const path = req.url.split('?')[0];
      if (path === '/api/v1/meta') {
        lastMetaAuth = req.headers.authorization ?? null;
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({
          code: 0,
          data: { server_version: '9.9.9', capabilities: {} },
        }));
        return;
      }
      // Registry packument stand-in so tarball integrity verification stays
      // inside the fake network: the published sha512 matches the fixture.
      if (path === '/@moonshot-ai/kimi-code' || path === '/%40moonshot-ai%2Fkimi-code') {
        const version = new URL(req.url, 'http://fake').searchParams.get('version');
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ versions: { [version]: { dist: { integrity: fixtureIntegrity } } } }));
        return;
      }
      res.writeHead(404).end();
    });
    listenHttp(server).then(() => resolveListen(server), rejectListen);
  });
}

// fetchImpl stand-in: registry metadata URLs are answered by the fake
// upstream with a ?version= hint; every other URL behaves like fetch.
function fakeRegistryFetch(version) {
  return (url, init) => {
    const target = new URL(upstreamUrl);
    target.pathname = '/@moonshot-ai/kimi-code';
    target.searchParams.set('version', version);
    return fetch(target, init);
  };
}

async function makeFixtureTarball(version) {
  const staging = join(root, `package-src-${version}`);
  const distWeb = join(staging, 'package', 'web-dist');
  mkdirSync(join(distWeb, 'assets'), { recursive: true });
  writeFileSync(join(distWeb, 'index.html'), INDEX_HTML);
  writeFileSync(join(distWeb, 'boot.js'), BOOT_JS);
  writeFileSync(join(distWeb, 'assets', `index-${version}.js`), TITLE_SNIPPET);
  writeFileSync(join(staging, 'package', 'LICENSE'), 'MIT, Copyright (c) Moonshot AI\n');
  await tar('tar', ['-czf', 'fixture.tgz', 'package'], { cwd: staging });
  copyFileSync(join(staging, 'fixture.tgz'), join(root, `fixture-${version}.tgz`));
  rmSync(staging, { recursive: true, force: true });
}

beforeAll(async () => {
  root = mkdtempSync(join(tmpdir(), 'launcher-official-it-'));
  tokenFile = join(root, 'server.token');
  writeFileSync(tokenFile, 'it-official-token\n');
  upstream = await startFakeUpstream();
  upstreamUrl = `http://127.0.0.1:${upstream.address().port}`;
  await makeFixtureTarball('9.9.9');
  fixtureTarball = join(root, 'fixture-9.9.9.tgz');
  fixtureIntegrity = `sha512-${createHash('sha512').update(readFileSync(fixtureTarball)).digest('base64')}`;
});

afterAll(async () => {
  await new Promise((r) => upstream.close(r));
  rmSync(root, { recursive: true, force: true });
});

function frontendOpts(extra = {}) {
  return {
    target: upstreamUrl,
    host: '127.0.0.1',
    port: 0,
    tokenFile,
    noTokenLink: false,
    officialCacheRoot: join(root, 'official-web'),
    log: () => {},
    warn: () => {},
    ...extra,
  };
}

describe('concurrent official frontends', () => {
  it('shares one cold download and serves both launchers from the completed cache', async () => {
    const officialDownload = vi.fn(async (_url, dest) => {
      await delay(100);
      copyFileSync(fixtureTarball, dest);
    });
    const opts = frontendOpts({
      officialDownload,
      officialMetadataFetch: fakeRegistryFetch('2.0.0'),
      webVersion: '2.0.0',
    });
    const frontends = await Promise.all([startFrontend(opts), startFrontend(opts)]);
    try {
      expect(officialDownload).toHaveBeenCalledTimes(1);
      for (const frontend of frontends) {
        expect(frontend.publicDir).toBe(join(root, 'official-web', '2.0.0'));
        const response = await fetch(`${frontend.launcher.url}/boot.js`);
        expect(response.status).toBe(200);
        expect(await response.text()).toBe(BOOT_JS);
      }
    } finally {
      await Promise.all(frontends.map(({ launcher }) => launcher.close()));
    }
  });
});

const verifyUsageBundle = (name, body, sourceAssets) => {
  if (name.startsWith('usage') && name.endsWith('.js') && name !== 'usageBundle.js') {
    sourceAssets.set(name, body);
  }
  if (name === 'usageBundle.js') {
    const parts = ['usageApi.js', 'usageView.js', 'usageTrend.js', 'usageControllers.js', 'usage.js'];
    expect(body).toBe(parts.map((part) => sourceAssets.get(part)).join('\n'));
  }
};

function verifyThemeSelectors(body) {
  for (const theme of ['aurora', 'twilight', 'ember', 'mineral', 'nocturne']) {
    expect(body).toContain(`html[data-okw-theme='${theme}']`);
  }
}

const NAVIGATION_ASSETS = ['navigationApi.js', 'navigationWorkspaceApi.js', 'navigationFolderApi.js', 'navigationFolder.js',
  'navigationSearchView.js', 'navigationSearch.js', 'navigationWorkspace.js', 'navigation.js',
  'cronApi.js', 'cronView.js', 'cron.js', 'navigation.css', 'navigationFolder.css', 'cron.css'];

function verifyNavigationAssetOrder(indexText) {
  const scripts = NAVIGATION_ASSETS.filter((name) => name.endsWith('.js'));
  for (const [index, name] of scripts.entries()) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
    expect(indexText.indexOf(name)).toBeLessThan(indexText.indexOf('<script type="module"'));
    if (index) expect(indexText.indexOf(name)).toBeGreaterThan(indexText.indexOf(scripts[index - 1]));
  }
  expect(indexText.indexOf('navigation.js')).toBeLessThan(indexText.indexOf('usageBundle.js'));
  expect(indexText.indexOf('pwaInstall.js')).toBeGreaterThan(indexText.indexOf('usageBundle.js'));
  expect(indexText.indexOf('pwaInstallView.js')).toBeLessThan(indexText.indexOf('pwaInstall.js'));
  expect(indexText.indexOf('pwaInstall.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
  expect(indexText).toContain('/__open-kimi-mobile/pwaInstall.css');
  expect(indexText).toContain('rel="manifest" href="/__open-kimi-mobile/manifest.webmanifest"');
  expect(indexText).toContain('/__open-kimi-mobile/navigation.css');
  expect(indexText).not.toContain('/__open-kimi-mobile/schedules');
}

function verifySideChatMetricsOrder(indexText) {
  const scripts = ['sideChatModelIdentity.js', 'sideChatModelApi.js', 'sideChatModelView.js', 'sideChatModel.js',
    'requestMetricsModel.js', 'requestMetricsTransport.js', 'requestMetricsConversation.js', 'requestMetrics.js',
    'serviceRestartView.js', 'serviceRestart.js'];
  for (const [index, name] of scripts.entries()) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
    expect(indexText.indexOf(name)).toBeLessThan(indexText.indexOf('<script type="module"'));
    if (index) expect(indexText.indexOf(name)).toBeGreaterThan(indexText.indexOf(scripts[index - 1]));
  }
  for (const name of ['sideChatModel.css', 'requestMetrics.css', 'serviceRestart.css']) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
  }
}

function verifyChatEnhancementOrder(indexText) {
  verifyNavigationAssetOrder(indexText);
  for (const name of ['locale.js', 'usageLocale.js', 'providerLocale.js']) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
    expect(indexText.indexOf(name)).toBeLessThan(indexText.indexOf('themes.js'));
    expect(indexText.indexOf(name)).toBeLessThan(indexText.indexOf('usageBundle.js'));
  }
  for (const name of ['sessionSize', 'messageTimestamps']) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}.css`);
    expect(indexText.indexOf(`${name}.js`)).toBeGreaterThan(indexText.indexOf('usageBundle.js'));
    expect(indexText.indexOf(`${name}.js`)).toBeLessThan(indexText.indexOf('<script type="module"'));
  }
  expect(indexText.indexOf('sessionSize.js')).toBeGreaterThan(indexText.indexOf('presentation.js'));
  expect(indexText).toContain('/__open-kimi-mobile/chatWidth.css');
  expect(indexText.indexOf('chatWidth.css')).toBeGreaterThan(indexText.indexOf('themes.css'));
  expect(indexText).toContain('/__open-kimi-mobile/mobileWorkspaceSort.css');
  expect(indexText.indexOf('mobileWorkspaceSort.js')).toBeGreaterThan(indexText.indexOf('workspaceSortDefault.js'));
  expect(indexText.indexOf('mobileWorkspaceSort.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
  const subagentScripts = ['effortOrder.js', 'mobileSubagentModelApi.js', 'mobileSubagentModelView.js',
    'subagentDescriptionPresets.js', 'mobileSubagentModel.js', 'subagentPoolApi.js', 'subagentPoolView.js', 'subagentPool.js'];
  for (const name of subagentScripts) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
    expect(indexText.indexOf(name)).toBeLessThan(indexText.indexOf('<script type="module"'));
  }
  for (let index = 1; index < subagentScripts.length; index += 1) {
    expect(indexText.indexOf(subagentScripts[index - 1])).toBeLessThan(indexText.indexOf(subagentScripts[index]));
  }
  expect(indexText).toContain('/__open-kimi-mobile/mobileSubagentModel.css');
  for (const name of ['desktopSessionMenu', 'mobileSessionMenu']) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}.css`);
    expect(indexText.indexOf(`${name}.js`)).toBeGreaterThan(indexText.indexOf('sessionActionsApi.js'));
    expect(indexText.indexOf(`${name}.js`)).toBeLessThan(indexText.indexOf('<script type="module"'));
  }
  expect(indexText.indexOf('sessionActionsApi.js')).toBeGreaterThan(indexText.indexOf('locale.js'));
  expect(indexText).toContain('/__open-kimi-mobile/desktopSessionView.css');
  expect(indexText.indexOf('desktopSessionView.js')).toBeGreaterThan(indexText.indexOf('locale.js'));
  expect(indexText.indexOf('desktopSessionView.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
  const tocScripts = ['mobileConversationTocMetadata.js', 'mobileConversationTocNavigate.js',
    'mobileConversationTocView.js', 'mobileConversationToc.js'];
  for (const [index, name] of tocScripts.entries()) {
    expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
    expect(indexText.indexOf(name)).toBeLessThan(indexText.indexOf('<script type="module"'));
    if (index) expect(indexText.indexOf(name)).toBeGreaterThan(indexText.indexOf(tocScripts[index - 1]));
  }
  verifySideChatMetricsOrder(indexText);
  expect(indexText).toContain('/__open-kimi-mobile/mobileConversationToc.css');
  expect(indexText).toContain('/__open-kimi-mobile/branding.css');
  expect(indexText.indexOf('open-kimi-web-version')).toBeLessThan(indexText.indexOf('branding.js'));
  expect(indexText.indexOf('branding.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
  const version = JSON.parse(readFileSync('packages/launcher/package.json', 'utf8')).version;
  expect(indexText).toContain(`<meta name="open-kimi-web-version" content="${version}">`);
  expect(indexText.match(/rel="icon"/g)).toHaveLength(1);
  expect(indexText).toContain('sizes="192x192" href="/__open-kimi-mobile/icons/app-192.png"');
  expect(indexText).not.toContain('/favicon.ico');
}

async function verifyRepresentation(url, response, length, compressible) {
  if (compressible && length >= 1024) {
    expect(response.headers.get('content-encoding')).toBe('gzip');
    expect(response.headers.get('content-length')).toBeNull();
    expect(response.headers.get('vary')).toContain('Accept-Encoding');
  } else {
    expect(response.headers.get('content-encoding')).toBeNull();
    expect(Number(response.headers.get('content-length'))).toBe(length);
  }
  const head = await fetch(url, { method: 'HEAD' });
  expect(head.headers.get('content-encoding')).toBeNull();
  expect(Number(head.headers.get('content-length'))).toBe(length);
  expect(await head.text()).toBe('');
}

async function verifyIndexRepresentation(url, response, text) {
  await verifyRepresentation(url, response, Buffer.byteLength(text), true);
  const identity = await fetch(url, { headers: { 'accept-encoding': 'identity' } });
  expect(identity.headers.get('content-encoding')).toBeNull();
  expect(Number(identity.headers.get('content-length'))).toBe(Buffer.byteLength(text));
  expect(await identity.text()).toBe(text);
}

const PRESENTATION_ASSETS = [
  'serviceRestartView.js', 'serviceRestart.js', 'serviceRestart.css',
  'sideChatModelIdentity.js', 'sideChatModelApi.js', 'sideChatModelView.js', 'sideChatModel.js', 'sideChatModel.css',
  'requestMetricsModel.js', 'requestMetricsTransport.js', 'requestMetricsConversation.js',
  'requestMetrics.js', 'requestMetrics.css',
  'branding.js', 'branding.css',
  ...NAVIGATION_ASSETS,
  'pwaInstallView.js', 'pwaInstall.js', 'pwaInstall.css', 'manifest.webmanifest',
  'icons/app-192.png', 'icons/app-512.png', 'icons/app-maskable-512.png', 'icons/apple-touch-180.png',
  'locale.js', 'usageLocale.js', 'providerLocale.js', 'touchTooltip.js', 'effortOrder.js', 'presentation.css',
  'foldingDefaults.js', 'workspaceSortDefault.js', 'mobileWorkspaceSort.js', 'mobileWorkspaceSort.css',
  'sessionActionsApi.js', 'desktopSessionMenu.js', 'desktopSessionMenu.css', 'mobileSessionMenu.js', 'mobileSessionMenu.css',
  'desktopSessionView.js', 'desktopSessionView.css',
  'mobileSubagentModelApi.js', 'mobileSubagentModelView.js', 'mobileSubagentModel.js', 'mobileSubagentModel.css',
  'subagentPoolApi.js', 'subagentDescriptionPresets.js', 'subagentPoolView.js', 'subagentPool.js', 'subagentPool.css',
  'modelControls.js', 'modelControls.css', 'forkTitleGuard.js', 'imagePreviewGuard.js',
  'workspaceVideoPreview.js', 'workspaceVideoPreview.css', 'tabFeedback.js', 'tabFeedback.css', 'sideChatScroll.js',
  'notificationPermission.js', 'completionModal.css', 'completionModal.js', 'questionCardLayout.js', 'presentation.js',
  'sessionSize.js', 'sessionSize.css', 'messageTimestamps.js', 'messageTimestamps.css', 'chatWidth.css',
  'mobileConversationTocMetadata.js', 'conversationMetadata.js',
  'mobileConversationTocNavigate.js', 'mobileConversationTocView.js',
  'mobileConversationToc.js', 'mobileConversationToc.css',
  'archivedSessionDelete.css', 'archivedSessionDelete.js', 'providerSorting.js', 'providerModelState.js',
  'providerSave.js', 'providerEnhancements.js', 'mobileProviderSettings.css',
  'workspacePins.css', 'workspacePins.js', 'usage.css', 'usageApi.js', 'usageView.js', 'usageTrend.js', 'usageControllers.js',
  'usage.js', 'usageBundle.js', 'themes.css', 'themes.js', 'backgrounds/aurora.png', 'backgrounds/twilight.png',
  'backgrounds/ember.png', 'backgrounds/mineral.png', 'backgrounds/nocturne.png',
];

function verifyBranding(name, body) {
  if (name === 'branding.js') {
    expect(body).toContain("const name = 'OPEN-KIMI-WEB'");
    expect(body).toContain('open-kimi-web-version');
    expect(body).toContain('.ch-ses');
  }
  if (name === 'presentation.js') expect(body).not.toContain('prompts:steer');
}

async function expectPresentationAssets(baseUrl) {
  const sourceAssets = new Map();
  for (const name of PRESENTATION_ASSETS) {
    const url = `${baseUrl}/__open-kimi-mobile/${name}`;
    const response = await fetch(url);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-cache');
    const body = name.endsWith('.png') ? await response.arrayBuffer() : await response.text();
    verifyUsageBundle(name, body, sourceAssets);
    if (name.endsWith('.png')) {
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(Number(response.headers.get('content-length'))).toBeGreaterThan(0);
      expect(body.byteLength).toBe(Number(response.headers.get('content-length')));
    }
    verifyBranding(name, body);
    if (name === 'foldingDefaults.js') {
      expect(body).toContain("const activityRunFoldingKey = 'kimi-web.activity-run-folding'");
      expect(body).toContain("localStorage.setItem(activityRunFoldingKey, '1')");
    }
    if (name === 'notificationPermission.js') {
      expect(body).toContain('nativeRequestPermission.call(NotificationApi)');
      expect(body).toContain('currentInput.eventPhase !== 0');
    }
    if (name === 'completionModal.js') {
      expect(body).toContain("location.pathname.match(/^\\/sessions\\/([^/?#]+)/)");
      expect(body).toContain("const pendingSelector = '.dock-approval, .dock-question'");
      expect(body).toContain("frame?.type === 'client_hello'");
    }
    if (name === 'themes.css') verifyThemeSelectors(body);
    const length = name.endsWith('.png') ? body.byteLength : Buffer.byteLength(body);
    await verifyRepresentation(url, response, length, !name.endsWith('.png'));
  }
  await Promise.all(['missing.js', 'schedules.js', 'schedulesApi.js', 'schedules.css'].map(async (name) => {
    const missing = await fetch(`${baseUrl}/__open-kimi-mobile/${name}`);
    expect(missing.status).toBe(404);
  }));
}

describe('official mode end-to-end', () => {
  it('downloads (via injection), patches titles, and serves the official bundle', async () => {
    const log = vi.fn();
    const warn = vi.fn();
    const officialDownload = async (_url, dest) => copyFileSync(fixtureTarball, dest);
    const { launcher, publicDir } = await startFrontend(
      frontendOpts({ log, warn, officialDownload, officialMetadataFetch: fakeRegistryFetch('9.9.9') }),
    );
    try {
      expect(publicDir).toBe(join(root, 'official-web', '9.9.9'));
      expect(lastMetaAuth).toBe('Bearer it-official-token');
      expect(log).toHaveBeenCalledWith('web UI: official 9.9.9 (downloaded)');

      const index = await fetch(`${launcher.url}/`);
      const indexText = await index.text();
      expect(index.status).toBe(200);
      expect(indexText).toContain('<title>open Kimi-Code web</title>');
      expect(indexText).not.toContain('Kimi Code Web');
      for (const name of [
        'presentation.css', 'foldingDefaults.js', 'workspaceSortDefault.js', 'forkTitleGuard.js',
        'notificationPermission.js',
        'completionModal.css', 'completionModal.js',
        'questionCardLayout.js',
      ]) expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
      expect(indexText).toContain('/__open-kimi-mobile/presentation.js');
      expect(indexText).toContain('/__open-kimi-mobile/archivedSessionDelete.css');
      expect(indexText).toContain('/__open-kimi-mobile/archivedSessionDelete.js');
      for (const name of ['providerSorting.js', 'providerEnhancements.js', 'mobileProviderSettings.css'])
        expect(indexText).toContain(`/__open-kimi-mobile/${name}`);
      expect(indexText).toContain('/__open-kimi-mobile/themes.css');
      expect(indexText).toContain('/__open-kimi-mobile/themes.js');
      expect(indexText).toContain('/__open-kimi-mobile/workspacePins.css');
      expect(indexText).toContain('/__open-kimi-mobile/workspacePins.js');
      expect(indexText).toContain('/__open-kimi-mobile/usage.css');
      expect(indexText).toContain('/__open-kimi-mobile/usageBundle.js');
      for (const source of ['usageApi.js', 'usageView.js', 'usageTrend.js', 'usageControllers.js', 'usage.js']) {
        expect(indexText).not.toContain(`<script src="/__open-kimi-mobile/${source}"></script>`);
      }
      expect(indexText.indexOf('usageBundle.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('presentation.css')).toBeLessThan(indexText.indexOf('themes.css'));
      expect(indexText.indexOf('foldingDefaults.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('workspaceSortDefault.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('forkTitleGuard.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('imagePreviewGuard.js')).toBeGreaterThan(-1);
      expect(indexText.indexOf('imagePreviewGuard.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.split('<script type="module"')[0]).toContain('/__open-kimi-mobile/workspaceVideoPreview.js');
      expect(indexText).toContain('/__open-kimi-mobile/workspaceVideoPreview.css');
      expect(indexText.indexOf('tabFeedback.js')).toBeGreaterThan(-1);
      expect(indexText.indexOf('tabFeedback.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText).toContain('/__open-kimi-mobile/tabFeedback.css');
      expect(indexText).toContain('/__open-kimi-mobile/sideChatScroll.js');
      expect(indexText.indexOf('notificationPermission.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('completionModal.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('questionCardLayout.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('themes.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText).toContain('/__open-kimi-mobile/providerModelState.js');
      expect(indexText.indexOf('providerSorting.js')).toBeLessThan(indexText.indexOf('providerModelState.js'));
      expect(indexText.indexOf('providerModelState.js')).toBeLessThan(indexText.indexOf('providerSave.js'));
      expect(indexText.indexOf('providerSave.js')).toBeLessThan(indexText.indexOf('providerEnhancements.js'));
      expect(indexText.indexOf('providerSorting.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('providerEnhancements.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      expect(indexText.indexOf('presentation.js')).toBeLessThan(indexText.indexOf('<script type="module"'));
      verifyChatEnhancementOrder(indexText);
      await verifyIndexRepresentation(`${launcher.url}/`, index, indexText);

      const boot = await fetch(`${launcher.url}/boot.js`);
      expect(boot.status).toBe(200);
      expect(await boot.text()).toBe(BOOT_JS);

      const asset = await fetch(`${launcher.url}/assets/index-9.9.9.js`);
      expect(asset.headers.get('cache-control')).toBe('public, max-age=31536000, immutable');
      const assetText = await asset.text();
      expect(assetText).toContain(' | open Kimi-Code');
      expect(assetText).not.toContain('Kimi Code');

      const spa = await fetch(`${launcher.url}/session/abc`);
      expect(spa.status).toBe(200);
      expect(await spa.text()).toContain('<title>open Kimi-Code web</title>');
    } finally {
      await launcher.close();
    }
  });
});

describe('official mode caching and failure behavior', () => {
  it('uses the cache on a second start without downloading again', async () => {
    const log = vi.fn();
    const officialDownload = vi.fn(async () => {
      throw new Error('must not be called on a cache hit');
    });
    const { launcher } = await startFrontend(frontendOpts({ log, officialDownload }));
    try {
      expect(officialDownload).not.toHaveBeenCalled();
      expect(log.mock.calls.some(([line]) => line.includes('(cached)'))).toBe(true);
      const index = await fetch(`${launcher.url}/session/abc`);
      expect(await index.text()).toContain('/__open-kimi-mobile/presentation.css');
      await expectPresentationAssets(launcher.url);
    } finally {
      await launcher.close();
    }
  });

  it('fails with recovery instructions when the official download fails', async () => {
    const warn = vi.fn();
    const officialDownload = async () => {
      throw new Error('curl: (6) could not resolve host');
    };
    // A version no earlier test has cached, so the download really runs.
    await expect(startFrontend(
      frontendOpts({
        warn,
        officialDownload,
        officialMetadataFetch: fakeRegistryFetch('1.0.0'),
        webVersion: '1.0.0',
      }),
    )).rejects.toThrow(
      /official web UI 1\.0\.0 is unavailable:[\s\S]*could not resolve host[\s\S]*curl and tar/,
    );
  });
});

describe('custom web directory', () => {
  it('does not inject presentation assets', async () => {
    const webDir = join(root, 'custom-web');
    mkdirSync(webDir, { recursive: true });
    writeFileSync(join(webDir, 'index.html'), '<html><head></head><body>custom web</body></html>');
    const { launcher } = await startFrontend(frontendOpts({ webDir }));
    try {
      const index = await fetch(`${launcher.url}/`);
      const indexText = await index.text();

      expect(indexText).toContain('custom web');
      expect(indexText).not.toContain('/__open-kimi-mobile/');
      const presentationAsset = await fetch(
        `${launcher.url}/__open-kimi-mobile/notificationPermission.js`,
      );
      expect(await presentationAsset.text()).toContain('custom web');
      const completionAsset = await fetch(
        `${launcher.url}/__open-kimi-mobile/completionModal.js`,
      );
      expect(await completionAsset.text()).toContain('custom web');
    } finally {
      await launcher.close();
    }
  });
});
