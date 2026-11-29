{
  const locale = () => {
    if (window.__okwLocale) return window.__okwLocale.current();
    let stored;
    try { stored = localStorage.getItem('kimi-locale'); } catch { stored = null; }
    if (stored === 'zh' || stored === 'en') return stored;
    return navigator.language?.toLowerCase().startsWith('zh') ? 'zh' : 'en';
  };
  const clearsPool = (state) => !state.choice.model && Object.keys(state.data?.section?.models ?? {}).length > 0;
  const copy = () => locale() === 'zh' ? {
    title: '子智能体默认模型', description: '全局设置；不改变当前会话的主模型。',
    follow: '跟随主模型', unknown: '点按查看', effort: '思考档位', all: '全部',
    search: '搜索模型或供应商…', clear: '清除搜索', providers: '供应商筛选', noMatch: '没有匹配的模型',
    details: '模型详情', provider: '供应商', alias: '别名', modelId: '模型 ID', unknownProvider: '未提供供应商',
    inPool: '已在池中', added: '待保存', undoAdd: '再次选择可撤销',
    auto: '自动', autoHint: '自动按全局思考设置／模型默认解析。',
    effortNames: { on: '开启', off: '关闭', minimal: '极低', low: '低', medium: '中', high: '高', xhigh: '极高', max: '最高' },
    save: '保存', cancel: '取消', retry: '重试', loading: '正在加载…', saving: '正在保存…',
    clearPoolAndFollow: '清空候选池并跟随', clearPoolHint: '保存后会清除独立候选及说明，再跟随主模型。',
    configChanged: '子智能体设置已变化。请重试以加载最新设置。',
    noModels: '没有已配置模型。可保持跟随主模型，或先在供应商设置中添加模型。',
    followHint: '未配置独立模型时，子智能体继承调用者的模型和思考档位。',
    poolHint: '保留已有模型池：只有一个模型时固定使用它，有多个时供子智能体选择。思考档位须适用于整个池。',
    authPending: '页面授权尚未就绪，请稍后重试。', authExpired: '页面授权已失效，请刷新页面。',
    requestFailed: '请求失败，请重试。', invalidResponse: '服务器返回了无法识别的配置，请重试。',
    cannotFollow: '当前 Kimi 版本不支持在网页恢复跟随主模型；请通过官方 CLI 配置调整。',
    modelMissing: '选择的模型已不可用，请重新打开面板。',
    effortUnsupported: '该思考档位不适用于最新模型池，请重新打开面板。',
    saveMismatch: '服务器未返回所选设置，未确认保存成功。请重新打开面板核对。',
  } : {
    title: 'Subagent default model', description: 'Global setting; leaves the current main model unchanged.',
    follow: 'Follow main model', unknown: 'Tap to view', effort: 'Thinking effort', all: 'All',
    search: 'Search models or providers…', clear: 'Clear search', providers: 'Filter by provider', noMatch: 'No matching models',
    details: 'Model details', provider: 'Provider', alias: 'Alias', modelId: 'Model ID', unknownProvider: 'Provider unavailable',
    inPool: 'In pool', added: 'Pending', undoAdd: 'Select again to undo',
    auto: 'Auto', autoHint: 'Auto uses global thinking settings / model default.',
    effortNames: { on: 'On', off: 'Off', minimal: 'Minimal', low: 'Low', medium: 'Medium', high: 'High',
      xhigh: 'Xhigh', max: 'Max' },
    save: 'Save', cancel: 'Cancel', retry: 'Retry', loading: 'Loading…', saving: 'Saving…',
    clearPoolAndFollow: 'Clear pool and follow',
    clearPoolHint: 'Saving removes the separate candidates and their descriptions before following the main model.',
    configChanged: 'Subagent settings have changed. Retry to load the latest settings.',
    noModels: 'No configured models. Keep following the main model, or add a model in provider settings first.',
    followHint: "Without a separate model, subagents inherit the caller's model and thinking effort.",
    poolHint: 'Keeps the model pool: one model is fixed; multiple models are available to subagents. ' +
      'Effort must suit the whole pool.',
    authPending: 'Page authorization is not ready; try again shortly.', authExpired: 'Authorization expired; refresh the page.',
    requestFailed: 'Request failed; please retry.', invalidResponse: 'Unrecognized server configuration; please retry.',
    cannotFollow: 'This Kimi version cannot restore inheritance on the web; use the official CLI config.',
    modelMissing: 'The selected model is no longer available; reopen this panel.',
    effortUnsupported: 'This effort is incompatible with the latest model pool; reopen this panel.',
    saveMismatch: 'The server did not return the selected settings. Saving is not confirmed; reopen this panel to check.',
  };
  const effortLabel = (effort) => copy().effortNames[effort] ?? effort;
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const attr = (node, name, value) => {
    if (node.getAttribute(name) !== String(value)) node.setAttribute(name, String(value));
  };
  const element = (tag, className = '') => {
    const node = document.createElement(tag);
    node.className = className;
    return node;
  };
  const button = (className) => {
    const node = element('button', className);
    node.type = 'button';
    return node;
  };
  const buildEntry = () => {
    const section = element('section', 'okw-subagent-section');
    section.dataset.okwSubagentModel = '';
    const card = element('div', 'card okw-subagent-card');
    const trigger = button('srow okw-subagent-trigger');
    attr(trigger, 'aria-haspopup', 'dialog');
    attr(trigger, 'aria-expanded', false);
    attr(trigger, 'aria-controls', 'okw-subagent-editor');
    const label = element('span', 'srow-label');
    const summary = element('span', 'srow-sub okw-subagent-summary');
    const main = element('span', 'srow-main');
    const chevron = element('span', 'chev');
    attr(chevron, 'aria-hidden', true);
    text(chevron, '›');
    main.append(label, summary);
    trigger.append(main, chevron);
    card.append(trigger);
    section.append(card);
    return { section, trigger, label, summary };
  };
  const buildPicker = (prefix = 'okw-subagent') => {
    const picker = element('div', 'mp mp--sheet');
    const searchWrap = element('div', 'search-wrap');
    const search = element('input', 'ui-input ui-input--md okw-subagent-search');
    search.type = 'text';
    search.autocomplete = 'off';
    search.spellcheck = false;
    const clear = button('search-clear');
    clear.tabIndex = -1;
    text(clear, '×');
    searchWrap.append(search, clear);
    const chips = element('div', 'chip-strip');
    const list = element('div', 'model-list');
    list.id = `${prefix}-list`;
    list.tabIndex = 0;
    attr(list, 'role', 'listbox');
    attr(search, 'role', 'combobox');
    attr(search, 'aria-controls', list.id);
    attr(search, 'aria-autocomplete', 'list');
    attr(search, 'aria-expanded', false);
    attr(chips, 'role', 'group');
    const empty = element('div', 'empty');
    picker.append(searchWrap, chips, list, empty);
    return { picker, search, clear, chips, list, empty, rows: new Map(), tabs: new Map() };
  };
  const buildControls = () => {
    const controls = element('div', 'okw-subagent-controls');
    const effortLabelNode = element('span', 'okw-subagent-effort-label');
    effortLabelNode.id = 'okw-subagent-effort-label';
    const effort = element('div', 'ui-seg ui-seg--sm okw-subagent-effort');
    attr(effort, 'role', 'tablist');
    attr(effort, 'aria-labelledby', effortLabelNode.id);
    const hint = element('p', 'okw-subagent-note');
    const details = element('details', 'okw-subagent-model-details');
    const detailsLabel = element('summary');
    const identity = element('p');
    const description = element('p', 'okw-subagent-note');
    details.append(detailsLabel, identity, description);
    const status = element('p', 'okw-subagent-status');
    attr(status, 'role', 'status');
    attr(status, 'aria-live', 'polite');
    const actions = element('div', 'okw-subagent-actions');
    const cancel = button('okw-subagent-cancel');
    const retry = button('okw-subagent-retry');
    const save = button('okw-subagent-save');
    actions.append(cancel, retry, save);
    controls.append(effortLabelNode, effort, hint, details, status, actions);
    return { controls, effortLabelNode, effort, hint, details, detailsLabel, identity, description, status,
      cancel, retry, save, efforts: new Map() };
  };
  const build = () => {
    const overlay = element('div', 'sheet-root okw-subagent-overlay');
    const scrim = element('div', 'sheet-scrim');
    const editor = element('div', 'sheet-panel okw-subagent-editor');
    editor.id = 'okw-subagent-editor';
    editor.tabIndex = -1;
    attr(editor, 'role', 'dialog');
    attr(editor, 'aria-modal', true);
    attr(editor, 'aria-labelledby', 'okw-subagent-title');
    const grab = button('sheet-grab');
    const head = element('div', 'sheet-head');
    const title = element('span', 'sheet-title');
    title.id = 'okw-subagent-title';
    head.append(title);
    const body = element('div', 'sheet-body');
    const ui = { ...buildEntry(), ...buildPicker(), ...buildControls(), overlay, scrim, editor, grab, title, body };
    body.append(ui.picker, ui.controls);
    editor.append(grab, head, body);
    overlay.append(scrim, editor);
    return ui;
  };
  const identityFor = (model) => `${model.provider || copy().unknownProvider} · ${model.id}`;
  const aliasUnits = (id) => [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(id)]
    .map(({ segment }) => {
      if (/\p{Extended_Pictographic}/u.test(segment)) return segment;
      if (!/[\p{Cc}\p{Cf}\s]/u.test(segment) && !['…', '\\'].includes(segment)) return segment;
      return Array.from(segment, (char) => `\\u{${char.codePointAt(0).toString(16)}}`).join('');
    });
  const sharedEdges = (aliases) => {
    const shortest = Math.min(...aliases.map((units) => units.length));
    let start = 0;
    let end = 0;
    while (start < shortest - 1 && aliases.every((units) => units[start] === aliases[0][start])) start += 1;
    while (end < shortest - start - 1 && aliases.every((units) => units.at(-end - 1) === aliases[0].at(-end - 1))) {
      end += 1;
    }
    return { start, end };
  };
  const aliasFragment = (units, edges, size) => {
    const core = units.slice(edges.start, units.length - edges.end);
    const head = Math.ceil(size / 2);
    const tail = Math.floor(size / 2);
    const suffix = tail ? core.slice(-tail).join('') : '';
    const value = core.length <= size ? core.join('') : `${core.slice(0, head).join('')}…${suffix}`;
    return `${edges.start ? '…' : ''}${value}${edges.end ? '…' : ''}`.replace(/…+/g, '…');
  };
  const groupFragments = (models) => {
    const aliases = models.map((model) => aliasUnits(model.id));
    const edges = sharedEdges(aliases);
    let size = 1;
    let fragments = aliases.map((units) => aliasFragment(units, edges, size));
    while (new Set(fragments).size !== models.length) {
      size += 1;
      fragments = aliases.map((units) => aliasFragment(units, edges, size));
    }
    return models.map((model, index) => [model.id, fragments[index]]);
  };
  const collisionFragments = (models) => {
    const groups = new Map();
    for (const model of models) {
      const key = JSON.stringify([model.provider, model.label]);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(model);
    }
    return new Map([...groups.values()].filter((group) => group.length > 1).flatMap(groupFragments));
  };
  const fallbackModel = (id) => ({ id, label: id, provider: '' });
  const entriesFor = (state) => {
    const query = state.search.trim().toLowerCase();
    const models = new Map(state.models.map((model) => [model.id, model]));
    const selected = state.multiple ? state.included.keys() : [state.current];
    for (const id of selected) {
      if (id && !models.has(id)) models.set(id, fallbackModel(id));
    }
    const filtered = [...models.values()].filter((model) => (state.provider === null || state.provider === model.provider) &&
      [model.label, model.provider, model.id, model.modelId ?? ''].some((value) => value.toLowerCase().includes(query)));
    return !state.multiple && state.provider === null && !query
      ? [{ id: '', label: copy().follow, provider: '' }, ...filtered] : filtered;
  };
  const syncChildren = (parent, nodes) => {
    if (parent.children.length === nodes.length && nodes.every((node, index) => parent.children[index] === node)) return;
    parent.replaceChildren(...nodes);
  };
  const renderChips = (state, onProvider) => {
    const { ui } = state;
    const providers = [...new Set(state.models.map((model) => model.provider))];
    if (state.provider !== null && !providers.includes(state.provider)) state.provider = null;
    const nodes = [null, ...providers].map((provider) => {
      let chip = ui.tabs.get(provider);
      if (!chip) {
        chip = button('chip');
        chip.addEventListener('click', () => onProvider(provider));
        ui.tabs.set(provider, chip);
      }
      const label = provider === null ? copy().all : provider || copy().unknownProvider;
      text(chip, label); attr(chip, 'title', label);
      chip.classList.toggle('is-active', state.provider === provider);
      attr(chip, 'aria-pressed', state.provider === provider);
      chip.disabled = !!state.busy;
      return chip;
    });
    syncChildren(ui.chips, nodes);
  };
  const rowFor = (ui, model, onSelect, onHover) => {
    let row = ui.rows.get(model.id);
    if (row) return row;
    row = element('div', 'model-row');
    row.id = `${ui.list.id}-option-${ui.rows.size}`;
    row.dataset.model = model.id;
    attr(row, 'role', 'option');
    const main = element('span', 'model-main');
    main.append(element('span', 'model-name'), element('span', 'model-meta'));
    const side = element('span', 'model-side');
    const check = element('span', 'model-check');
    attr(side, 'aria-hidden', true);
    text(check, '✓');
    side.append(element('span', 'model-membership'), check);
    row.append(main, side);
    row.addEventListener('click', () => {
      ui.list.focus({ preventScroll: true });
      onHover(model.id);
      onSelect(model.id);
    });
    row.addEventListener('mouseenter', () => onHover(model.id));
    ui.rows.set(model.id, row);
    return row;
  };
  const renderActivity = (state) => {
    const { ui } = state;
    state.visible.forEach((model, index) => {
      ui.rows.get(model.id).classList.toggle('is-selected', index === state.selected);
    });
    const selected = ui.rows.get(state.visible[state.selected]?.id);
    for (const target of [ui.list, ui.search]) {
      if (selected) attr(target, 'aria-activedescendant', selected.id);
      else target.removeAttribute('aria-activedescendant');
    }
  };
  const renderRow = (state, row, model, fragment) => {
    const words = copy();
    const identity = model.id ? identityFor(model) : words.followHint;
    const meta = fragment ? `${fragment} · ${model.provider || words.unknownProvider}` : identity;
    const membership = state.included?.get(model.id);
    const checked = state.multiple ? Boolean(membership) : model.id === state.current;
    const status = { inPool: words.inPool, added: `${words.added}. ${words.undoAdd}` }[membership];
    text(row.querySelector('.model-name'), model.label);
    text(row.querySelector('.model-meta'), meta);
    text(row.querySelector('.model-membership'), words[membership] ?? '');
    row.querySelector('.model-check').hidden = !checked;
    row.classList.toggle('is-current', checked);
    attr(row, 'aria-selected', checked);
    attr(row, 'aria-disabled', !!state.busy || membership === 'inPool');
    attr(row, 'title', [model.label, identity, model.modelId || model.id, status].filter(Boolean).join('\n'));
    attr(row, 'aria-label', [model.label, identity, status].filter(Boolean).join(' · '));
  };
  const renderPicker = (state, events) => {
    const { ui } = state;
    const words = copy();
    attr(ui.search, 'placeholder', words.search);
    attr(ui.search, 'aria-label', words.search);
    attr(ui.clear, 'aria-label', words.clear);
    attr(ui.chips, 'aria-label', words.providers);
    attr(ui.list, 'aria-label', state.label);
    renderChips(state, events.provider);
    state.visible = entriesFor(state);
    state.selected = Math.min(state.selected, Math.max(0, state.visible.length - 1));
    const fragments = collisionFragments(state.models);
    const nodes = state.visible.map((model) => {
      const row = rowFor(ui, model, events.select, events.hover);
      renderRow(state, row, model, fragments.get(model.id));
      return row;
    });
    syncChildren(ui.list, nodes);
    ui.list.hidden = !nodes.length;
    attr(ui.search, 'aria-expanded', Boolean(nodes.length));
    ui.empty.hidden = nodes.length !== 0;
    text(ui.empty, state.empty || words.noMatch);
    ui.clear.classList.toggle('is-on', state.search.length > 0);
    renderActivity(state);
  };
  const reveal = (node) => node?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  const horizontal = (event, node, select = false) => {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!node || !keys.includes(event.key)) return false;
    const nodes = [...node.parentElement.children].filter((item) => !item.disabled);
    const step = node.matches(':dir(rtl)') ? -1 : 1;
    const positions = [nodes.indexOf(node) - step, nodes.indexOf(node) + step, 0, nodes.length - 1];
    const next = nodes[positions[keys.indexOf(event.key)]];
    if (!next) return false;
    event.preventDefault();
    next.focus();
    if (select) next.click();
    reveal(next);
    return true;
  };
  const navigateRows = (state, event, select) => {
    if (event.key === 'Enter' || (event.key === ' ' && event.target === state.ui.list)) {
      event.preventDefault();
      if (!event.repeat) select(state.visible[state.selected]?.id);
      return;
    }
    const delta = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (!delta || !state.visible[state.selected + delta]) return;
    event.preventDefault();
    state.selected += delta;
    renderActivity(state);
    reveal(state.ui.rows.get(state.visible[state.selected].id));
  };
  const navigate = (state, event, select, editor) => {
    const { ui } = state;
    if (state.busy || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (ui.chips.contains(event.target)) horizontal(event, event.target);
    if ([ui.search, ui.list, editor].includes(event.target)) navigateRows(state, event, select);
  };
  const createChooser = (ui, onSelect, { multiple = false, editor } = {}) => {
    const state = { ui, multiple, models: [], visible: [], busy: true,
      search: '', provider: null, selected: 0, composing: false };
    if (multiple) attr(ui.list, 'aria-multiselectable', true);
    const select = (id) => {
      if (id !== undefined && !state.busy && state.included?.get(id) !== 'inPool') onSelect(id);
    };
    const events = {
      select,
      provider: (provider) => { state.provider = provider; state.selected = 0; render(); },
      hover: (id) => {
        if (state.busy) return;
        state.selected = state.visible.findIndex((model) => model.id === id);
        renderActivity(state);
      },
    };
    const render = () => renderPicker(state, events);
    const search = () => { state.search = ui.search.value; state.selected = 0; render(); };
    ui.search.addEventListener('input', search);
    ui.clear.addEventListener('click', () => { ui.search.value = ''; search(); ui.search.focus(); });
    ui.search.addEventListener('compositionstart', () => { state.composing = true; });
    ui.search.addEventListener('compositionend', () => { state.composing = false; });
    return {
      reset: () => {
        Object.assign(state, { search: '', provider: null, selected: 0, composing: false });
        ui.search.value = ''; ui.chips.scrollLeft = 0; ui.list.scrollTop = 0;
      },
      render: (options) => { Object.assign(state, options); render(); },
      composing: (event) => event.isComposing || event.keyCode === 229 || state.composing,
      keydown: (event) => navigate(state, event, select, editor),
    };
  };
  const renderEfforts = (state, entries, onEffort) => {
    const { ui } = state;
    const nodes = window.__okwEffortOrder.sort(entries).map((value) => {
      let item = ui.efforts.get(value);
      if (!item) {
        item = button('ui-seg__item');
        item.dataset.effort = value;
        attr(item, 'role', 'tab');
        item.addEventListener('click', () => onEffort(value));
        ui.efforts.set(value, item);
      }
      text(item, value ? effortLabel(value) : copy().auto);
      attr(item, 'aria-selected', state.choice.effort === value);
      item.classList.toggle('is-on', state.choice.effort === value);
      item.tabIndex = state.choice.effort === value ? 0 : -1;
      item.disabled = !!state.busy || !state.choice.model;
      return item;
    });
    syncChildren(ui.effort, nodes);
    const words = copy();
    const model = state.data.models.find((item) => item.id === state.choice.model);
    ui.details.hidden = !state.choice.model;
    text(ui.identity, state.choice.model ? [
      `${words.provider}: ${model?.provider || words.unknownProvider}`,
      `${words.alias}: ${state.choice.model}`, `${words.modelId}: ${model?.modelId || state.choice.model}`,
      words.poolHint,
    ].join('\n') : '');
    let hint = words.followHint;
    if (clearsPool(state)) hint = words.clearPoolHint;
    else if (!state.data.models.length) hint = words.noModels;
    else if (state.choice.model) hint = words.autoHint;
    text(ui.hint, hint);
  };
  const localize = (ui) => {
    const words = copy();
    for (const key of ['title', 'label', 'effortLabelNode', 'detailsLabel', 'description', 'cancel', 'retry', 'save']) {
      const value = { label: 'title', effortLabelNode: 'effort', detailsLabel: 'details' }[key] || key;
      text(ui[key], words[value]);
    }
    attr(ui.editor, 'aria-label', words.title);
    attr(ui.grab, 'aria-label', words.cancel);
  };
  const renderSummary = (ui, data) => {
    if (!data) { text(ui.summary, copy().unknown); return; }
    const choice = window.__okwMobileSubagentApi.choiceFor(data.section);
    const model = data.models.find((item) => item.id === choice.model);
    const identity = model ? identityFor(model) : choice.model;
    const effort = choice.effort ? ` · ${effortLabel(choice.effort)}` : '';
    text(ui.summary, choice.model ? `${model?.label || choice.model} · ${identity}${effort}` : copy().follow);
    attr(ui.summary, 'title', ui.summary.textContent);
  };
  window.__okwMobileSubagentView = { copy, effortLabel, text, attr, build, buildPicker, createChooser, horizontal, localize,
    renderSummary, renderEfforts, clearsPool, modelFragments: collisionFragments };
}
