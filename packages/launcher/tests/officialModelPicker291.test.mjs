import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { patchOfficialModelPicker291 } from '../src/officialModelPicker291.mjs';

const source = [
  'function cfg(e,t){if(!e||typeof e!="object")return;const{enabled:n,effort:o}=e;if(n&&t.supportEfforts.includes(o))return o}',
  'function pick(e,t,n,o){return!n||e===void 0?t:cfg(o,e)??defaults(e)}',
  'async function select(a){const b=state.activeSessionId,c=models[a],d=state.thinking,e=a!=="first",',
  'f=pick(c,d,e,b?void 0:state.config?.thinking);',
  'if(!b)return drafts.setDraftModel(a),state.thinking=f,e&&(state.draftThinkingExplicit=!1),!0;',
  'f!==d&&(state.thinking=f);const g=await save(b,a,f===d?void 0:f);return g}',
  'const component={__name:"Composer",props:{},setup(){',
  'const output=()=>pick(model.value,session===active.value?effort.value:void 0,',
  'session!==active.value||model.value?.id!==previous.value?.id,',
  'active.value===null||active.value===void 0?data.config.value?.thinking:void 0);',
  'function outside(e){const t=e.target,a=composer.value?.contains(t)??!1,b=other.value?.contains(t)??!1;',
  '!a&&!b&&(close(),closeOther(),clear(),reset())}dispose(()=>{document.removeEventListener("click",outside,!0)});',
  'const refs=[{ref_key:"modelPillRef",ref:pill},{ref_key:"modelDropdownRef",ref:menu,class:"model-dropdown"}];',
  'return {output,outside,refs}}};const next={__name:"Next"};({select,...component.setup()})',
].join('');

function harness({ session = 'one', effort = 'low' } = {}) {
  const state = { activeSessionId: session, thinking: effort, config: { thinking: { enabled: true, effort: 'high' } } };
  const model = { id: 'second', defaultEffort: 'low', supportEfforts: ['low', 'high'] };
  const scope = {
    state, models: { second: model }, model: { value: model }, previous: { value: { id: 'first' } },
    session, active: { value: session }, effort: { value: effort }, data: { config: { value: state.config } },
    defaults: (item) => item.defaultEffort, drafts: { setDraftModel: vi.fn() }, save: vi.fn(),
    close: vi.fn(), closeOther: vi.fn(), clear: vi.fn(), reset: vi.fn(), dispose: vi.fn(),
    composer: { value: { contains: (target) => target === 'editor' } }, other: { value: null },
    pill: { value: { contains: (target) => target === 'pill' } },
    menu: { value: { el: { contains: (target) => target === 'submenu' } } },
  };
  const result = patchOfficialModelPicker291(source, '2.9.1');
  expect(result.patched).toBe(true);
  return { ...scope, ...runInNewContext(result.text, scope) };
}

describe('official 2.9.1 model picker', () => {
  it('submits the global default even if it matches the previously displayed effort', async () => {
    const ui = harness({ effort: 'high' });
    expect(ui.output()).toBe('high');
    await ui.select('second');
    expect(ui.save).toHaveBeenCalledWith('one', 'second', 'high');
  });

  it('uses the global default on a draft switch', async () => {
    const ui = harness({ session: null });
    expect(ui.output()).toBe('high');
    await ui.select('second');
    expect(ui.state).toMatchObject({ thinking: 'high', draftThinkingExplicit: true });
  });

  it('uses the target default when the global effort is unsupported', async () => {
    const ui = harness();
    ui.state.config.thinking.effort = 'max';
    expect(ui.output()).toBe('low');
    await ui.select('second');
    expect(ui.save).toHaveBeenCalledWith('one', 'second', 'low');
  });

  it('dismisses the picker on editor clicks but leaves its trigger and submenu alone', () => {
    const ui = harness();
    ui.outside({ target: 'pill' });
    ui.outside({ target: 'submenu' });
    expect(ui.close).not.toHaveBeenCalled();
    ui.outside({ target: 'editor' });
    expect(ui.close).toHaveBeenCalledOnce();
    expect(ui.closeOther).not.toHaveBeenCalled();
    ui.outside({ target: 'page' });
    expect(ui.close).toHaveBeenCalledTimes(2);
    expect(ui.closeOther).toHaveBeenCalledOnce();
  });

  it('leaves other versions and unrecognized structures untouched', () => {
    for (const [text, version] of [[source, '2.9.0'], [source.replace('modelDropdownRef', 'changed'), '2.9.1']]) {
      expect(patchOfficialModelPicker291(text, version)).toEqual({ text, patched: false });
    }
  });
});
