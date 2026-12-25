import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { patchOfficialWorkspaceVideo } from '../src/officialWorkspaceVideo.mjs';

import { workspaceVideoFixture as fixture } from './testkit/officialWorkspaceVideo.mjs';
const script = readFileSync(new URL('../src/mobile/workspaceVideoPreview.js', import.meta.url), 'utf8');
const ticket = '/__open-kimi-mobile/workspace-video/play/12345678-abcd-4321-abc0-123456789abc';

function setup() {
  const patched = patchOfficialWorkspaceVideo(fixture);
  expect(patched.patched).toBe(true);
  const state = { value: null };
  const path = 'folder/clip.MP4';
  const location = new URL('http://browser.test/');
  const api = { getFileDownloadUrl: vi.fn(() => `/api/v1/sessions/session/fs/${path}:download?allow_external_symlinks=true`),
    readFileContent: vi.fn(async () => ({ mime: 'text/plain' })), readHostFileContent: vi.fn() };
  const window = { __okwNavigationAuthorization: () => 'Bearer fixture' };
  const fetch = vi.fn(async () => Response.json({ url: ticket, size: '4294967399' }));
  const context = { state, api, window, seq: 1, latest: 1, fetch, URL, location, t: (key) => key, loaded: { value: 0 },
    resolve: (value) => value, block: () => {}, el: (tag, attrs) => ({ tag, attrs }) };
  const run = runInNewContext(`${script}\n${patched.text};({preview,render})`, context);
  return { run, state, path, api, fetch, window, context };
}

describe('official workspace MP4 preview', () => {
  it('renders a native player without a full file read', async () => {
    const { run, path, state, api, fetch } = setup();
    await run.preview({ path }, true);
    expect(fetch).toHaveBeenCalledWith(`/__open-kimi-mobile/workspace-video/api/v1/sessions/session/fs/${path}:download`,
      expect.objectContaining({ method: 'POST', headers: { authorization: 'Bearer fixture' }, credentials: 'same-origin' }));
    expect(api.readFileContent).not.toHaveBeenCalled();
    expect(state.value).toMatchObject({ path, mime: 'video/mp4', size: 4294967399, content: '', okwWorkspaceVideo: ticket });
    expect(run.render({ value: 'binary' }, { file: state.value })).toMatchObject({ tag: 'video',
      attrs: { src: ticket, controls: true, playsinline: true, preload: 'metadata', 'aria-label': path } });
  });
  it('keeps ordinary previews unchanged and never reads a host file for an out-of-workspace video', async () => {
    const { run, api, fetch, state } = setup();
    await run.preview({ path: 'ordinary.txt' }, true);
    expect(api.readFileContent).toHaveBeenCalledExactlyOnceWith('ordinary.txt');
    expect(state.value.mime).toBe('text/plain');
    await run.preview({ path: '/outside/clip.mp4' }, false);
    expect(api.readHostFileContent).not.toHaveBeenCalled();
    expect(state.value).toBe('filePreview.errors.outsideWorkspace');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('discards stale results and does not forward credentials to a different origin', async () => {
    const { run, api, path, fetch, context, state } = setup();
    api.getFileDownloadUrl.mockReturnValue('https://other.invalid/api/v1/sessions/session/fs/a.mp4:download');
    await run.preview({ path }, true);
    expect(fetch).not.toHaveBeenCalled();
    expect(state.value).toContain('Could not read');
    context.latest++;
    api.getFileDownloadUrl.mockReturnValue('/api/v1/sessions/session/fs/file.mp4:download');
    await run.preview({ path }, true);
    expect(state.value).toContain('Could not read');
  });
  it.each([fixture + fixture, fixture.replace('binaryNoPreview', 'changed'),
    fixture.replace('errors.notFound', 'changed'), fixture.replace('__name:"FilePreview"', '__name:"Other"')])(
    'does not partially patch an unknown structure %#', (input) => {
      expect(patchOfficialWorkspaceVideo(input)).toEqual({ patched: false, text: input });
    });
});
