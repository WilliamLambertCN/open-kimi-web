/** @vitest-environment jsdom */
import { afterEach, describe, expect, it } from 'vitest';
import { deferred } from './testkit/mobileSubagentModel.mjs';
import { cleanup, fixtureConfig, install, requestLog, response } from './testkit/subagentPool.mjs';

afterEach(cleanup);
const removePath = '/api/v1/okw/subagent-pool/remove';
const fast = 'fixture/fast';
const always = 'fixture/always';
const extra = 'fixture/under_score';
const last = { defaultModel: fast, defaultEffort: 'medium', models: { [fast]: 'Keep fast' } };
const pool = { ...last, force: false, models: { ...last.models, [always]: 'line one\nline two', [extra]: '' } };
const writes = (ui) => ui.nativeFetch.mock.calls.filter(([, options]) => options?.method === 'POST');
const confirmation = (ui) => ui.doc.querySelector('.okw-pool-confirm[open]');
const removeButton = (ui, alias = always) => ui.expand(alias).querySelector('.okw-pool-remove');
const cancelButton = (ui) => confirmation(ui).querySelector('.okw-pool-confirm-cancel');
const acceptButton = (ui) => confirmation(ui).querySelector('.okw-pool-confirm-accept');
const openPool = async (options = {}) => {
  const ui = await install({ version: '2.8.1', poolFileEdit: '1', section: pool, ...options });
  await ui.open(ui.triggers()[0]);
  return ui;
};
const mockRemoval = (ui, handler) => {
  const original = ui.nativeFetch.getMockImplementation();
  ui.nativeFetch.mockImplementation((path, options) => path === removePath ? handler() : original(path, options));
};
const replacePool = (ui, section) => ui.setConfig({ ...ui.getConfig(), secondary_model: section });
const httpError = (status, msg) => new Response(JSON.stringify({ code: status, msg, data: {} }), { status });

function nativeCancel(ui) {
  const dialog = confirmation(ui);
  const event = new ui.view.Event('cancel', { cancelable: true });
  if (dialog.dispatchEvent(event)) dialog.close();
}

describe('saved subagent candidate removal', () => {
  it.each([
    [true, '2.8.1', 'zh'], [false, '2.8.0', 'en'], [true, '2.9.1', 'zh'], [false, '2.9.1', 'en'],
  ])('shows a separate model-specific confirmation, and both cancel paths are POST-free (%s, %s)',
    async (mobile, version, locale) => {
      const ui = await openPool({ mobile, version, locale });
      const remove = removeButton(ui);
      expect(remove.hidden).toBe(false);
      expect(remove.textContent).toBe(ui.copy().remove);
      expect(remove.type).toBe('button');
      remove.focus();
      remove.click();
      const confirm = confirmation(ui);
      expect(confirm.tagName).toBe('DIALOG');
      expect(confirm.textContent).toContain(always);
      expect(confirm.textContent).toContain(ui.copy().removeScope);
      expect(acceptButton(ui).type).toBe('button');
      expect(cancelButton(ui).type).toBe('button');
      expect(cancelButton(ui).hasAttribute('autofocus')).toBe(true);
      expect(writes(ui)).toEqual([]);
      expect(ui.key('Escape', cancelButton(ui)).defaultPrevented).toBe(false);
      nativeCancel(ui);
      expect(confirmation(ui)).toBeNull();
      expect(ui.dialog().open).toBe(true);
      expect(ui.status()).toBe(ui.copy().removeCanceled);
      remove.click();
      cancelButton(ui).click();
      expect(ui.status()).toBe(ui.copy().removeCanceled);
      expect(ui.getConfig().secondary_model).toEqual(pool);
      expect(writes(ui)).toEqual([]);
    });

  it.each([
    ['2.8.0', null], ['2.8.1', '0'], ['2.8.1-rc.1', '1'], ['2.7.2', '1'], [null, '1'],
  ])('requires both exact API metadata and the managed page marker (%s, %s)', async (version, poolFileEdit) => {
    const ui = await openPool({ version, poolFileEdit, section: last });
    expect(removeButton(ui, fast).hidden).toBe(true);
    expect(ui.button('limitation').hidden).toBe(false);
    expect(ui.button('limitation').textContent).toBe(ui.copy().removeUnavailable);
    await expect(ui.view.__okwSubagentPoolApi.remove(ui.view.__okwSubagentPoolApi.draftFor(last), fast))
      .rejects.toThrow('removeUnavailable');
    expect(writes(ui)).toEqual([]);
  });

});

