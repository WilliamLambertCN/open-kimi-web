import { describe, expect, it } from 'vitest';
import { patchOfficialStreaming } from '../src/officialStreaming.mjs';
import { legacyStreaming, markdown, nativeStreaming } from './testkit/officialStreaming.mjs';

describe('official streaming presentation', () => {
  it('disables only chat Markdown smoothing and preserves the surrounding behavior', async () => {
    const result = patchOfficialStreaming(legacyStreaming);
    expect(result.patched).toBe(true);
    expect(result.text).toContain('okwHeld');
    const encoded = Buffer.from(result.text + '\nexport const render=component.setup()').toString('base64');
    const module = await import(`data:text/javascript;base64,${encoded}`);
    expect(module.render({ streaming: true }, { value: false }, { value: true })).toEqual({
      mode: 'chat', other: true, final: false, 'show-tooltips': false, 'smooth-streaming': false, 'batch-rendering': true,
    });
    expect(module.render({ streaming: false }, { value: true }, { value: false }).final).toBe(true);
  });
  it('allows identifiers to change without binding to a bundle filename or minified variable', () => {
    const source = legacyStreaming.replaceAll('props', '$props').replaceAll('final.value', '$finish.value');
    expect(patchOfficialStreaming(source).patched).toBe(true);
  });
  it.each([nativeStreaming, legacyStreaming + ';const list={class:"transcript-list"};', markdown,
    legacyStreaming.replace('__name:"ActivityRun"', '__name:"Other"'),
    legacyStreaming.replace('mode:"chat"', 'mode:"other"'), legacyStreaming.replace('props.streaming,', 'props.value,'),
    legacyStreaming + legacyStreaming])('preserves modern, incomplete or ambiguous rendering %#', (source) => {
    expect(patchOfficialStreaming(source)).toEqual({ patched: false, text: source });
  });
});
