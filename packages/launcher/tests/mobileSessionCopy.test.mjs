/** @vitest-environment jsdom */
import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';

const script = readFileSync('packages/launcher/src/mobile/mobileSessionMenu.js', 'utf8');
const target = 'session_fixture-B';
const copy = '[data-okw-session-action="copy"]';
const row = (id) => `<div class="srow" data-okw-session-id="${id}">Same title<button class="kb"></button>` +
  '<div class="kmenu"></div></div>';
const frames = [];
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));
function setup(writeText) {
  const frame = document.createElement('iframe'); frames.push(frame); document.body.append(frame);
  const w = frame.contentWindow; const doc = w.document;
  doc.body.innerHTML = '<div class="sheet-root"><div class="sheet-body"><div class="actions"><button class="newrow"></button>' +
    `</div><div class="mlist">${row('session_fixture-A')}${row(target)}${row('bad/id')}</div></div></div>`;
  w.matchMedia = () => ({ matches: true, addEventListener() {} });
  w.__okwSessionActions = { validId: (id) => typeof id === 'string' && /^[\w-]+$/.test(id),
    pins: () => [], canPin: () => false, observe() {}, failure: (e) => e.code };
  w.__okwLocale = { text: (zh) => zh, observe() {} }; w.prompt = vi.fn(); w.alert = vi.fn();
  if (writeText) Object.defineProperty(w.navigator, 'clipboard', { value: { writeText } });
  const open = vi.fn(); const rows = [...doc.querySelectorAll('.srow')];
  rows.forEach((node) => node.addEventListener('click', open));
  w.eval(script); return { w, rows, open, button: rows[1].querySelector(copy) };
}
afterEach(() => frames.splice(0).forEach((frame) => frame.remove()));

it('copies only the selected row ID without invoking row navigation', async () => {
  const write = vi.fn().mockResolvedValue(undefined); const { w, open, rows, button } = setup(write);
  expect(rows[2].querySelector(copy)).toBeNull(); expect(button.textContent).toBe('复制会话 ID');
  button.click(); await tick(); expect(write).toHaveBeenCalledExactlyOnceWith(target);
  expect(open).not.toHaveBeenCalled(); expect(button.textContent).toBe('已复制'); expect(w.prompt).not.toHaveBeenCalled();
});
it.each([undefined, vi.fn().mockRejectedValue(new Error('denied'))])('offers manual copy when writing fails', async (write) => {
  const { w, open, button } = setup(write); button.click(); await tick();
  expect(w.prompt).toHaveBeenCalledExactlyOnceWith('未能写入剪贴板，请手动复制会话 ID：', target);
  expect(open).not.toHaveBeenCalled(); expect(button.textContent).not.toBe('已复制');
});
it('does not copy a detached row or fall back to the current page', async () => {
  const write = vi.fn(); const { w, rows, button } = setup(write); rows[1].remove(); button.click(); await tick();
  expect(write).not.toHaveBeenCalled(); expect(w.alert).toHaveBeenCalledWith('identity');
});
