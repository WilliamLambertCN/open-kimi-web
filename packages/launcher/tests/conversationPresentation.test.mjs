import { describe, expect, it } from 'vitest';
import { addMobilePresentation } from '../src/officialPresentation.mjs';
import { officialWebCapabilities } from '../src/officialWebCapabilities.mjs';
import { legacyPaging, nativeArchiveDelete, ordinalTurns } from './testkit/officialWebCapabilities.mjs';

const html = '<html><head><script type="module" src="/assets/index.js"></script></head></html>';
const prefix = '/__open-kimi-mobile/';
const inject = (bundle) => addMobilePresentation(html, { capabilities: officialWebCapabilities(bundle) });

describe('conversation presentation resource boundary', () => {
  it.each([ordinalTurns, ordinalTurns.replace('/turns`', '/${page?.debugContext===!0?"debug-turns":"turns"}`')])(
    'selects modern metadata from the actual turns contract alongside a separate legacy client %#', (bundle) => {
      const capabilities = officialWebCapabilities(bundle + legacyPaging);
      expect(capabilities).toMatchObject({ ordinalTurns: true, transcriptPaging: false });
      const text = inject(bundle + legacyPaging);
      expect(text).toContain(prefix + 'conversationMetadata.js');
      expect(text).not.toContain(prefix + 'mobileConversationTocMetadata.js');
      expect(text).not.toContain(prefix + 'foldingDefaults.js');
      expect(text.indexOf('conversationMetadata.js')).toBeLessThan(text.indexOf('mobileConversationToc.js'));
      expect(text.indexOf('mobileConversationToc.js')).toBeLessThan(text.indexOf('<script type="module"'));
    });
  it('leaves verified native archive actions alone without mistaking the old danger-soft buttons for them', () => {
    expect(inject(nativeArchiveDelete)).not.toContain(prefix + 'archivedSessionDelete.js');
    expect(inject(nativeArchiveDelete.replace('variant:"danger"', 'variant:"danger-soft"')))
      .toContain(prefix + 'archivedSessionDelete.js');
  });
  it.each(['', legacyPaging, ordinalTurns.replace('before_ordinal:', 'new_cursor:')])('keeps legacy resources %#', (bundle) => {
    const text = inject(bundle);
    expect(text).not.toContain(prefix + 'conversationMetadata.js');
    expect(text).toContain(prefix + 'mobileConversationTocMetadata.js');
    expect(text).toContain(prefix + 'foldingDefaults.js');
  });
});
