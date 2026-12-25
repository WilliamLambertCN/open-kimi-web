{
  const locale = () => window.__okwLocale.current();
  const text = (zh, en) => window.__okwLocale.text(zh, en);
  const options = [
    ['auto', '使用模型默认', 'Use model defaults'], ['off', '关闭', 'Off'], ['on', '开启', 'On'],
    ['low', '低', 'Low'], ['medium', '中', 'Medium'], ['high', '高', 'High'],
    ['xhigh', '极高', 'Xhigh'], ['max', '最高', 'Max'],
  ];
  const selectValue = (thinking) => {
    if (thinking?.enabled === false) return 'off';
    return options.some(([value]) => value === thinking?.effort) ? thinking.effort : 'auto';
  };
  const toPatch = (value) => ({ enabled: value !== 'off', effort: value === 'auto' || value === 'off' ? '' : value });
  const controls = new WeakMap();
  const tags = (type, className) => {
    const el = document.createElement(type);
    if (className) el.className = className;
    return el;
  };
  const labels = () => ({ title: text('全局默认思考', 'Global default thinking'), save: text('保存', 'Save'),
    hint: text('新会话或切换主模型时使用。目标模型不支持该档位时，使用模型默认。',
      'Used for new chats or main model changes. Unsupported levels fall back to model defaults.'),
    saved: text('已保存', 'Saved'), failed: text('未能保存，请重试。', 'Could not save. Try again.') });

  function synchronize(control, value) {
    const language = locale();
    if (language !== control.language) {
      const words = labels();
      control.language = language;
      [control.label.textContent, control.hint.textContent, control.save.textContent] = [words.title, words.hint, words.save];
      control.select.setAttribute('aria-label', words.title);
      options.forEach(([, zh, en], index) => { control.select.options[index].textContent = text(zh, en); });
    }
    if (control.committed !== value) {
      control.committed = value;
      control.select.value = value;
    }
    control.save.disabled = control.pending || control.select.value === control.committed;
  }

  async function saveThinking(control) {
    const { select, status, store } = control;
    if (control.save.disabled) return;
    const chosen = select.value;
    control.pending = true;
    select.disabled = true;
    synchronize(control, control.committed);
    status.textContent = '';
    try {
      const confirmed = await store.updateConfig({ thinking: toPatch(chosen) });
      const committed = selectValue(store.config?.thinking);
      const saved = confirmed && committed === chosen;
      status.textContent = saved ? labels().saved : labels().failed;
      synchronize(control, committed);
      if (!saved) select.value = chosen;
    } catch {
      status.textContent = labels().failed;
      select.value = chosen;
    } finally {
      control.pending = false;
      select.disabled = false;
      synchronize(control, control.committed);
    }
  }

  function mountThinking(host, store, value) {
    const form = tags('form', 'okw-thinking-form');
    const caption = tags('label');
    const label = tags('span', 'okw-thinking-label');
    const hint = tags('span', 'okw-thinking-hint');
    const select = tags('select', 'okw-thinking-select');
    const save = tags('button', 'ui-button ui-button--secondary ui-button--sm');
    const status = tags('span', 'okw-thinking-status');
    status.setAttribute('role', 'status');
    save.type = 'submit';
    options.forEach(([id]) => { const item = tags('option'); item.value = id; select.append(item); });
    caption.append(label, hint, select);
    form.append(caption, save, status);
    host.append(form);
    const control = { label, select, save, status, hint, store, pending: false };
    controls.set(host, control);
    synchronize(control, value);
    select.addEventListener('change', () => { status.textContent = ''; synchronize(control, control.committed); });
    form.addEventListener('submit', (event) => { event.preventDefault(); void saveThinking(control); });
  }

  function thinkingSetting(node, store) {
    const config = store.config;
    if (!config) return null;
    const value = selectValue(config.thinking);
    return node('div', { class: 'okw-thinking-setting',
      onVnodeMounted: ({ el }) => mountThinking(el, store, value),
      onVnodeUpdated: ({ el }) => synchronize(controls.get(el), value),
    });
  }

  function descriptionPresets(node, fill) {
    const prevent = (event) => event.preventDefault();
    const buttons = window.__okwSubagentDescriptionPresets(locale()).map(({ label, text: description }) =>
      node('button', { type: 'button', class: 'ui-button ui-button--secondary ui-button--sm', 'data-sm-skip-blur-save': '',
        onPointerdown: prevent, onMousedown: prevent, onClick: () => fill(description) }, label));
    return node('div', { class: 'okw-description-presets', role: 'group', 'aria-label': text('说明预设', 'Description presets') },
      buttons);
  }

  function catalogEntries(models, configured) {
    const entries = new Map(models.map((model) => [model.id, {
      id: model.id, label: model.displayName ?? model.model ?? model.id, provider: model.provider,
    }]));
    for (const [id, model] of Object.entries(configured ?? {})) {
      if (!entries.has(id) && typeof model?.provider === 'string') entries.set(id, { id, label: id, provider: model.provider });
    }
    return [...entries.values()];
  }

  window.__okwModelControls = {
    poolTitle: () => text('子代理候选池', 'Subagent model pool'), descriptionPresets, thinkingSetting, catalogEntries,
  };
}
