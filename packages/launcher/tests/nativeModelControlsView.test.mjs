/** @vitest-environment jsdom */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const sources = ['subagentDescriptionPresets', 'modelControls'].map((name) =>
  readFileSync(resolve(`packages/launcher/src/mobile/${name}.js`), 'utf8'));
const frames = [];
const failed = 'Could not save. Try again.';

function install(language = 'en') {
  const frame = document.createElement('iframe');
  document.body.append(frame);
  frames.push(frame);
  const view = frame.contentWindow;
  view.__okwLocale = { current: () => language, text: (zh, en) => language === 'zh' ? zh : en };
  for (const source of sources) view.eval(`(() => { ${source}\n})()`);
  return { view, doc: view.document, controls: view.__okwModelControls };
}

function mountThinking(thinking = { enabled: true, effort: 'medium' }) {
  const { view, doc, controls } = install();
  const store = {
    config: {
      defaultModel: 'fixture/main', thinking,
      secondaryModel: { defaultModel: 'fixture/fast', defaultEffort: 'low', models: { 'fixture/fast': 'Keep this description' } },
    },
    updateConfig: vi.fn(async (patch) => {
      store.config = { ...store.config, ...patch };
      return true;
    }),
  };
  const render = () => controls.thinkingSetting((tag, props) => ({ tag, props }), store);
  const { tag, props } = render();
  const el = doc.createElement(tag);
  doc.body.append(el);
  props.onVnodeMounted({ el });
  const form = el.querySelector('form');
  const select = form.querySelector('select');
  const save = form.querySelector('button');
  const status = form.querySelector('[role="status"]');
  const choose = (value) => {
    select.value = value;
    select.dispatchEvent(new view.Event('input', { bubbles: true }));
    select.dispatchEvent(new view.Event('change', { bubbles: true }));
  };
  return { store, form, select, save, status, choose, rerender: () => render().props.onVnodeUpdated({ el }) };
}

function renderNode(doc, tag, props, children) {
  const el = doc.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else el.setAttribute(key, value);
  }
  el.append(...(Array.isArray(children) ? children : [children]));
  return el;
}

afterEach(() => {
  frames.splice(0).forEach((frame) => frame.remove());
});

describe('native global thinking form', () => {
  it('keeps changes in the form until explicit submission, then saves only thinking', async () => {
    const { store, form, select, save, status, choose, rerender } = mountThinking();
    const before = structuredClone(store.config);
    const submitted = vi.fn();
    form.addEventListener('submit', submitted);
    expect(select.value).toBe('medium');
    expect(save.type).toBe('submit');
    expect(save.disabled).toBe(true);

    select.focus();
    choose('high');
    select.blur();
    rerender();
    await Promise.resolve();
    expect(select.value).toBe('high');
    expect(save.disabled).toBe(false);
    expect(submitted).not.toHaveBeenCalled();
    expect(store.updateConfig).not.toHaveBeenCalled();
    expect(store.config).toEqual(before);

    save.click();
    expect(submitted).toHaveBeenCalledTimes(1);
    expect(submitted.mock.lastCall[0].defaultPrevented).toBe(true);
    const thinking = { enabled: true, effort: 'high' };
    await vi.waitFor(() => expect(status.textContent).toBe('Saved'));
    expect(store.updateConfig.mock.calls).toEqual([[{ thinking }]]);
    expect(store.config).toEqual({ ...before, thinking });
    rerender();
    expect(select.value).toBe('high');
    expect(save.disabled).toBe(true);
  });

  it.each([
    { choice: 'auto', prior: { enabled: true, effort: 'medium' }, thinking: { enabled: true, effort: '' } },
    { choice: 'off', prior: { enabled: true, effort: 'medium' }, thinking: { enabled: false, effort: '' } },
    { choice: 'on', prior: { enabled: false, effort: '' }, thinking: { enabled: true, effort: 'on' } },
  ])('saves $choice with the official thinking fields', async ({ choice, prior, thinking }) => {
    const { store, select, save, status, choose } = mountThinking(prior);
    choose(choice);
    expect(store.updateConfig).not.toHaveBeenCalled();
    save.click();
    await vi.waitFor(() => expect(status.textContent).toBe('Saved'));
    expect(store.updateConfig.mock.calls).toEqual([[{ thinking }]]);
    expect(select.value).toBe(choice);
    expect(save.disabled).toBe(true);
  });
});

