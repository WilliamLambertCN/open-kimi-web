const outside = 'else{try{const file=await api.readHostFileContent(target.path);if(seq!==latest)return;' +
  'normalized.value=null,state.value={path:target.path,content:file.content,encoding:file.encoding}}' +
  'catch(err){state.value=err.message||t("filePreview.errors.notFound")||t("filePreview.errors.loadFailed")}return}';
const read = 'try{const file=await api.readFileContent(resolve(result.path));if(seq!==latest)return;' +
  'file?(state.value={...file,path:file.path||result.path},loaded.value+=1):t("filePreview.errors.loadFailed")}' +
  'catch(err){state.value=err.message}';
const render = 'function render(kind,e){return kind.value==="image"?"image":kind.value==="text"?' +
  '(block(),el("div",style,[child(code,{value:1},null,8,["line-numbers","wrap"])])):' +
  '(block(),el("div",style,[child("span",t("filePreview.binaryNoPreview",{mime:e.file.mime}))]))}';
export const workspaceVideoFixture = `const filePreview={__name:"FilePreview"};async function preview(target,inside){` +
  `if(inside){}${outside}const result=target;${read}}${render}`;
