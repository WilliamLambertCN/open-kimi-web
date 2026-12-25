import { patchActivityFolding } from './officialActivityFolding.mjs';
import { componentRegion } from './officialWebCapabilities.mjs';

const identifier = '[\\w$]+';
const markdown = new RegExp(
  `mode:"chat",(?:(?!\\}\\),null,8,\\[).){0,1500}?final:${identifier}\\.value,` +
  `"show-tooltips":!1,"smooth-streaming":${identifier}\\.streaming,"batch-rendering":${identifier}\\.value`, 'g');

export function patchOfficialStreaming(source) {
  const unchanged = { text: source, patched: false };
  const renderer = componentRegion(source, 'Markdown');
  const conversation = componentRegion(source, 'ConversationPane');
  if (!conversation.includes('"panes chat-scroll",{"is-following":') ||
      !conversation.includes('"session-settling":') || source.includes('class:"transcript-list"')) return unchanged;
  if (renderer.includes('.closest(".markdown-code-preview")||') || [...renderer.matchAll(markdown)].length !== 1) {
    return unchanged;
  }
  const folded = patchActivityFolding(source);
  if (folded === source) return unchanged;
  return { text: folded.replace(renderer, () => renderer.replace(markdown, (match) =>
    match.replace(/"smooth-streaming":[\w$]+\.streaming/, '"smooth-streaming":!1'))), patched: true };
}
