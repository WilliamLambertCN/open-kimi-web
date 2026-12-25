import { mkdir, mkdtemp, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { metricsHtml, metricsPresentationState, metricsStartupMessage, prepareMetricsAssets } from '../src/metricsAssets.mjs';
import { addMobilePresentation } from '../src/officialPresentation.mjs';
import { composerThinkingFixture, modelThinkingFixture } from './testkit/officialModelThinking.mjs';
import { sessionMediaFixture } from './testkit/officialSessionMedia.mjs';
import { nativeTimingFixture as source } from './testkit/officialRequestMetrics.mjs';
import { legacyPaging, ordinalTurns } from './testkit/officialWebCapabilities.mjs';
import { legacyStreaming, nativeStreaming } from './testkit/officialStreaming.mjs';

const html = '<head><script src="/boot.js"></script><script crossorigin type="module" src="/assets/main.js"></script></head>';
const imagePreview = 'const lightbox={__name:"MediaLightbox"};async function resolve(api,media,thumbnail,signal){' +
  'const dimensions=metadata(media)??await probe(url,signal);return dimensions?{src:url,...dimensions,' +
  'objectUrl:objectUrl}:(objectUrl&&URL.revokeObjectURL(objectUrl),null)}';
let root; let publicDir;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'okw-metrics-prepare-')); publicDir = join(root, 'public');
  await mkdir(join(publicDir, 'assets'), { recursive: true });
  await writeFile(join(publicDir, 'index.html'), html);
  await writeFile(join(publicDir, 'assets/main.js'), source);
});
afterEach(async () => { await rm(root, { recursive: true, force: true }); });

const index = (body) => writeFile(join(publicDir, 'index.html'), body);
const entry = (body) => writeFile(join(publicDir, 'assets/main.js'), body);
const prepare = () => prepareMetricsAssets(publicDir, true);

function expectRevisedGraph(result) {
  expect(result.prefix).toMatch(/^\/__open-kimi-assets\/bundle-v1-[a-f0-9]{24}$/);
  expect(metricsHtml(html, result)).toContain(`src="${result.prefix}/assets/main.js"`);
}

function expectOriginalGraph(result) {
  expect(result).not.toHaveProperty('prefix');
  expect(result).not.toHaveProperty('patched');
  expect(metricsHtml(html, result)).toBe(html);
}

