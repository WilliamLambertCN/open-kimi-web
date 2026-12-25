export const ordinalTurns = 'api.get(`/sessions/${encodeURIComponent(sid)}/agents/${encodeURIComponent(id)}/turns`,' +
  '{before_ordinal:page?.beforeOrdinal,page_size:page?.pageSize});';
export const legacyPaging = 'api.get(`/sessions/${encodeURIComponent(sid)}/transcript`,' +
  '{agent_id:page.agentId,before_turn:page.beforeTurn,after_turn:page.afterTurn,page_size:page.pageSize});' +
  'const value={pageSize:10,fetchPage:next=>api.getSessionTranscript(sid,{...next,agentId:main})};';
export const builtInSideScroll = '({__name:"SideChatPanel",setup(){' +
  'const{scroller:body,showJump:show,onScroll:scroll,pinScroll:pin,jumpToBottom:jump}=follow(id);' +
  'return el("div",{class:"sc-body",onScrollPassive:scroll});}});';
export const modernSideScroll = '({__name:"SideChatPanel",setup(){' +
  'const scroll=useScroll(),body=scroll.scroller,show=scroll.showJump,handle=scroll.onScroll;' +
  'return el("div",{class:"sc-body",onScrollPassive:handle});}});';
export const nativeArchiveDelete = 'render("div",{class:"archive-row"},[' +
  'button({variant:"danger",title:t("admin.deleteReady")},()=>[icon({name:"trash",size:14}),t("admin.delete")])]);';