describe('native global thinking save failures', () => {
  it('blocks repeat submits while saving and keeps a rejected draft for explicit retry', async () => {
    const { store, form, select, save, status, choose } = mountThinking();
    const before = structuredClone(store.config);
    const pending = Promise.withResolvers();
    const patch = { thinking: { enabled: true, effort: 'high' } };
    store.updateConfig.mockReturnValueOnce(pending.promise);
    choose('high');
    save.click();
    expect(select.disabled).toBe(true);
    expect(save.disabled).toBe(true);
    expect(status.textContent).toBe('');
    save.click();
    form.requestSubmit();
    expect(store.updateConfig.mock.calls).toEqual([[patch]]);

    pending.reject(new Error('Connection lost'));
    await vi.waitFor(() => expect(status.textContent).toBe(failed));
    expect(store.config).toEqual(before);
    expect(select.value).toBe('high');
    expect(select.disabled).toBe(false);
    expect(save.disabled).toBe(false);
    expect(store.updateConfig.mock.calls).toEqual([[patch]]);

    save.click();
    await vi.waitFor(() => expect(status.textContent).toBe('Saved'));
    expect(store.updateConfig.mock.calls).toEqual([[patch], [patch]]);
  });

  it('reports a readback mismatch and keeps the attempted choice as a draft', async () => {
    const { store, select, save, status, choose, rerender } = mountThinking();
    store.updateConfig.mockImplementationOnce(async () => {
      store.config = { ...store.config, thinking: { enabled: true, effort: 'low' } };
      return true;
    });
    choose('high');
    save.click();
    await vi.waitFor(() => expect(status.textContent).toBe(failed));
    rerender();
    expect(select.value).toBe('high');
    expect(save.disabled).toBe(false);
    expect(store.updateConfig.mock.calls).toEqual([[{ thinking: { enabled: true, effort: 'high' } }]]);
  });
});

describe('native subagent description presets', () => {
  it('fills only the Chinese description draft and skips the native blur-save path', () => {
    const { view, doc, controls } = install('zh');
    const form = doc.createElement('form');
    form.innerHTML = `<textarea class="sm-desc-ta">原说明</textarea><select>
      <option value="fixture/fast">Fast</option><option value="fixture/review" selected>Review</option></select>`;
    const description = form.querySelector('textarea');
    const model = form.querySelector('select');
    const fill = vi.fn((text) => { description.value = text; });
    const blurSave = vi.fn();
    const submit = vi.fn((event) => event.preventDefault());
    const changeModel = vi.fn();
    description.addEventListener('blur', (event) => {
      if (!event.relatedTarget?.closest('[data-sm-skip-blur-save]')) blurSave();
    });
    form.addEventListener('submit', submit);
    model.addEventListener('change', changeModel);
    const group = controls.descriptionPresets((...args) => renderNode(doc, ...args), fill);
    form.append(group);
    doc.body.append(form);

    expect(group.getAttribute('aria-label')).toBe('说明预设');
    expect(description.value).toBe('原说明');
    const buttons = group.querySelectorAll('button');
    const roles = ['大哥', '小弟'];
    expect(buttons).toHaveLength(roles.length);
    for (const [index, role] of roles.entries()) {
      const button = buttons[index];
      expect(button.textContent).toContain(role);
      expect(button.type).toBe('button');
      expect(button.hasAttribute('data-sm-skip-blur-save')).toBe(true);
      description.focus();
      for (const type of ['pointerdown', 'mousedown']) {
        const event = new view.MouseEvent(type, { bubbles: true, cancelable: true });
        button.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
      }
      expect(fill).toHaveBeenCalledTimes(index);
      button.focus();
      button.click();
      expect(fill).toHaveBeenCalledTimes(index + 1);
      expect(fill.mock.lastCall).toEqual([expect.stringMatching(new RegExp(`^${role}：`))]);
      expect(description.value).toBe(fill.mock.lastCall[0]);
    }
    expect(blurSave).not.toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
    expect(changeModel).not.toHaveBeenCalled();
    expect(model.value).toBe('fixture/review');
    expect([...model.options].map(({ value }) => value)).toEqual(['fixture/fast', 'fixture/review']);

    description.focus();
    model.focus();
    expect(blurSave).toHaveBeenCalledTimes(1);
  });

  it('keeps official catalog identities and includes remaining configured candidates', () => {
    const { controls } = install('zh');
    const catalog = [
      { id: 'fixture/fast', displayName: 'Fast', model: 'fast-v1', provider: 'Catalog' },
      { id: 'fixture/review', model: 'review-v1', provider: 'Catalog' },
    ];
    const configured = { 'fixture/fast': { provider: 'Duplicate' }, 'fixture/local': { provider: 'Local' } };
    expect(controls.catalogEntries(catalog, configured)).toEqual([
      { id: 'fixture/fast', label: 'Fast', provider: 'Catalog' },
      { id: 'fixture/review', label: 'review-v1', provider: 'Catalog' },
      { id: 'fixture/local', label: 'fixture/local', provider: 'Local' },
    ]);
  });
});
