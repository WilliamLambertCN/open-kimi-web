const id = '[\\w$]+';
const session = '`/sessions/\\$\\{encodeURIComponent\\(' + id + '\\)\\}';
const turnsPath = `(?:turns|\\$\\{${id}\\?\\.debugContext===!0\\?"debug-turns":"turns"\\})`;
const turns = new RegExp(session + `/agents/\\$\\{encodeURIComponent\\(${id}\\)\\}/${turnsPath}\u0060,` +
  `\\{before_ordinal:${id}\\?\\.beforeOrdinal,page_size:${id}\\?\\.pageSize\\}`);
const transcript = new RegExp(session + '/transcript`,' +
  `\\{agent_id:${id}\\.agentId,before_turn:${id}\\.beforeTurn,after_turn:${id}\\.afterTurn,page_size:${id}\\.pageSize\\}`);
const recentPage = /\bpageSize:10,fetchPage:[\w$]+=>[\w$.]+\.getSessionTranscript\(/;
const nativeArchiveDelete = /class:"archive-row".{0,1200}?variant:"danger",.{0,160}?name:"trash",.{0,180}?"admin\.delete"/;
const scrollingHook = new RegExp(`\\{scroller:${id},showJump:${id},onScroll:${id},pinScroll:${id},jumpToBottom:${id}\\}=`);
const scrollingRef = new RegExp(`(${id})\\.scroller,${id}=\\1\\.showJump,${id}=\\1\\.onScroll;`);

export function componentRegion(source, name) {
  const marker = `__name:"${name}"`;
  const start = source.indexOf(marker);
  if (start < 0 || source.lastIndexOf(marker) !== start) return '';
  const end = source.indexOf('__name:"', start + marker.length);
  return source.slice(start, end < 0 ? source.length : end);
}

function nativeSideScroll(source) {
  const side = componentRegion(source, 'SideChatPanel');
  return side.includes('onScrollPassive:') && (scrollingHook.test(side) || scrollingRef.test(side));
}

export function officialWebCapabilities(source) {
  const ordinalTurns = turns.test(source);
  return {
    ordinalTurns,
    transcriptPaging: !ordinalTurns && transcript.test(source) && recentPage.test(source),
    nativeSideScroll: nativeSideScroll(source),
    nativeArchiveDelete: nativeArchiveDelete.test(source),
  };
}
