'use strict';
const input=document.querySelector('#url'),list=document.querySelector('#sites'),msg=document.querySelector('#message');
try{if(location.hash)input.value=chatOrigin(decodeURIComponent(location.hash.slice(1)));}catch{}
async function render(){
 const {allowedChatSites=[]}=await chrome.storage.local.get('allowedChatSites');
 list.replaceChildren();
 for(const origin of allowedChatSites){
  const li=document.createElement('li'),remove=document.createElement('button');
  li.append(origin+' ');remove.textContent='Remove';
  remove.onclick=async()=>{await chrome.runtime.sendMessage({type:'change-allowed-site',origin,allow:false});msg.textContent='Site removed.';};
  li.append(remove);list.append(li);
 }
 if(!allowedChatSites.length)list.textContent='No additional sites allowed.';
}
document.querySelector('#form').onsubmit=async e=>{
 e.preventDefault();
 try{
  const origin=chatOrigin(input.value);
  if(builtInSites.includes(origin)){msg.textContent='This site is already included.';return;}
  const reply=await chrome.runtime.sendMessage({type:'change-allowed-site',origin,allow:true});
  if(!reply?.ok)throw Error('Could not update site access.');
  msg.textContent=origin+' allowed. Return to that chat and click the FolderGate toolbar icon.';
 }catch(err){msg.textContent=err.message;}
};
chrome.storage.onChanged.addListener((changes,area)=>{if(area==='local'&&changes.allowedChatSites)render();});render();
