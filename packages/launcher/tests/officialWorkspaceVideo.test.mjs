import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { patchOfficialWorkspaceVideo } from '../src/officialWorkspaceVideo.mjs';

const outside = 'else{try{const file=await api.readHostFileContent(target.path);if(seq!==latest)return;' +
  'normalized.value=null,state.value={path:target.path,content:file.content,encoding:file.encoding}}' +
  'catch(err){state.value=err.message||t("filePreview.errors.notFound")||t("filePreview.errors.loadFailed")}return}';
const read = 'try{const file=await api.readFileContent(resolve(result.path));if(seq!==latest)return;' +
  'file?(state.value={...file,path:file.path||result.path},loaded.value+=1):t("filePreview.errors.loadFailed")}' +
  'catch(err){state.value=err.message}';
const render = 'function render(kind,e){return kind.value==="image"?"image":kind.value==="text"?' +
  '(block(),el("div",style,[child(code,{value:1},null,8,["line-numbers","wrap"])])):' +
  '(block(),el("div",style,[child("span",t("filePreview.binaryNoPreview",{mime:e.file.mime}))]))}';
const fixture = `const component={__name:"FilePreview"};async function preview(target,inside){` +
  `if(inside){}${outside}const result=target;${read}}${render}`;
const script = readFileSync(new URL('../src/mobile/workspaceVideoPreview.js', import.meta.url), 'utf8');
const ticket = '/__open-kimi-mobile/workspace-video/play/12345678-abcd-4321-abc0-123456789abc';

function setup(version = '2.8.0') {
  const patched = patchOfficialWorkspaceVideo(fixture, version);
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
  it.each(['2.8.0', '2.8.1'])('renders a native player without a full file read on %s', async (version) => {
    const { run, path, state, api, fetch } = setup(version);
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
  it.each([['2.8.2', fixture], ['2.8.1', fixture + fixture], ['2.8.0', fixture.replace('binaryNoPreview', 'changed')],
    ['2.8.0', fixture.replace('errors.notFound', 'changed')]])('does not partially patch an unknown structure %#', (v, input) => {
    expect(patchOfficialWorkspaceVideo(input, v)).toEqual({ patched: false, text: input });
  });
});
