{
  const installed = Symbol.for('open-kimi-web.mobile-session-menu');
  if (!window[installed]) {
    window[installed] = true;
    const api = window.__okwSessionActions;
    const media = window.matchMedia('(max-width: 640px)');
    const sheets = new Map();
    const reading = new Set();
    const unavailable = new Set();
    const pending = new Set();
    const text = (zh, en) => window.__okwLocale?.text(zh, en) ?? en;
    const setText = (node, value) => { if (node.textContent !== value) node.textContent = value; };
    const make = (tag, className) => {
      const node = document.createElement(tag); node.className = className; return node;
    };
    const rowId = (row) => row.dataset.okwPinnedSessionId ?? row.dataset.okwSessionId;
    const selectRow = (row) => {
      if (!row.isConnected || !api.routeSupported()) throw Object.assign(new Error(), { code: 'identity' });
      const prior = api.routeId();
      const current = row.classList.contains('cur');
      const originalPush = history.pushState;
      const originalReplace = history.replaceState;
      let observed = null;
      const capture = (original) => function rowSelectionRoute() {
        const result = original.apply(this, arguments);
        observed = api.routeId(); return result;
      };
      history.pushState = capture(originalPush); history.replaceState = capture(originalReplace);
      try { row.click(); } finally { history.pushState = originalPush; history.replaceState = originalReplace; }
      const id = observed ?? (current && api.routeId() === prior ? prior : null);
      if (!id || (id === prior && !current)) throw Object.assign(new Error(), { code: 'identity' });
      return id;
    };
    const closePinnedMenus = (root = document, focus = false) => {
      root.querySelectorAll('.okw-pinned-session > .kmenu').forEach((menu) => {
        const button = menu.parentElement.querySelector(':scope > .kb');
        menu.remove(); button?.setAttribute('aria-expanded', 'false');
        if (focus) button?.focus();
      });
    };
    const showFailure = (failure) => { window.alert(api.failure(failure)); };
    const togglePin = (row) => {
      if (pending.size) return;
      const id = rowId(row);
      if (!row.isConnected || !api.routeSupported() || !api.validId(id)) return showFailure({ code: 'identity' });
      const sheet = row.closest('.sheet-root');
      const hadFocus = row.contains(document.activeElement);
      try { api.setPinned(id, !api.pins().includes(id)); }
      catch (failure) { return showFailure(failure); }
      if (hadFocus && !row.isConnected) {
        const more = sheet.querySelector(`.srow[data-okw-session-id="${id}"] > .kb`);
        (more ?? sheet.querySelector('.actions > .newrow'))?.focus();
      }
    };
    const forkSession = async (row) => {
      if (pending.size) return;
      pending.add(row); refresh();
      try {
        const isOwn = row.hasAttribute('data-okw-pinned-session-id');
        const id = isOwn ? rowId(row) : selectRow(row);
        if (!api.validId(id)) throw Object.assign(new Error(), { code: 'identity' });
        if (isOwn) closePinnedMenus(row);
        const fork = await api.fork(id);
        api.navigate(fork.id);
        row.closest('.sheet-root')?.querySelector('.sheet-grab')?.click();
      } catch (failure) { showFailure(failure); }
      finally { pending.delete(row); refresh(); }
    };
    const copySessionId = async (row, button) => {
      const id = rowId(row);
      if (!row.isConnected || !api.validId(id)) return showFailure({ code: 'identity' });
      try {
        await navigator.clipboard.writeText(id);
      } catch {
        delete button.dataset.copied; refresh();
        window.prompt(text('未能写入剪贴板，请手动复制会话 ID：', 'Copy this session ID manually:'), id);
        return;
      }
      button.dataset.copied = 'true'; refresh();
    };
    const menuItem = (action, row) => {
      const button = make('button', 'okw-mobile-session-action'); button.type = 'button';
      button.dataset.okwSessionAction = action; button.setAttribute('role', 'menuitem');
      button.addEventListener('click', (event) => {
        event.preventDefault(); event.stopPropagation();
        if (action === 'copy') void copySessionId(row, button);
        else if (action === 'pin') togglePin(row);
        else void forkSession(row);
      });
      return button;
    };
    const positionMenu = (menu, row) => {
      const anchor = row.querySelector(':scope > .kb')?.getBoundingClientRect();
      if (!anchor) return;
      const rect = menu.getBoundingClientRect();
      const top = Math.max(8, Math.min(anchor.bottom, innerHeight - rect.height - 8));
      const inset = rect.top - (Number.parseFloat(getComputedStyle(menu).top) || 0);
      const value = `${Math.round(top - inset)}px`;
      if (menu.style.top !== value) menu.style.top = value;
    };
    const labelFor = (action, pinned, button) => {
      if (action === 'fork') return text('分叉', 'Fork');
      if (action === 'copy') return button.dataset.copied ? text('已复制', 'Copied') : text('复制会话 ID', 'Copy session ID');
      return pinned ? text('取消置顶', 'Unpin') : text('置顶', 'Pin');
    };
    const actionsFor = (id) => {
      if (!api.validId(id)) return ['fork'];
      return api.canPin() ? ['fork', 'pin', 'copy'] : ['fork', 'copy'];
    };
    const enhanceAction = (menu, row, action, pinned, before) => {
      let button = menu.querySelector(`[data-okw-session-action="${action}"]`);
      if (!button) { button = menuItem(action, row); menu.insertBefore(button, before); }
      const label = labelFor(action, pinned, button);
      setText(button, label);
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      const disabled = pending.size > 0;
      if (button.disabled !== disabled) button.disabled = disabled;
      return button.nextElementSibling;
    };
    const enhanceMenu = (row) => {
      const menu = row.querySelector(':scope > .kmenu:not(.wsmenu)');
      if (!menu) return;
      const id = rowId(row);
      const pinned = api.pins().includes(id);
      let before = menu.firstElementChild;
      for (const action of actionsFor(id)) before = enhanceAction(menu, row, action, pinned, before);
      if (!menu.classList.contains('okw-mobile-session-menu')) menu.classList.add('okw-mobile-session-menu');
      positionMenu(menu, row);
    };
    const readPins = () => {
      for (const id of api.pins()) {
        if (api.record(id) || reading.has(id) || unavailable.has(id)) continue;
        reading.add(id);
        void api.read(id).catch(() => { unavailable.add(id); }).finally(() => { reading.delete(id); refresh(); });
      }
    };
    const makePinnedRow = (id) => {
      const row = make('div', 'okw-pinned-session'); row.dataset.okwPinnedSessionId = id;
      const link = make('a', 'okw-pinned-session-link'); link.href = `/sessions/${encodeURIComponent(id)}`;
      const title = make('span', 'okw-pinned-session-title');
      const cwd = make('span', 'okw-pinned-session-cwd'); link.append(title, cwd);
      link.addEventListener('click', (event) => {
        event.preventDefault(); event.stopPropagation();
        try { api.navigate(id); row.closest('.sheet-root')?.querySelector('.sheet-grab')?.click(); }
        catch (failure) { showFailure(failure); }
      });
      const button = make('button', 'kb okw-pinned-session-more'); button.type = 'button';
      button.setAttribute('aria-haspopup', 'menu'); button.setAttribute('aria-expanded', 'false');
      button.textContent = '⋯';
      button.addEventListener('click', (event) => {
        event.preventDefault(); event.stopPropagation();
        const existing = row.querySelector(':scope > .kmenu');
        if (existing) { closePinnedMenus(row); return; }
        closePinnedMenus();
        row.closest('.sheet-root')?.querySelectorAll('.srow > .kmenu:not(.wsmenu), .mgh > .wsmenu').forEach((menu) => {
          const owner = menu.parentElement;
          owner.querySelector(':scope > .kb, :scope > .mgh-more')?.click();
        });
        const menu = make('div', 'kmenu ui-menu okw-mobile-session-menu'); menu.setAttribute('role', 'menu');
        menu.addEventListener('click', (click) => click.stopPropagation()); row.append(menu);
        button.setAttribute('aria-expanded', 'true'); enhanceMenu(row);
      });
      row.append(link, button); return row;
    };
    const renderPinnedRow = (row, id) => {
      const record = api.record(id);
      setText(row.querySelector('.okw-pinned-session-title'), record?.title ??
        (unavailable.has(id) ? text('会话不可用', 'Session unavailable') : text('正在载入…', 'Loading…')));
      setText(row.querySelector('.okw-pinned-session-cwd'), record?.cwd ?? '');
      const button = row.querySelector('.kb');
      const label = text('会话选项', 'Session options');
      if (button.getAttribute('aria-label') !== label) button.setAttribute('aria-label', label);
      enhanceMenu(row);
    };
    const updatePinnedRows = (section, ids) => {
      const existing = new Map();
      const wanted = new Set(ids);
      for (const row of section.querySelectorAll(':scope > .okw-pinned-session')) {
        const id = rowId(row);
        if (wanted.has(id)) existing.set(id, row); else row.remove();
      }
      let before = section.firstElementChild.nextElementSibling;
      for (const id of ids) {
        const row = existing.get(id) ?? makePinnedRow(id);
        if (row !== before) {
          if (row.parentElement === section && section.moveBefore) section.moveBefore(row, before);
          else section.insertBefore(row, before);
        }
        before = row.nextElementSibling;
        renderPinnedRow(row, id);
      }
    };
    const renderPins = (state) => {
      const ids = api.pins();
      const list = state.root.querySelector('.sheet-body > .mlist');
      if (!ids.length || !list || !media.matches) { state.pins?.remove(); state.pins = null; return; }
      if (!state.pins?.isConnected) {
        state.pins = make('section', 'okw-mobile-session-pins');
        state.pins.append(make('h3', 'okw-mobile-session-pins-heading'));
        list.before(state.pins);
      }
      setText(state.pins.firstElementChild, text('已置顶', 'Pinned'));
      updatePinnedRows(state.pins, ids);
      readPins();
    };
    function render(state) {
      renderPins(state);
      if (!media.matches) return;
      state.root.querySelectorAll('.sheet-body > .mlist .srow > .kmenu:not(.wsmenu)')
        .forEach((menu) => enhanceMenu(menu.parentElement));
    }
    function refresh() {
      sheets.forEach((state, root) => {
        if (!root.isConnected) { state.observer.disconnect(); sheets.delete(root); } else render(state);
      });
    }
    const relevant = ({ target, addedNodes, removedNodes }) => {
      const element = target.nodeType === 1 ? target : target.parentElement;
      if (element?.closest('.okw-mobile-session-pins')) return false;
      return element?.matches('.sheet-body, .mlist') || element?.closest('.srow > .kmenu') ||
        [...addedNodes, ...removedNodes].some((node) => node.matches?.('.mlist, .kmenu, .srow, .mgroup') ||
          node.querySelector?.('.srow > .kmenu'));
    };
    const attach = (root) => {
      if (sheets.has(root) || !root.querySelector('.sheet-body .actions > .newrow')) return;
      const state = { root, pins: null };
      state.observer = new MutationObserver((records) => { if (records.some(relevant)) render(state); });
      state.observer.observe(root, { childList: true, subtree: true });
      sheets.set(root, state); render(state);
    };
    new MutationObserver((records) => {
      for (const record of records) {
        if (record.target.closest?.('.chat-scroll, .con, .sc-body, .composer, .okw-mobile-session-pins, .sheet-root')) continue;
        for (const node of record.addedNodes) {
          if (node.matches?.('.sheet-root')) attach(node);
          else node.querySelectorAll?.('.sheet-root').forEach(attach);
        }
        if (record.removedNodes.length) {
          sheets.forEach((state, root) => { if (!root.isConnected) { state.observer.disconnect(); sheets.delete(root); } });
        }
      }
    }).observe(document.documentElement, { childList: true, subtree: true });
    document.querySelectorAll('.sheet-root').forEach(attach);
    document.addEventListener('click', (event) => {
      if (!event.target.closest?.('.okw-pinned-session')) closePinnedMenus();
    }, true);
    document.addEventListener('scroll', (event) => {
      if (event.target.matches?.('.sheet-body')) refresh();
    }, true);
    window.addEventListener('resize', refresh);
    const escapeMenu = (button) => {
      const pinned = button.closest('.okw-pinned-session');
      if (pinned) closePinnedMenus(pinned, true);
      else {
        const more = button.closest('.srow')?.querySelector(':scope > .kb'); more?.click(); more?.focus();
      }
    };
    const moveFocus = (button, direction) => {
      const menu = button.closest('.kmenu') ?? button.parentElement.querySelector(':scope > .kmenu');
      const items = [...(menu?.querySelectorAll('button:not(:disabled)') ?? [])];
      const index = items.indexOf(button);
      items[(index + direction + items.length) % items.length]?.focus();
    };
    const menuControl = (target) => target?.closest?.(
      '.okw-mobile-session-action, .okw-pinned-session-more, .okw-pinned-session-link');
    window.addEventListener('keydown', (event) => {
      const button = menuControl(event.target);
      if (!button || !['Enter', ' ', 'Escape', 'Tab', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
      event.stopImmediatePropagation();
      if (event.key === ' ' && button.tagName === 'A') { event.preventDefault(); button.click(); }
      if (event.key === 'Escape') { event.preventDefault(); escapeMenu(button); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault(); moveFocus(button, event.key === 'ArrowDown' ? 1 : -1);
      }
    }, true);
    window.__okwLocale?.observe(refresh); api.observe(refresh); media.addEventListener('change', refresh);
  }
}
