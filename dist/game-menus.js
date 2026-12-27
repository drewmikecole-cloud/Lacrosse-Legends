'use strict';

const GameMenus=(()=>{
 const dialog=document.getElementById('game-menu');
 const heading=dialog.querySelector('h2');
 const content=dialog.querySelector('.game-menu-content');
 const proxies=new WeakMap();
 const swatches=[
  '#102234','#304662','#5f7587','#a4b6b8','#f5f5ef','#e8d4ab',
  '#842b3b','#ba3b47','#ec6c4e','#ec943f','#f7c657','#b0915b',
  '#25583e','#428755','#74b854','#95d3b3','#3ca7a7','#3195d0',
  '#214893','#5a5caa','#793789','#b777ac','#ef8fab','#693b2f'
 ];
 let resolveConfirmation=null;

 function button(label,action,variant='quiet'){
  const item=document.createElement('button');
  item.type='button';item.className=variant;item.textContent=label;
  if(action)item.addEventListener('click',action);
  return item;
 }
 function open(title){
  heading.textContent=title;
  content.replaceChildren();
  dialog.showModal();
 }
 dialog.addEventListener('close',()=>{
  const resolve=resolveConfirmation;
  resolveConfirmation=null;
  resolve?.(dialog.returnValue==='accept');
 });
 function ask(message,label,{title=label,details=[],canAccept=true}={}){
  if(dialog.open)return Promise.resolve(false);
  return new Promise(resolve=>{
   resolveConfirmation=resolve;
   dialog.returnValue='';
   open(title);
   const copy=document.createElement('p');
   copy.textContent=message;
   const actions=document.createElement('div');
   actions.className='game-menu-actions';
   const cancel=button('Cancel',()=>dialog.close());
   const accept=button(label,()=>dialog.close('accept'),'primary');
   accept.disabled=!canAccept;
   actions.append(cancel,accept);
   content.append(copy);
   if(details.length){
    const list=document.createElement('dl');
    list.className='game-menu-details';
    for(const [term,description] of details){
     const name=document.createElement('dt'),value=document.createElement('dd');
     name.textContent=term;value.textContent=description;list.append(name,value);
    }
    content.append(list);
   }
   content.append(actions);cancel.focus();
  });
 }

 function choose(title,choices,onPick){
  if(dialog.open)return;
  open(title);
  const items=document.createElement('div');items.className='game-menu-choices';
  for(const choice of choices)items.append(button(choice.label,()=>{dialog.close();onPick(choice.value);}));
  content.append(items);items.firstElementChild?.focus();
 }

 function editForm(title,markup,onSave,onComplete){
  if(dialog.open)return;
  open(title);
  const form=document.createElement('form');
  form.innerHTML=markup+'<p class="game-menu-error" role="status"></p>';
  const actions=document.createElement('div');
  actions.className='game-menu-actions';
  const apply=button('Save',null,'primary');
  apply.type='submit';
  actions.append(button('Cancel',()=>dialog.close()),apply);
  form.append(actions);
  form.addEventListener('submit',event=>{
   event.preventDefault();
   const error=onSave(form.elements);
   if(error){form.querySelector('.game-menu-error').textContent=error;return;}
   dialog.close();
   onComplete();
  });
  content.append(form);
  form.querySelector('input')?.focus();
 }

 function labelFor(control){
  if(control.getAttribute('aria-label'))return control.getAttribute('aria-label');
  const label=control.labels?.[0];
  if(!label)return control.tagName==='SELECT'?'Choose option':'Choose color';
  const copy=label.cloneNode(true);
  copy.querySelectorAll('select,input,button').forEach(node=>node.remove());
  return copy.textContent.trim()||'Choose option';
 }
 function sync(control,trigger){
  trigger.disabled=control.disabled;
  const value=control.value;
  if(control.tagName==='SELECT'){
   trigger.textContent=control.selectedOptions[0]?.textContent||'Choose option';
  }else{
   trigger.style.setProperty('--swatch',value);
   trigger.textContent=value.toUpperCase();
  }
  trigger.setAttribute('aria-label',labelFor(control)+': '+trigger.textContent);
 }
 function pick(control,trigger){
  if(dialog.open||control.disabled)return;
  dialog.returnValue='';
  open(labelFor(control));
  function commit(value){
   dialog.close();
   if(value===control.value)return;
   control.value=value;
   sync(control,trigger);
   control.dispatchEvent(new Event('change',{bubbles:true}));
  }
  if(control.tagName==='SELECT'){
   const choices=document.createElement('div');
   choices.className='game-menu-choices';
   let selected;
   for(const option of control.options){
    const item=button(option.textContent,()=>commit(option.value));
    item.disabled=option.disabled||!!option.closest('optgroup')?.disabled;
    item.setAttribute('aria-pressed',String(option.selected));
    choices.append(item);
    if(option.selected&&!item.disabled)selected=item;
   }
   content.append(choices);
   (selected||choices.querySelector('button:not(:disabled)'))?.focus();
  }else{
   const palette=document.createElement('div');
   palette.className='game-menu-palette';
   for(const hex of swatches){
    const swatch=button(hex,()=>commit(hex));
    swatch.style.setProperty('--swatch',hex);
    swatch.setAttribute('aria-pressed',String(hex===control.value));
    palette.append(swatch);
   }
   const form=document.createElement('form');
   form.noValidate=true;form.className='game-menu-color-form';
   const label=document.createElement('label');
   label.textContent='Custom hex color';
   const input=document.createElement('input');
   input.type='text';input.autocomplete='off';input.spellcheck=false;
   input.maxLength=7;input.value=control.value;
   label.append(input);
   const error=document.createElement('p');
   error.className='game-menu-error';error.setAttribute('role','status');
   const apply=button('Apply',null,'primary');
   apply.type='submit';
   form.append(label,apply);
   form.addEventListener('submit',event=>{
    event.preventDefault();
    const value=input.value.trim().replace(/^#/,'');
    if(!/^[0-9a-f]{6}$/i.test(value)){
     error.textContent='Enter six hex digits, such as 72CFC4.';input.focus();return;
    }
    commit('#'+value.toLowerCase());
   });
   content.append(palette,form,error);
  }
 }
 function enhance(root){
  for(const control of root.querySelectorAll('select,input[type="color"]')){
   if(proxies.has(control))continue;
   const trigger=button('',()=>pick(control,trigger),'quiet game-picker');
   if(control.type==='color')trigger.classList.add('game-color-picker');
   trigger.setAttribute('aria-haspopup','dialog');
   control.hidden=true;
   control.after(trigger);
   proxies.set(control,trigger);
   sync(control,trigger);
  }
 }
 function start(){
  for(const root of [document.getElementById('franchise-panel'),document.getElementById('desk')]){
   enhance(root);
   new MutationObserver(()=>enhance(root)).observe(root,{childList:true,subtree:true});
  }
 }
 function focus(control){
  if(!control)return;
  enhance(control.parentElement);
  (proxies.get(control)||control).focus();
 }
 return {ask,choose,editForm,start,focus};
})();