describe('removing a saved candidate without submitting a draft', () => {
  it('blocks removal of the default until a different candidate is saved as default', async () => {
    const ui = await openPool({ locale: 'zh' });
    removeButton(ui, fast).click();
    expect(ui.status()).toBe('请先将另一候选设为默认并保存。');
    expect(confirmation(ui)).toBeNull();
    ui.setDefault(always);
    removeButton(ui, fast).click();
    expect(ui.status()).toBe(ui.copy().removeDraft);
    expect(confirmation(ui)).toBeNull();
    expect(writes(ui)).toEqual([]);
    ui.click('save');
    await ui.settled();
    expect(writes(ui).map(([path]) => path)).toEqual(['/api/v1/config']);
    removeButton(ui, fast).click();
    expect(confirmation(ui).textContent).toContain(`Fast · ${fast}`);
  });

  it.each(['description', 'addition'])('does not submit a draft with a changed %s', async (change) => {
    const ui = await openPool({ section: last });
    if (change === 'description') {
      ui.expand(fast);
      ui.write(fast, 'Unsaved description');
    } else {
      ui.click('add');
      ui.pickerRows().find((row) => row.dataset.model === always).click();
      ui.click('back');
      expect(removeButton(ui, always).hidden).toBe(true);
    }
    removeButton(ui, fast).click();
    expect(ui.status()).toBe(ui.copy().removeDraft);
    expect(confirmation(ui)).toBeNull();
    expect(writes(ui)).toEqual([]);
    expect(ui.button('save').disabled).toBe(false);
    ui.click('cancel');
    await ui.open(ui.triggers()[0]);
    expect(ui.getConfig().secondary_model).toEqual(last);
    expect(writes(ui)).toEqual([]);
  });

  it('sends one authenticated removal, then reads the actual pool and leaves other settings alone', async () => {
    const ui = await openPool();
    const before = structuredClone(ui.getConfig());
    const after = { ...pool, models: { ...last.models, [extra]: '', 'fixture/concurrent': 'new elsewhere' } };
    const gate = deferred();
    mockRemoval(ui, async () => {
      await gate.promise;
      replacePool(ui, after);
      return response({ removed: true });
    });
    removeButton(ui).click();
    const accept = acceptButton(ui);
    accept.click();
    accept.click();
    expect(ui.status()).toBe(ui.copy().removing);
    expect(ui.button('status').getAttribute('role')).toBe('status');
    expect(ui.button('cancel').disabled).toBe(true);
    expect(ui.doc.activeElement).toBe(ui.button('status'));
    const [[path, request]] = writes(ui);
    expect(writes(ui)).toHaveLength(1);
    expect(path).toBe(removePath);
    expect(request.headers).toEqual({ authorization: 'Bearer fixture-token', 'content-type': 'application/json' });
    expect(JSON.parse(request.body)).toEqual({ alias: always, expectedDescription: 'line one\nline two', expectedDefault: fast });
    gate.resolve();
    await ui.settled();
    expect(requestLog(ui).slice(-3)).toEqual([`POST ${removePath}`, 'GET /api/v1/config', 'GET /api/v1/models']);
    expect(ui.getConfig()).toEqual({ ...before, secondary_model: after });
    expect(ui.cards().map((card) => card.dataset.model)).toEqual([fast, extra, 'fixture/concurrent']);
    expect(ui.description(fast).value).toBe('Keep fast');
    expect(ui.status()).toBe(ui.copy().removed);
  });
});

