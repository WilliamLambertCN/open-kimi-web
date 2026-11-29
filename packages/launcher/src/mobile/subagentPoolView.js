{
  const shared = window.__okwMobileSubagentView;
  const { text, attr } = shared;
  const copy = () => window.__okwLocale?.current() === 'zh' ? {
    title: '子代理候选池', manage: '管理候选池', entry: '候选模型与选择说明',
    entryHint: '为主代理配置可选模型，并说明各自适合的任务。',
    intro: '说明供主代理选择子模型时参考，不是固定派发规则。',
    single: '只有一个候选时固定使用该模型；多个候选时由主代理选择。',
    inherited: '当前跟随主模型。添加候选并保存后，将启用独立的子代理模型池。',
    count: (count) => `${count} 个候选`, addedCount: (count) => `本次新增 ${count} 个`,
    default: '默认候选', setDefault: '设为默认候选', description: '给主代理的选择说明', noDescription: '未填写说明',
    placeholder: '说明该模型擅长什么、何时使用，以及速度或能力方面的取舍…',
    templates: '填入常用说明（可继续修改）', strong: '大哥 · 难题攻坚', fast: '小弟 · 快速执行',
    strongText: '适合复杂推理、疑难排查和方案审查；能力较强但响应较慢，简单执行任务优先交给更快的候选。',
    fastText: '适合目标明确的简单实现、批量修改与整理；执行较快但复杂推理能力有限，遇到难题及时交给更强的候选。',
    openFailed: '候选池未能打开，请重试。',
    add: '添加候选模型', back: '完成选取', choose: '从已配置模型中选择',
    chooseHint: '可连续选择多个模型；再次选择可撤销本次新增。',
    noModels: '没有可添加的模型。请先在供应商设置中配置模型。',
    effort: '全局思考档位', auto: '沿用模型默认',
    remove: '从候选池移除', removeUnavailable: '当前页面不支持移除已保存的候选。',
    removeDraft: '请先保存或取消未保存的改动，再移除候选。',
    removeDefault: '请先将另一候选设为默认并保存。',
    removeTitle: '从候选池移除模型？', removeName: (name) => `将移除「${name}」及其候选说明。`,
    removeScope: '只影响子代理候选池，不会删除供应商中的模型，也不会更改主模型。',
    followTitle: '移除最后一项并恢复跟随主模型？',
    followScope: '将移除独立候选池及其说明和思考档位，此后子代理跟随主模型。供应商中的模型不会删除。',
    confirmRemove: '确认移除', confirmFollow: '移除并恢复跟随', removing: '正在移除并核对…',
    removeCanceled: '已取消移除。', removed: '已移除候选并回读确认。', followed: '已移除最后一项，子代理现跟随主模型。',
    removeOpenFailed: '未能打开移除确认，请重试。',
    reloadPool: '重新读取候选池', removeChanged: '候选池设置已变化。请重新读取候选池，再决定是否移除。',
    configLayout: '当前配置结构不支持此移除操作。请重新读取候选池，或通过官方 CLI 调整。',
    removeUnconfirmed: '未能确认移除结果。请重新读取候选池核对，不要直接重试移除。',
    save: '保存', cancel: '取消', close: '关闭', retry: '重试', saved: '已保存并回读确认。',
    loading: '正在加载候选池…', saving: '正在保存并核对…',
    configChanged: '相同设置已在其它页面修改。草稿已保留；取消后重新打开，以读取最新配置。',
    cannotRemove: '不能从此处移除已有候选。请取消后重新打开。',
  } : {
    title: 'Subagent model pool', manage: 'Manage pool', entry: 'Candidates and selection descriptions',
    entryHint: 'Choose the available subagent models and explain when to use each one.',
    intro: 'Descriptions guide the main agent; they are not fixed dispatch rules.',
    single: 'With one candidate, the model is fixed. With more than one, the main agent can choose.',
    inherited: 'Currently following the main model. Add and save candidates to use a separate pool.',
    count: (count) => `${count} ${count === 1 ? 'candidate' : 'candidates'}`, addedCount: (count) => `${count} added`,
    default: 'Default candidate', setDefault: 'Set as default candidate',
    description: 'Selection description for the main agent', noDescription: 'No description yet',
    placeholder: 'Describe suitable tasks, strengths, and speed or reasoning trade-offs…',
    templates: 'Use a description template, then edit it',
    strong: 'Big brother · Hard problems', fast: 'Little brother · Fast tasks',
    strongText: 'Use for complex reasoning, difficult debugging, and design review. Stronger but slower; ' +
      'prefer a faster candidate for simple execution tasks.',
    fastText: 'Use for well-defined simple implementations, batch edits, and organization. ' +
      'Fast but weaker at complex reasoning; hand difficult problems to a stronger candidate.',
    openFailed: 'The model pool could not open. Please try again.',
    add: 'Add candidates', back: 'Done selecting', choose: 'Choose from configured models',
    chooseHint: 'Select as many models as you need. Select an addition again to undo it.',
    noModels: 'No models available to add. Configure models in provider settings first.',
    effort: 'Global thinking effort', auto: 'Use model defaults',
    remove: 'Remove from pool', removeUnavailable: 'This page does not support removing saved candidates.',
    removeDraft: 'Save or cancel your unsaved changes before removing a candidate.',
    removeDefault: 'Set another candidate as the default and save first.',
    removeTitle: 'Remove model from the pool?', removeName: (name) => `“${name}” and its candidate description will be removed.`,
    removeScope: 'Only the subagent pool changes. The provider model and the main model stay as they are.',
    followTitle: 'Remove the last candidate and follow the main model?',
    followScope: 'This removes the separate pool, its description and thinking effort. Subagents will follow the main model. ' +
      'The provider model will not be deleted.',
    confirmRemove: 'Confirm removal', confirmFollow: 'Remove and follow main model', removing: 'Removing and checking…',
    removeCanceled: 'Removal canceled.', removed: 'Candidate removed and verified with the server.',
    followed: 'Last candidate removed. Subagents now follow the main model.',
    removeOpenFailed: 'The removal confirmation could not open. Please try again.',
    reloadPool: 'Reload the pool', removeChanged: 'Pool settings changed. Reload the pool before deciding whether to remove.',
    configLayout: 'This configuration does not support removal here. Reload the pool or use the official CLI.',
    removeUnconfirmed: 'Removal could not be confirmed. Reload the pool to check before trying again.',
    save: 'Save', cancel: 'Cancel', close: 'Close', retry: 'Retry', saved: 'Saved and verified with the server.',
    loading: 'Loading the model pool…', saving: 'Saving and checking…',
    configChanged: 'The same setting changed on another page. Your draft is kept; cancel and reopen to load the latest config.',
    cannotRemove: 'Existing candidates cannot be removed here. Cancel and reopen this editor.',
  };
  const node = (tag, className = '') => {
    const result = document.createElement(tag);
    result.className = className;
    return result;
  };
  const button = (className = '') => {
    const result = node('button', `ui-button ui-button--secondary ui-button--sm ${className}`.trim());
    result.type = 'button';
    return result;
  };
  const numeric = (value) => Number.parseFloat(value) || 0;
  const fitDescription = (field) => {
    if (window.CSS?.supports?.('field-sizing', 'content')) {
      field.style.removeProperty('height');
      field.style.removeProperty('overflow-y');
      return;
    }
    const style = window.getComputedStyle(field);
    const lineHeight = Number.parseFloat(style.lineHeight);
    if (!Number.isFinite(lineHeight) || lineHeight <= 0) return;
    const chrome = ['paddingTop', 'paddingBottom', 'borderTopWidth', 'borderBottomWidth']
      .reduce((total, key) => total + numeric(style[key]), 0);
    const minimum = Math.ceil(lineHeight + chrome);
    const maximum = Math.ceil((lineHeight * 2) + chrome);
    field.style.height = 'auto';
    const contentHeight = Math.max(minimum, field.scrollHeight);
    field.style.height = `${Math.min(contentHeight, maximum)}px`;
    field.style.overflowY = contentHeight > maximum ? 'auto' : 'hidden';
  };
  const resizeDescriptions = (ui) => ui.cardNodes.forEach((card) => { if (card.root.open) fitDescription(card.description); });
  const entry = (mobile) => {
    const section = node('div', `okw-pool-entry${mobile ? ' is-mobile' : ''}`);
    const main = node('div', 'okw-pool-entry-main');
    const label = node('span', 'okw-pool-entry-label');
    const hint = node('span', 'okw-pool-note');
    const error = node('p', 'okw-pool-entry-error'); error.hidden = true; attr(error, 'role', 'status');
    const trigger = button('okw-pool-trigger');
    attr(trigger, 'aria-haspopup', 'dialog');
    main.append(label, hint, error);
    section.append(main, trigger);
    return { section, label, hint, error, trigger };
  };
  const localizeEntry = (ui) => {
    const words = copy();
    text(ui.label, words.entry); text(ui.hint, words.entryHint); text(ui.trigger, words.manage);
    text(ui.error, words.openFailed);
  };
  const buildConfirmation = () => {
    const root = node('dialog', 'okw-pool-dialog okw-pool-confirm');
    const title = node('h2'); title.id = 'okw-pool-confirm-title';
    const name = node('p'); name.id = 'okw-pool-confirm-name';
    const scope = node('p', 'okw-pool-note'); scope.id = 'okw-pool-confirm-scope';
    const actions = node('div', 'okw-pool-actions');
    const cancel = button('okw-pool-confirm-cancel'); attr(cancel, 'autofocus', '');
    const accept = button('okw-pool-confirm-accept');
    actions.append(cancel, accept);
    root.append(title, name, scope, actions);
    attr(root, 'aria-labelledby', title.id);
    attr(root, 'aria-describedby', `${name.id} ${scope.id}`);
    return { root, title, name, scope, cancel, accept };
  };
  const renderConfirmation = (ui, confirmation) => {
    const words = copy();
    text(ui.title, words[confirmation.last ? 'followTitle' : 'removeTitle']);
    const { name, alias } = confirmation;
    text(ui.name, words.removeName(name === alias ? name : `${name} · ${alias}`));
    text(ui.scope, words[confirmation.last ? 'followScope' : 'removeScope']);
    text(ui.cancel, words.cancel);
    text(ui.accept, words[confirmation.last ? 'confirmFollow' : 'confirmRemove']);
  };
  const build = () => {
    const root = node('dialog', 'okw-pool-dialog');
    const form = node('form', 'okw-pool-form');
    const head = node('header', 'okw-pool-head');
    const heading = node('div', 'okw-pool-heading');
    const title = node('h2'); title.id = 'okw-pool-title';
    const count = node('span', 'okw-pool-note');
    const close = button('okw-pool-close'); text(close, '×');
    heading.append(title, count); head.append(heading, close);
    const body = node('div', 'okw-pool-body');
    const content = node('div', 'okw-pool-content');
    const toolbar = node('div', 'okw-pool-toolbar');
    const effort = node('p', 'okw-pool-note');
    const add = button('okw-pool-add');
    toolbar.append(effort, add);
    const intro = node('p', 'okw-pool-note okw-pool-intro');
    const cards = node('section', 'okw-pool-cards'); attr(cards, 'aria-labelledby', title.id);
    const limitation = node('p', 'okw-pool-note okw-pool-limitation');
    content.append(toolbar, intro, cards, limitation);
    const chooser = node('section', 'okw-pool-chooser');
    const chooseTitle = node('h3'); chooseTitle.id = 'okw-pool-choose-title';
    attr(chooser, 'aria-labelledby', chooseTitle.id);
    const chooseHint = node('p', 'okw-pool-note'); chooseHint.id = 'okw-pool-choose-hint';
    const choiceIntro = node('div', 'okw-pool-choice-intro');
    choiceIntro.append(chooseTitle, chooseHint);
    const picker = shared.buildPicker('okw-pool'); picker.search.id = 'okw-pool-search';
    attr(picker.list, 'aria-describedby', chooseHint.id);
    chooser.append(choiceIntro, picker.picker);
    body.append(content, chooser);
    const footer = node('footer', 'okw-pool-footer');
    const status = node('p', 'okw-pool-status'); attr(status, 'role', 'status'); status.tabIndex = -1;
    const normalActions = node('div', 'okw-pool-actions');
    const retry = button('okw-pool-retry');
    const cancel = button('okw-pool-cancel');
    const save = button('ui-button--primary okw-pool-save'); save.type = 'submit';
    normalActions.append(retry, cancel, save);
    const chooserActions = node('div', 'okw-pool-actions okw-pool-chooser-actions');
    const additions = node('p', 'okw-pool-note'); attr(additions, 'role', 'status');
    const back = button('ui-button--primary okw-pool-back');
    chooserActions.append(additions, back);
    footer.append(status, normalActions, chooserActions);
    const confirm = buildConfirmation();
    form.append(head, body, footer); root.append(form); attr(root, 'aria-labelledby', title.id);
    return { root, form, title, count, close, intro, effort, content, cards, add, limitation, confirm,
      chooser, back, chooseTitle, chooseHint, ...picker, normalActions, chooserActions, additions,
      status, cancel, save, retry, cardNodes: new Map() };
  };
  const buildCard = (alias, events) => {
    const root = node('details', 'okw-pool-card'); root.dataset.model = alias;
    attr(root, 'name', 'okw-pool-candidates');
    const summary = node('summary', 'okw-pool-row');
    const main = node('span', 'okw-pool-row-main');
    const name = node('span', 'okw-pool-model');
    const preview = node('span', 'okw-pool-preview');
    const badge = node('span', 'okw-pool-badge');
    main.append(name, preview); summary.append(main, badge);
    const editor = node('fieldset', 'okw-pool-row-editor');
    const rowHead = node('div', 'okw-pool-row-head');
    const identity = node('p', 'okw-pool-identity');
    const setDefault = button('okw-pool-default');
    rowHead.append(identity, setDefault);
    const label = node('label', 'okw-pool-description-label');
    const descriptionLabel = node('span');
    const description = node('textarea', 'okw-pool-description'); description.rows = 1;
    label.append(descriptionLabel, description);
    const templates = node('div', 'okw-pool-templates');
    const templateHint = node('span', 'okw-pool-note');
    const strong = button('okw-pool-template'); const fast = button('okw-pool-template');
    strong.dataset.template = 'strong'; fast.dataset.template = 'fast';
    templates.append(templateHint, strong, fast);
    const remove = button('okw-pool-remove'); attr(remove, 'aria-haspopup', 'dialog');
    editor.append(rowHead, label, templates, remove);
    root.append(summary, editor);
    root.addEventListener('toggle', () => { if (root.open) fitDescription(description); });
    setDefault.addEventListener('click', () => { events.default(alias); summary.focus(); });
    description.addEventListener('input', () => {
      fitDescription(description);
      text(preview, description.value.trim() || copy().noDescription);
      events.description(alias, description.value);
    });
    strong.addEventListener('click', () => events.template(alias, 'strongText'));
    fast.addEventListener('click', () => events.template(alias, 'fastText'));
    remove.addEventListener('click', () => events.remove(alias, name.textContent));
    return { root, summary, editor, name, preview, badge, identity, setDefault, descriptionLabel, description,
      templateHint, strong, fast, remove };
  };
  const renderCard = (ui, alias, state, model, fragment) => {
    const words = copy();
    const label = model?.label || alias;
    text(ui.name, fragment ? `${fragment} · ${label}` : label);
    text(ui.identity, [model?.provider, alias].filter(Boolean).join(' · '));
    const isDefault = alias === state.draft.defaultModel;
    text(ui.badge, isDefault ? words.default : ''); ui.badge.hidden = !isDefault;
    text(ui.setDefault, words.setDefault); ui.setDefault.hidden = isDefault;
    text(ui.descriptionLabel, words.description); attr(ui.description, 'placeholder', words.placeholder);
    const value = state.draft.entries.get(alias);
    if (ui.description.value !== value) ui.description.value = value;
    text(ui.preview, value.trim() || words.noDescription);
    if (ui.root.open) fitDescription(ui.description);
    text(ui.templateHint, words.templates); text(ui.strong, words.strong); text(ui.fast, words.fast);
    text(ui.remove, words.remove);
    ui.editor.disabled = !!state.busy || state.reloadRemoval;
  };
  const renderCards = (state, events) => {
    const { ui } = state;
    const models = new Map(state.data.models.map((model) => [model.id, model]));
    const fragments = shared.modelFragments(state.data.models);
    const removalEnabled = window.__okwSubagentPoolApi.canRemove();
    for (const [alias, card] of ui.cardNodes) {
      if (state.draft.entries.has(alias)) continue;
      card.root.remove(); ui.cardNodes.delete(alias);
    }
    for (const alias of state.draft.entries.keys()) {
      let card = ui.cardNodes.get(alias);
      if (!card) {
        card = buildCard(alias, events);
        ui.cardNodes.set(alias, card); ui.cards.append(card.root);
      }
      renderCard(card, alias, state, models.get(alias), fragments.get(alias));
      card.remove.hidden = !removalEnabled || !state.persisted.has(alias);
    }
  };
  const localize = (state) => {
    const words = copy(); const { ui } = state;
    ['title', 'add', 'back', 'retry', 'cancel', 'chooseHint'].forEach((key) => text(ui[key], words[key]));
    if (state.confirmation) renderConfirmation(ui.confirm, state.confirmation);
    attr(ui.close, 'aria-label', words.close);
    text(ui.limitation, words.removeUnavailable); text(ui.chooseTitle, words.choose);
    const count = state.draft?.entries.size ?? 0;
    text(ui.count, words.count(count));
    const effort = state.data?.section?.defaultEffort;
    text(ui.effort, `${words.effort}: ${effort ? shared.effortLabel(effort) : words.auto}`);
    text(ui.save, words[state.busy === 'saving' ? 'saving' : 'save']);
    const intro = count === 1 ? `${words.intro} ${words.single}` : words.intro;
    text(ui.intro, count ? intro : words.inherited);
  };
  const renderVisibility = ({ ui, draft, persisted, busy, adding }) => {
    ui.content.hidden = !draft || adding;
    ui.chooser.hidden = !adding;
    ui.normalActions.hidden = adding;
    ui.chooserActions.hidden = !adding;
    ui.count.hidden = !draft || adding;
    ui.effort.hidden = !draft?.entries.size;
    ui.cards.hidden = !draft?.entries.size;
    ui.limitation.hidden = !persisted?.size || window.__okwSubagentPoolApi.canRemove();
    ui.cards.inert = ['saving', 'removing'].includes(busy);
    if (adding) text(ui.additions, copy().addedCount(draft.entries.size - persisted.size));
  };
  const renderButtons = (state) => {
    const { ui, busy, draft, adding, error, reloadRemoval } = state;
    const locked = !!busy || reloadRemoval;
    ui.save.disabled = locked || !draft || adding || !window.__okwSubagentPoolApi.changed(draft);
    ui.retry.hidden = !!busy || (!reloadRemoval && (!error || error === 'configChanged'));
    for (const key of ['add', 'search', 'clear', 'back']) ui[key].disabled = locked;
    ui.cancel.disabled = ['saving', 'removing'].includes(busy); ui.close.disabled = ui.cancel.disabled;
  };
  const statusText = (state) => {
    const status = state.busy || state.error || state.notice || (state.saved ? 'saved' : '');
    if (!status) return '';
    return copy()[status] || shared.copy()[status] || shared.copy().requestFailed;
  };
  const renderState = (state) => {
    const { ui } = state;
    text(ui.status, statusText(state));
    ui.status.classList.toggle('is-error', !!state.error && !state.busy);
    attr(ui.root, 'aria-busy', !!state.busy && state.busy !== 'removing');
    text(ui.retry, copy()[state.reloadRemoval ? 'reloadPool' : 'retry']);
    renderVisibility(state); renderButtons(state);
  };
  window.__okwSubagentPoolView = {
    copy, entry, localizeEntry, build, renderCards, localize, renderState, resizeDescriptions,
  };
}
