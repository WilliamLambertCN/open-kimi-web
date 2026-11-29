import { describe, expect, it } from 'vitest';
import { patchMobileSessionIds } from '../src/officialMobileSessionIds.mjs';

const row = (item, kind) => `el("div",{key:${item}.id,class:cls(["${kind}",{cur:${item}.id===props.activeId}]),` +
  `onClick:()=>open(${item}.id)},children)`;
const grouped = row('session', 'srow');
const flat = row('$flat', 'srow srow-flat');
const source = `({__name:"MobileSwitcherSheet",render:()=>[${grouped},${flat}]})`;

describe('official mobile session row identities', () => {
  it.each(['2.8.0', '2.8.1'])('exposes each row’s own key in both views on %s', (version) => {
    const patched = patchMobileSessionIds(source, version);
    expect(patched).toBe(source.replaceAll(/key:([\w$]+\.id),/g, 'key:$1,"data-okw-session-id":$1,'));
    expect(patchMobileSessionIds(patched, version)).toBe(patched);
  });
  it.each([source.replace(flat, ''), source + grouped, source.replace(flat, grouped), source.replace('MobileSwitcherSheet', 'X'),
    source.replace('cur:session.id', 'cur:other.id')])('leaves incomplete or ambiguous contracts unchanged', (bundle) => {
    expect(patchMobileSessionIds(bundle, '2.8.0')).toBe(bundle);
  });
  it('leaves unverified versions untouched', () => {
    expect(patchMobileSessionIds(source, 'unknown')).toBe(source);
  });
});