describe('candidate removal read-back and recovery', () => {
  it.each([
    [409, 'configChanged', 'removeChanged'], [400, 'configLayout', 'configLayout'],
    [409, 'saveMismatch', 'removeUnconfirmed'], [409, 'untrusted data', 'removeUnconfirmed'],
  ])('keeps the card and reloads without retrying an HTTP %s %s write', async (status, msg, copyKey) => {
    const ui = await openPool();
    mockRemoval(ui, () => httpError(status, msg));
    removeButton(ui).click();
    acceptButton(ui).click();
    await ui.settled();
    expect(ui.status()).toBe(ui.copy()[copyKey]);
    expect(ui.cardFor(always)).toBeDefined();
    expect(ui.button('retry').textContent).toBe(ui.copy().reloadPool);
    expect(ui.button('retry').hidden).toBe(false);
    expect(ui.button('add').disabled).toBe(true);
    ui.click('retry');
    await ui.settled();
    expect(ui.status()).toBe('');
    expect(ui.cardFor(always)).toBeDefined();
    expect(writes(ui)).toHaveLength(1);
  });

  it.each([
    ['missing success flag', {}, pool],
    ['still-present candidate', { removed: true }, pool],
    ['missing sibling', { removed: true }, last],
    ['unexpected effort', { removed: true }, { ...pool, defaultEffort: 'high', models: { ...last.models, [extra]: '' } }],
    ['lost pool flags', { removed: true }, { ...last, models: { ...last.models, [extra]: '' } }],
  ])('does not report success with %s', async (_label, data, section) => {
    const ui = await openPool();
    mockRemoval(ui, () => { replacePool(ui, section); return response(data); });
    removeButton(ui).click();
    acceptButton(ui).click();
    await ui.settled();
    expect(ui.status()).toBe(ui.copy().removeUnconfirmed);
    expect(ui.cards().map((card) => card.dataset.model)).toEqual([fast, always, extra]);
  });

  it.each(['2.8.0', '2.8.1'])('clears the last candidate natively and restores inheritance in %s', async (version) => {
    const ui = await openPool({ version, section: last });
    removeButton(ui, fast).click();
    expect(confirmation(ui).textContent).toContain('Fast');
    expect(confirmation(ui).textContent).toContain(ui.copy().followScope);
    expect(acceptButton(ui).textContent).toBe(ui.copy().confirmFollow);
    nativeCancel(ui);
    expect(writes(ui)).toEqual([]);
    removeButton(ui, fast).click();
    acceptButton(ui).click();
    await ui.settled();
    expect(ui.posts).toEqual([{ secondary_model: null }]);
    expect(requestLog(ui).slice(-5)).toEqual([
      'GET /api/v1/config', 'GET /api/v1/models', 'POST /api/v1/config', 'GET /api/v1/config', 'GET /api/v1/models',
    ]);
    expect(ui.getConfig()).toEqual(fixtureConfig(undefined));
    expect(ui.cards()).toHaveLength(0);
    expect(ui.status()).toBe(ui.copy().followed);
  });

  it('checks the same section before clearing and will not erase a concurrent change', async () => {
    const ui = await openPool({ section: last });
    removeButton(ui, fast).click();
    replacePool(ui, { ...last, models: { [fast]: 'Changed elsewhere' } });
    acceptButton(ui).click();
    await ui.settled();
    expect(writes(ui)).toEqual([]);
    expect(ui.status()).toBe(ui.copy().removeChanged);
    expect(ui.getConfig().secondary_model.models[fast]).toBe('Changed elsewhere');
  });

  it('does not trust a successful native clear echo when the real section is still present', async () => {
    const ui = await openPool({ section: last });
    const original = ui.nativeFetch.getMockImplementation();
    ui.nativeFetch.mockImplementation((path, options) => options?.method === 'POST'
      ? response(fixtureConfig(undefined)) : original(path, options));
    removeButton(ui, fast).click();
    acceptButton(ui).click();
    await ui.settled();
    expect(writes(ui)).toHaveLength(1);
    expect(ui.status()).toBe(ui.copy().removeUnconfirmed);
    expect(ui.cardFor(fast)).toBeDefined();
  });
});
