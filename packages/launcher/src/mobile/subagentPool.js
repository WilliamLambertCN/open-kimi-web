{
  const installed = Symbol.for('open-kimi-web.subagent-pool');
  if (!window[installed]) {
    window[installed] = true;
    const api = window.__okwSubagentPoolApi;
    const view = window.__okwSubagentPoolView;
    const picker = window.__okwMobileSubagentView;
    const mounts = new Map();
    let current;
    const settingsSelector = '.sheet-root:not(.okw-subagent-overlay), .ui-dialog';
    const ignored = '.okw-pool-dialog, .okw-pool-entry, .a-msg, .sc-body, .chat-scroll, .okw-subagent-overlay';
    const detach = (state) => {
      state.closed = true; state.controller?.abort();
      if (state.resize) window.removeEventListener('resize', state.resize);
      state.ui.confirm.root.remove();
      state.ui.root.remove();
      if (current === state) current = null;
    };
    const writing = (state) => ['saving', 'removing'].includes(state.busy);
    const close = (state, restore = true) => {
      if (writing(state)) return;
      state.confirmation = null;
      if (state.ui.confirm.root.open) state.ui.confirm.root.close();
      if (state.ui.root.hasAttribute('open')) state.ui.root.close();
      detach(state);
      if (restore && state.trigger.isConnected) state.trigger.focus({ preventScroll: true });
    };
    const clearStatus = (state) => { state.error = ''; state.notice = ''; state.saved = false; };
    const eventsFor = (state) => ({
      remove: (alias, name) => askRemoval(state, alias, name),
      default: (alias) => {
        if (state.busy) return;
        state.previousDefault = state.draft.defaultModel;
        state.draft.defaultModel = alias; clearStatus(state); render(state);
      },
      description: (alias, value) => {
        if (state.busy) return;
        state.draft.entries.set(alias, value); clearStatus(state); view.renderState(state);
      },
      template: (alias, key) => {
        if (state.busy) return;
        state.draft.entries.set(alias, view.copy()[key]); clearStatus(state); render(state);
        state.ui.cardNodes.get(alias).description.focus();
      },
    });
    const renderPicker = (state) => {
      if (!state.adding) return;
      const included = new Map([...state.draft.entries.keys()].map((model) =>
        [model, state.persisted.has(model) ? 'inPool' : 'added']));
      const { models } = state.data;
      state.chooser.render({ models, included, busy: state.busy, label: view.copy().choose,
        empty: models.length ? '' : view.copy().noModels });
    };
    const render = (state) => {
      view.localize(state);
      if (state.draft && !state.adding) view.renderCards(state, eventsFor(state));
      view.renderState(state); renderPicker(state);
    };
    const setData = (state, data) => {
      state.data = data;
      state.draft = api.draftFor(data);
      state.persisted = new Set(state.draft.entries.keys());
      state.persistedDefault = state.draft.defaultModel;
      state.previousDefault = '';
      state.busy = false;
      state.reloadRemoval = false;
    };
    const load = async (state) => {
      state.controller?.abort(); state.controller = new AbortController();
      state.busy = 'loading'; clearStatus(state); render(state);
      try {
        const data = await api.load(state.controller.signal);
        if (state.closed) return;
        setData(state, data);
        render(state);
      } catch (error) {
        if (!state.closed) { state.busy = false; state.error = error.message; render(state); }
      }
    };
    const save = async (state) => {
      if (state.busy || state.confirmation || !state.draft || state.ui.save.disabled) return;
      state.busy = 'saving'; clearStatus(state);
      state.controller = new AbortController(); render(state);
      try {
        const data = await api.save(state.draft, state.controller.signal);
        if (state.closed) return;
        setData(state, data); state.saved = true;
        render(state);
      } catch (error) {
        if (!state.closed) { state.busy = false; state.error = error.message; render(state); }
      } finally {
        if (!state.mount.root.isConnected || !state.trigger.isConnected) close(state, false);
      }
    };
    const focusStatus = (state) => state.ui.status.focus({ preventScroll: true });
    const askRemoval = (state, alias, name) => {
      if (state.busy || state.adding || state.confirmation || state.reloadRemoval) return;
      clearStatus(state);
      const issue = api.removalIssue(state.draft, alias);
      if (issue) {
        state.notice = issue; view.renderState(state); focusStatus(state); return;
      }
      const { root } = state.ui.confirm;
      state.confirmation = { alias, name, last: state.persisted.size === 1 };
      view.localize(state); view.renderState(state); document.body.append(root);
      try {
        root.showModal();
      } catch {
        root.remove(); state.confirmation = null;
        state.notice = 'removeOpenFailed'; view.renderState(state); focusStatus(state);
      }
    };
    const removalError = (error) => {
      if (error === 'configChanged') return 'removeChanged';
      if (['configLayout', 'authPending', 'authExpired', 'removeUnavailable'].includes(error)) return error;
      return 'removeUnconfirmed';
    };
    const runRemoval = async (state) => {
      if (state.busy || !state.confirmation || !state.ui.confirm.root.open) return;
      const { alias, last } = state.confirmation;
      state.confirmation = null; state.busy = 'removing';
      state.ui.confirm.root.close();
      state.controller = new AbortController(); render(state); focusStatus(state);
      try {
        const data = await api.remove(state.draft, alias, state.controller.signal);
        if (state.closed) return;
        setData(state, data);
        state.notice = last ? 'followed' : 'removed';
        render(state);
      } catch (error) {
        if (state.closed) return;
        state.busy = false; state.error = removalError(error.message); state.reloadRemoval = true;
        render(state);
      } finally {
        if (!state.mount.root.isConnected || !state.trigger.isConnected) close(state, false);
      }
    };
    const connectConfirmation = (state) => {
      const { root, cancel, accept } = state.ui.confirm;
      const canceled = () => {
        if (!state.confirmation) return;
        state.confirmation = null; state.notice = 'removeCanceled'; view.renderState(state);
      };
      cancel.addEventListener('click', () => { canceled(); root.close(); });
      accept.addEventListener('click', () => runRemoval(state));
      root.addEventListener('cancel', canceled);
      root.addEventListener('close', () => {
        if (root.open) return;
        root.remove(); canceled();
      });
    };
    const togglePicker = (state, adding) => {
      if (state.busy || state.confirmation || !state.draft) return;
      state.adding = adding;
      if (adding) state.chooser.reset();
      render(state);
      const focus = adding ? (window.matchMedia('(hover: none)').matches ? state.ui.back : state.ui.search) : state.ui.add;
      focus.focus();
    };
    const toggleCandidate = (state, alias) => {
      const { draft } = state;
      if (draft.entries.has(alias)) {
        draft.entries.delete(alias);
        if (state.previousDefault === alias) state.previousDefault = '';
        if (draft.defaultModel === alias) {
          draft.defaultModel = state.previousDefault || state.persistedDefault || draft.entries.keys().next().value || '';
        }
      } else {
        draft.entries.set(alias, '');
        if (!draft.defaultModel) draft.defaultModel = alias;
      }
      clearStatus(state); render(state);
    };
    const connect = (state) => {
      const { ui } = state;
      ui.form.addEventListener('submit', (event) => { event.preventDefault(); save(state); });
      [ui.close, ui.cancel].forEach((node) => node.addEventListener('click', () => close(state)));
      ui.root.addEventListener('cancel', (event) => { event.preventDefault(); close(state); });
      ui.root.addEventListener('close', () => detach(state));
      ui.retry.addEventListener('click', () => state.draft && !state.reloadRemoval ? save(state) : load(state));
      connectConfirmation(state);
      ui.add.addEventListener('click', () => togglePicker(state, true));
      ui.back.addEventListener('click', () => togglePicker(state, false));
      state.chooser = picker.createChooser(ui, (alias) => toggleCandidate(state, alias), { multiple: true });
      ui.root.addEventListener('keydown', (event) => {
        if (state.adding && !state.chooser.composing(event)) state.chooser.keydown(event);
        event.stopPropagation();
      });
      state.resize = () => view.resizeDescriptions(ui);
      window.addEventListener('resize', state.resize);
    };
    const open = (mount) => {
      if (current) return;
      const state = { ui: view.build(), trigger: mount.ui.trigger, mount, busy: false, error: '',
        data: null, draft: null, adding: false, saved: false, closed: false, reloadRemoval: false, confirmation: null };
      current = state; connect(state); document.body.append(state.ui.root); render(state);
      mount.ui.error.hidden = true;
      try {
        if (typeof state.ui.root.showModal !== 'function') throw new Error('missing');
        state.ui.root.showModal();
      } catch {
        detach(state); mount.ui.error.hidden = false; return;
      }
      state.ui.close.focus({ preventScroll: true }); load(state);
    };
    const panelTitle = (panel) => panel.getAttribute('aria-label') ?? panel.querySelector('.sheet-title')?.textContent;
    const mobileTarget = (root) => {
      if (!document.querySelector('.app.mobile') || !window.matchMedia('(max-width: 640px)').matches) return null;
      const panel = root.querySelector('.sheet-panel[role="dialog"]');
      if (!panel) return null;
      if (!['设置', '会话设置', 'settings', 'session settings'].includes(panelTitle(panel)?.trim().toLowerCase())) return null;
      const body = panel.querySelector('.sheet-body');
      return body?.querySelector('.cache-note') ? { body, mobile: true } : null;
    };
    const settingsPanels = (settings) => {
      const tabs = [...settings.querySelectorAll('.settings-tabs [role="tab"]')];
      const panels = settings.querySelectorAll('.panel');
      const names = ['通用', 'general', '智能体与会话', 'agent & sessions'];
      return tabs.flatMap((tab, index) => names.includes(tab.textContent.trim().toLowerCase()) ? [panels[index]] : [])
        .filter((panel) => panel && !panel.closest('[hidden]') && panel.style.display !== 'none');
    };
    const subagentSection = (panel) => [...panel.querySelectorAll('.sec')].find((section) =>
      ['子智能体', 'subagents'].includes(section.querySelector('.sec-title')?.textContent?.trim().toLowerCase()));
    const desktopTarget = (root) => {
      const settings = root.querySelector('.sd');
      if (!settings) return null;
      const body = settingsPanels(settings).map(subagentSection).find(Boolean);
      return body ? { body, mobile: false } : null;
    };
    const removeMount = (root, mount) => {
      if (current?.mount === mount) close(current, false);
      mount.ui.section.remove(); mounts.delete(root);
    };
    const createMount = (root, target) => {
      const ui = view.entry(target.mobile);
      const mount = { ...target, root, ui }; mounts.set(root, mount);
      ui.trigger.addEventListener('click', () => open(mount));
      const sibling = target.mobile && target.body.querySelector('.okw-subagent-section, .cache-note');
      if (sibling) sibling.after(ui.section); else target.body.append(ui.section);
      return mount;
    };
    const enhance = (root) => {
      const target = root.matches('.sheet-root') ? mobileTarget(root) : desktopTarget(root);
      const previous = mounts.get(root);
      if (previous && (!target || previous.body !== target.body)) removeMount(root, previous);
      if (!target) return;
      const mount = mounts.get(root) || createMount(root, target);
      view.localizeEntry(mount.ui);
    };
    const cleanup = () => {
      for (const [root, mount] of mounts) {
        if (!root.isConnected || !mount.ui.section.isConnected) removeMount(root, mount);
      }
    };
    const collectNode = (node, root, roots) => {
      if (node.nodeType !== 1 || node.matches(ignored)) return;
      if (node.matches(settingsSelector)) roots.add(node);
      else if (!root) node.querySelectorAll(settingsSelector).forEach((item) => roots.add(item));
    };
    const collect = (record, roots) => {
      const target = record.target.nodeType === 1 ? record.target : record.target.parentElement;
      if (target?.closest(ignored)) return;
      const root = target?.closest(settingsSelector);
      if (root) roots.add(root);
      record.addedNodes.forEach((node) => collectNode(node, root, roots));
    };
    new MutationObserver((records) => {
      cleanup();
      const roots = new Set(); records.forEach((record) => collect(record, roots)); roots.forEach(enhance);
    }).observe(document.documentElement, { childList: true, subtree: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'aria-label', 'class', 'style'] });
    const refresh = () => {
      cleanup(); document.querySelectorAll(settingsSelector).forEach(enhance);
      if (current) render(current);
    };
    window.__okwLocale?.observe(refresh);
    window.matchMedia('(max-width: 640px)').addEventListener('change', refresh);
    window.addEventListener('keydown', (event) => {
      if (!current || event.key !== 'Escape' || current.chooser.composing(event) || current.ui.confirm.root.open) return;
      event.preventDefault(); event.stopImmediatePropagation();
      if (current.adding) togglePicker(current, false); else close(current);
    }, true);
    refresh();
  }
}