describe('verified official metrics assets', () => {
  it('validates the actual module rather than the boot script and retains the complete patched representation', async () => {
    const result = await prepare();
    expect(result).toMatchObject({ state: 'active', index: html, original: source });
    expect(result.patched).toContain('__okwTimingSlots');
    expect(result.file.endsWith('main.js')).toBe(true);
    expectRevisedGraph(result);
    expect(() => metricsHtml(html + 'changed', result)).toThrow('official bundle changed');
  });
  it('does not inspect or rewrite custom directories', async () => {
    expect(await prepareMetricsAssets(join(root, 'missing'), false)).toEqual({ state: 'disabled' });
    expect(metricsHtml(html)).toBe(html);
    expectOriginalGraph({ state: 'incompatible-bundle' });
  });
  it('accepts relative paths, reversed attributes and single quotes without a fixed filename', async () => {
    await index("<head><script src='assets/main.js' type='module'></script></head>");
    expect((await prepare()).state).toBe('active');
  });
  it.each([
    '<head></head>', '<script type="module" src="/outside.js"></script>',
    '<script type="module" src="https://example.invalid/assets/main.js"></script>',
    '<script type="module" src="/assets/main.js?build=1"></script>',
    '<script type="module" src="/assets/main.js#build"></script>',
    '<script type="module">import("/assets/main.js")</script>',
    html + '<script type="module" src="/assets/main.js"></script>',
  ])('leaves a missing or ambiguous module graph untouched: %s', async (body) => {
    await index(body); expect(await prepare()).toEqual({ state: 'incompatible-bundle' });
  });
  it('rejects an incomplete semantic contract atomically instead of checking just a marker', async () => {
    await entry(source.replace('stepDebug||', 'stepDebug&&'));
    const result = await prepare();
    expect(result.state).toBe('incompatible-bundle');
    expectOriginalGraph(result);
  });
  it('retains verified capabilities without rewriting an otherwise untouched module', async () => {
    await entry(legacyPaging);
    const legacy = await prepare();
    expect(legacy.capabilities).toMatchObject({ transcriptPaging: true, ordinalTurns: false });
    expectOriginalGraph(legacy);
    await entry(legacyPaging + ordinalTurns);
    const modern = await prepare();
    expect(modern.capabilities).toMatchObject({ transcriptPaging: false, ordinalTurns: true });
    expectOriginalGraph(modern);
  });
  it('applies legacy streaming independently when metrics are incompatible', async () => {
    await entry(legacyStreaming);
    const result = await prepare();
    expect(result).toMatchObject({ state: 'incompatible-bundle', streamingState: 'active' });
    expect(result.patched).toContain('"smooth-streaming":!1');
    expectRevisedGraph(result);
    expect(() => metricsHtml(html + 'changed', result)).toThrow('official bundle changed');
  });
  it('preserves native streaming when metrics match and when no patch applies', async () => {
    await entry(source + nativeStreaming);
    const result = await prepare();
    expect(result).toMatchObject({ state: 'active', streamingState: 'disabled' });
    expect(result.patched).toContain('__okwTimingSlots');
    expect(result.patched).toContain(nativeStreaming);
    expectRevisedGraph(result);
    await entry(nativeStreaming);
    expectOriginalGraph(await prepare());
  });
  it('combines verified patches and changes immutable URLs only when the resulting entry changes', async () => {
    const original = await prepare();
    expect(original).toMatchObject({ state: 'active', streamingState: 'disabled' });
    expect((await prepare()).prefix).toBe(original.prefix);
    await entry(source + legacyStreaming);
    const combined = await prepare();
    expect(combined).toMatchObject({ state: 'active', streamingState: 'active' });
    expect(combined.prefix).not.toBe(original.prefix);
    expect(combined.patched).toContain('__okwTimingSlots');
    expect(combined.patched).toContain('"smooth-streaming":!1');
    expectRevisedGraph(combined);
  });
});

describe('independent presentation patches', () => {
  it('uses the official row keys even when the provider form is not recognized', async () => {
    const rows = ['srow', 'srow srow-flat'].map((kind) =>
      `el("div",{key:item.id,class:cls(["${kind}",{cur:item.id===selected}])})`);
    await entry(`const switcher={__name:"MobileSwitcherSheet",render:()=>[${rows}]};` +
      'const settings={__name:"MobileSettingsSheet"};');
    const result = await prepare();
    expect(result.patched.match(/"data-okw-session-id":item\.id/g)).toHaveLength(2);
    expect(result.patched).not.toContain('okw-mobile-providers-entry');
    expectRevisedGraph(result);
  });
  it('selects the legacy thinking path independently of metrics', async () => {
    for (const [extra, state] of [['', 'incompatible-bundle'], [source, 'active']]) {
      await entry(modelThinkingFixture + extra);
      const result = await prepare();
      expect(result).toMatchObject({ state, modelThinkingState: 'active', streamingState: 'disabled' });
      expect(result.patched).toContain('save(sid,alias,changed&&model!==void 0?next:void 0)');
      expectRevisedGraph(result);
    }
  });
  it('combines verified image dimensions with the legacy thinking preview and metrics', async () => {
    await entry(source + imagePreview + composerThinkingFixture);
    const result = await prepare();
    expect(result).toMatchObject({ state: 'active', imagePreviewState: 'active', modelThinkingState: 'active' });
    expect(result.patched).toContain('supports(target.value,effort.value)');
    expect(result.patched).toContain('await probe(url,signal)??metadata(media)');
    expectRevisedGraph(result);
  });
  it('applies image dimensions independently of the other patch shapes', async () => {
    await entry(imagePreview);
    const result = await prepare();
    expect(result).toMatchObject({ imagePreviewState: 'active', sessionMediaState: 'disabled', state: 'incompatible-bundle' });
    expect(result.patched).toContain('await probe(url,signal)??metadata(media)');
    expectRevisedGraph(result);
  });
  it('uses a revised graph for session media independently and together with other verified patches', async () => {
    for (const extra of ['', source + modelThinkingFixture + imagePreview]) {
      await entry(sessionMediaFixture + extra);
      const result = await prepare();
      expect(result.sessionMediaState).toBe('active');
      expect(result.patched).toContain('getSessionMediaUrl:"sessionSync"');
      expect(result.patched).toContain('getFileDownloadUrl:"sessionSync"');
      expectRevisedGraph(result);
      if (extra) {
        expect(result.patched).toContain('__okwTimingSlots');
        expect(result.patched).toContain('await probe(url,signal)??metadata(media)');
        expect(result.modelThinkingState).toBe('active');
      }
    }
  });
});

