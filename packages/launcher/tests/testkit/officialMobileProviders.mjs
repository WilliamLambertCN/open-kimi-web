export const sessionModel = `node("button",{type:"button",class:"srow",onClick:pick},[
  node("span",main,[node("span",label,text(read(t)("status.statusModel")),1),node("span",val,"Fixture")]),
  button[1]||(button[1]=node("span",{class:"chev"},"›",-1))])`.replace(/\n +/g, '');
export const remove = 'label:read(t)("providers.removeModel"),tooltip:read(t)("providers.removeModel"),' +
  'disabled:rows.value.length<=1,onClick:e=>drop(model)';
const fields = ['Id', 'Context', 'Name'].map((kind) => `node(read(input),{modelValue:model.value,` +
  `"onUpdate:modelValue":e=>model.value=e,placeholder:read(t)("providers.model${kind}Placeholder"),` +
  'disabled:false},null,8,["modelValue","onUpdate:modelValue","placeholder","disabled"])');
export const mobileProvidersFixture = `const mobile={__name:"MobileSettingsSheet",setup(){
  const {isConfirmOpen:opened}=useConfirm();
  return {title:page.value==="providers"?read(t)("settings.tabs.providers"):"Settings",
  back:{class:"srow back-row"},body:{class:"providers-page"},rows:[${sessionModel}]}}};
const table={__name:"ProviderModelTable",setup(){return {${remove},fields:[${fields.join(',')}]}}};
const form={__name:"ProviderForm"};const other={__name:"OnboardingLoginStep"};`;
