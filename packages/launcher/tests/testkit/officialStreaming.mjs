export const markdown = 'const component={__name:"Markdown",setup(){' +
  'function render(props,final,batch){return {mode:"chat",other:true,final:final.value,' +
  '"show-tooltips":!1,"smooth-streaming":props.streaming,"batch-rendering":batch.value}}return render;}};';
const activity = '({__name:"ActivityRun",setup(){' +
  'const{activityRunFolding:fold}=settings(),' +
  'open=computed(()=>props.forceOpen||!fold.value||expanded.value),shown=ref(open.value);' +
  'watch(state,(next,old,cleanup)=>{if(next==="running")return;old==="running"&&(expanded.value=!1,finish())});' +
  'watch(fold,()=>{expanded.value=state.value==="running"});' +
  'function click(){if(props.forceOpen||(expanded.value=!expanded.value,props.streaming))return;}' +
  'return {open,click,head:{ref_key:"headEl",ref:el,class:["ar-head"]}}}}, {__name:"Next"});';
const conversation = 'const pane={__name:"ConversationPane",render(){return ["panes chat-scroll",' +
  '{"is-following":following.value,"session-settling":settling.value}];}};';
export const legacyStreaming = markdown + activity + conversation;
export const nativeStreaming = legacyStreaming.replace('return render;',
  'node.closest(".markdown-code-preview")||enhance();return render;');
