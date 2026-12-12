import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';
import { patchOfficialMobileProviders } from '../src/officialMobileProviders.mjs';
import { mobileProvidersFixture as fixture, remove, sessionModel } from './testkit/officialMobileProviders.mjs';

function evaluated(patch, { name = 'fixture model', inPanel = true, connected = true, dialogOpen = false } = {}) {
  const page = { value: 'main' };
  const drop = vi.fn();
  const confirm = vi.fn(async () => true);
  const useConfirm = () => ({ isConfirmOpen: { value: dialogOpen }, confirm });
  const node = (tag, props, children) => ({ tag, props, children });
  const value = runInNewContext(`${patch}\n;[mobile.setup(),table.setup()]`, {
    useConfirm, node, page, pick: vi.fn(), main: {}, label: {}, val: {}, button: [], input: 'input', rows: { value: [0, 1] },
    read: (x) => x, text: (x) => x, t: (x) => x, drop, model: { model: name },
  });
  const event = { currentTarget: { closest: (selector) => inPanel && selector === '.providers-page', isConnected: connected } };
  return { sheet: value[0], table: value[1], page, drop, confirm, event };
}

describe('official mobile providers adapter', () => {
  it.each(['2.8.0', '2.8.1', '2.9.1'])('uses the native mobile providers tab in %s', (version) => {
    const patch = patchOfficialMobileProviders(fixture, version);
    expect(patch.patched).toBe(true);
    const { sheet, page } = evaluated(patch.text);
    expect(sheet.rows[0].props.class).toBe('srow');
    expect(sheet.rows[1].props.class).toBe('srow okw-mobile-providers-entry');
    sheet.rows[1].props.onClick();
    expect(page.value).toBe('providers');
  });

  it.each([
    [fixture, '2.8.2'],
    [fixture.replace('class:"srow back-row"', 'class:"unmatched"'), '2.8.0'],
    [fixture.replace(sessionModel, `${sessionModel},${sessionModel}`), '2.8.0'],
    [fixture.replace(remove, `x:{${remove}},y:{${remove}}`), '2.8.0'],
    [fixture.replace('const form=', 'const clone={__name:"MobileSettingsSheet"};const form='), '2.8.0'],
  ])('leaves unknown versions and missing/ambiguous structures unchanged (%#)', (source, version) => {
    expect(patchOfficialMobileProviders(source, version)).toEqual({ text: source, patched: false });
  });

  const patch = patchOfficialMobileProviders(fixture, '2.8.0').text;
  it('confirms the visible model before invoking the native draft removal once', async () => {
    const { table, event, confirm, drop } = evaluated(patch);
    confirm.mockResolvedValueOnce(false);
    await table.onClick(event);
    expect(drop).not.toHaveBeenCalled();
    expect(confirm).toHaveBeenCalledWith({ title: 'providers.removeModel', message: 'fixture model',
      confirmLabel: 'providers.removeModel', cancelLabel: 'common.cancel', variant: 'danger', initialFocus: 'cancel' });
    await table.onClick(event);
    expect(drop).toHaveBeenCalledExactlyOnceWith({ model: 'fixture model' });
  });

  it.each([{ inPanel: false }, { name: '' }])('keeps native desktop or blank draft removal immediate (%#)', async (options) => {
    const { table, event, confirm, drop } = evaluated(patch, options);
    await table.onClick(event);
    expect(confirm).not.toHaveBeenCalled();
    expect(drop).toHaveBeenCalledOnce();
  });

  it.each([{ dialogOpen: true }, { connected: false }])(
    'ignores duplicate dialog clicks and detached rows (%#)', async (options) => {
      const { table, event, drop } = evaluated(patch, options);
      await table.onClick(event);
      expect(drop).not.toHaveBeenCalled();
    },
  );
});