describe('bundle read safety', () => {
  it('handles missing directories, modules and non-file sources without exposing a raw error', async () => {
    expect(await prepareMetricsAssets(join(root, 'missing'), true)).toEqual({ state: 'unavailable-bundle' });
    await rm(join(publicDir, 'assets/main.js'));
    expect(await prepare()).toEqual({ state: 'unavailable-bundle' });
    await mkdir(join(publicDir, 'assets/main.js'));
    expect(await prepare()).toEqual({ state: 'unavailable-bundle' });
  });
  it('bounds source reads before loading oversized files', async () => {
    await truncate(join(publicDir, 'assets/main.js'), 16 * 1024 * 1024 + 1);
    expect(await prepare()).toEqual({ state: 'unavailable-bundle' });
  });
  const unsafeModules = ['/assets/%GG.js', '/assets/%2e%2e/%2e%2e/outside.js', '/assets/.hidden.js'];
  it.each(unsafeModules)('rejects unsafe module %s', async (path) => {
    await index(`<script type="module" src="${path}"></script>`);
    expect(await prepare()).toEqual({ state: 'unavailable-bundle' });
  });
  it.each(['outside', '.hidden'])('rejects real paths outside the public or visible tree: %s', async (name) => {
    const dir = name === 'outside' ? join(root, name) : join(publicDir, name);
    await mkdir(dir); await writeFile(join(dir, 'main.js'), source);
    await symlink(dir, join(publicDir, 'assets/linked'), process.platform === 'win32' ? 'junction' : 'dir');
    await index('<script type="module" src="/assets/linked/main.js"></script>');
    expect(await prepare()).toEqual({ state: 'unavailable-bundle' });
  });
});

describe('metrics availability reporting', () => {
  it('prints a fixed structural result without a version restriction or private file information', () => {
    expect(metricsPresentationState()).toBe('disabled');
    expect(metricsStartupMessage()).toBeNull();
    expect(metricsStartupMessage({ state: 'active' })).toContain('no version restriction');
    for (const state of ['incompatible-bundle', 'unavailable-bundle']) {
      expect(metricsStartupMessage({ state })).toBe(
        `request metrics: unavailable (${state}); official metrics rendering retained`);
    }
  });
  it('only writes verified fixed states into page metadata and does not rewrite assets on its own', () => {
    for (const state of ['active', 'incompatible-bundle', 'unavailable-bundle']) {
      const page = addMobilePresentation(html, { requestMetricsState: state });
      expect(page).toContain(`<meta name="open-kimi-web-request-metrics" content="${state}">`);
      expect(page).toContain('src="/assets/main.js"');
    }
    const page = addMobilePresentation(html, { requestMetricsState: '"><script>fictional</script>' });
    expect(page).not.toContain('open-kimi-web-request-metrics');
    expect(page).not.toContain('<script>fictional</script>');
  });
});
