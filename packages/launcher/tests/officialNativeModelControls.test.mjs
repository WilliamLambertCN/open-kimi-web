import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { patchOfficialGlobalThinking, patchOfficialNativePool } from '../src/officialNativeModelSettings.mjs';
import { configuredThinkingStore, patchOfficialSplitModelPicker } from '../src/officialSplitModelPicker.mjs';
import { addMobilePresentation } from '../src/officialPresentation.mjs';
import { nativeSettings, splitPicker } from './testkit/nativeModelControls.mjs';

function picker({ session = 'chat', effort = 'high', current = 'first' } = {}) {
  const state = { session, model: current, thinking: effort };
  const store = { config: { defaultModel: current, thinking: { enabled: true, effort: 'high', keep: 'all' } },
    updateConfig: vi.fn() };
  const models = { first: { id: 'first', values: ['off', 'low', 'high'] },
    target: { id: 'target', values: ['off', 'low', 'high'] }, limited: { id: 'limited', values: ['medium'] } };
  class Element {
    constructor(name) { this.name = name; }
    closest() { return this.name === 'sheet' ? this : null; }
  }
  const scope = { Element, state, getStore: () => store, models, supports: (model, value) => model.values.includes(value),
    fallback: (model) => model.values[0], update: vi.fn().mockResolvedValue(true),
    drafts: { setDraftModel: vi.fn(), noteRecentModel: vi.fn() }, dispose: vi.fn(),
    container: { value: { contains: ({ name }) => name === 'editor' || name === 'trigger' } },
    otherMenu: { value: null }, menu: { value: { el: { contains: ({ name }) => name === 'menu' } } },
    trigger: { value: { contains: ({ name }) => name === 'trigger' } },
    close: vi.fn(), dismiss: vi.fn(), clear: vi.fn(), reset: vi.fn() };
  const patched = patchOfficialSplitModelPicker(splitPicker);
  expect(patched.patched).toBe(true);
  const ui = runInNewContext(patched.text + '({select,other,save,...composer.setup()})', scope);
  return { ...scope, ...ui, store };
}

describe('official split picker', () => {
  it('previews and submits the supported global default even when it matches the previous effort', async () => {
    const ui = picker();
    expect(ui.preview(ui.models.target, 'low')).toBe('high');
    await ui.select('target');
    expect(ui.update).toHaveBeenCalledWith('chat', 'target', 'high');
    expect(ui.preview(ui.models.first, 'low')).toBe('low');
  });
  it('uses the model default for an unsupported global setting and keeps an explicit effort for another session', async () => {
    const ui = picker();
    expect(ui.preview(ui.models.limited, 'high')).toBe('medium');
    await ui.select('limited');
    expect(ui.update).toHaveBeenLastCalledWith('chat', 'limited', 'medium');
    await ui.other('other', 'target', 'off');
    expect(ui.update).toHaveBeenLastCalledWith('other', 'target', 'off');
  });
  it('sets the draft effort without writing config and persists only the official default model on selection', async () => {
    const ui = picker({ session: null, effort: 'low' });
    await ui.select('target');
    expect(ui.state).toMatchObject({ thinking: 'high', draftThinkingExplicit: true });
    expect(ui.store.updateConfig).not.toHaveBeenCalled();
    await ui.save('first');
    expect(ui.store.updateConfig).not.toHaveBeenCalled();
    await ui.save('target');
    expect(ui.store.updateConfig).toHaveBeenCalledExactlyOnceWith({ defaultModel: 'target' });
  });
  it('applies on desktop outside clicks without closing inside or touching the native mobile sheet', () => {
    const ui = picker();
    for (const name of ['menu', 'trigger', 'sheet']) ui.outside({ target: new ui.Element(name) });
    expect(ui.close).not.toHaveBeenCalled();
    ui.outside({ target: new ui.Element('editor') });
    expect(ui.close).toHaveBeenCalledOnce();
    expect(ui.dismiss).not.toHaveBeenCalled();
    ui.outside({ target: new ui.Element('page') });
    expect(ui.close).toHaveBeenCalledTimes(2);
    expect(ui.dismiss).toHaveBeenCalledOnce();
  });
  it.each(['draftThinkingExplicit', 'modelDropdownRef', 'thinking:effort', 'explicit??pick'])(
    'leaves the split picker intact with a missing contract around %s', (needle) => {
      const text = splitPicker.replace(needle, 'unrecognized');
      expect(patchOfficialSplitModelPicker(text)).toEqual({ text, patched: false });
    },
  );
});

describe('native settings integration', () => {
  it('mounts new settings on both native surfaces and injects a preset only into the description draft', () => {
    const store = configuredThinkingStore(splitPicker);
    const pool = patchOfficialNativePool(nativeSettings, store);
    expect(pool.patched).toBe(true);
    expect(pool.text).toContain('text=>draft.value=text');
    expect(pool.text).toContain('onUpdate:patch=>getStore().updateConfig({secondaryModel:patch})');
    expect(pool.text).toContain('tab.value="okwPool"');
    const settings = patchOfficialGlobalThinking(pool.text, store);
    expect(settings.patched).toBe(true);
    expect(settings.text.match(/thinkingSetting\(b,getStore\(\)\)/g)).toHaveLength(2);
    expect(() => new Function(settings.text)).not.toThrow();
  });
  it('does not suppress legacy UI when the native mobile or description wiring is incomplete', () => {
    for (const key of ['pref-conversation-entry', 'secondaryModelDescriptionPlaceholder', 'model-info-by-id', 'show-back']) {
      const text = nativeSettings.replace(key, 'unknown');
      expect(patchOfficialNativePool(text, 'getStore()')).toEqual({ text, patched: false });
    }
    expect(patchOfficialGlobalThinking(nativeSettings, undefined).patched).toBe(false);
  });
  it('leaves legacy settings in place by default and retains shared scripts when the native pool is enabled', () => {
    const html = '<head><script type="module" src="/assets/index.js"></script></head>';
    const legacy = addMobilePresentation(html, { capabilities: { globalModelThinking: true } });
    const native = addMobilePresentation(html, { capabilities: { nativeSecondaryPool: true } });
    for (const asset of ['subagentPoolApi.js', 'subagentPoolView.js', 'subagentPool.js', 'mobileSubagentModel.js']) {
      expect(legacy).toContain(`/${asset}`);
      expect(native).not.toContain(`/${asset}`);
    }
    expect(native).toContain('/mobileSubagentModelApi.js');
    expect(native).toContain('/modelControls.css');
    expect(native.indexOf('/subagentDescriptionPresets.js')).toBeLessThan(native.indexOf('/modelControls.js'));
    expect(native.indexOf('/modelControls.js')).toBeLessThan(native.indexOf('<script type="module"'));
    expect(addMobilePresentation(html)).not.toContain('/modelControls.js');
  });
});
