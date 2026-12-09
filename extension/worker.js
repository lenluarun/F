importScripts('sites.js');
const sites=builtInSites;
let updating=Promise.resolve();
chrome.runtime.onMessage.addListener((m,sender,reply)=>{
 if(m?.type!=='change-allowed-site'||sender.url?.split('#')[0]!==chrome.runtime.getURL('sites.html'))return;
 updating=updating.then(async()=>{
  const origin=chatOrigin(m.origin);
  const {allowedChatSites=[]}=await chrome.storage.local.get('allowedChatSites');
  const next=new Set(allowedChatSites);
  if(m.allow===true)next.add(origin);else next.delete(origin);
  await chrome.storage.local.set({allowedChatSites:[...next].sort()});
 }).then(()=>reply({ok:true}),()=>reply({ok:false}));
 return true;
});
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({id:'review',title:'Review selection with FolderGate',contexts:['selection'],documentUrlPatterns:sites.map(s=>s+'/*')});
});
async function openPanel(tab, selected) {
  let url;
  try { url=new URL(tab.url); } catch {}
  const supported=url && sites.includes(url.origin);
  if(supported && selected===undefined) {
    try {
      const result=await chrome.scripting.executeScript({target:{tabId:tab.id},func:()=>window.getSelection().toString().slice(0,100000)});
      selected=result[0]?.result;
    } catch {}
  }
  const key=crypto.randomUUID();
  await chrome.storage.session.set({[key]:{tabId:supported?tab.id:null,url:supported?url.href:null,selected:(selected||'').slice(0,100000)}});
  try {await chrome.tabs.create({url:chrome.runtime.getURL('panel.html')+'#'+key});}
  catch(error){await chrome.storage.session.remove(key);throw error;}
}
chrome.action.onClicked.addListener(async tab=>{
 let origin;
 try{origin=chatOrigin(tab.url);}catch{}
 if(origin){
  if(!await allowedSite(origin)){await chrome.tabs.create({url:chrome.runtime.getURL('sites.html')+'#'+encodeURIComponent(origin)});return;}
  try{
   await chrome.scripting.executeScript({target:{tabId:tab.id},files:['chat.js']});
   await chrome.tabs.sendMessage(tab.id,{type:'open-foldergate'});return;
  }catch{}
 }
 await openPanel(tab);
});
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId==='review')openPanel(tab,info.selectionText);});

chrome.runtime.onConnect.addListener(client=>{
 if(client.name!=='foldergate-chat' || !client.sender?.tab || client.sender.frameId!==0 || !client.sender.origin?.startsWith('https://'))return;
 let native,ready=false,awaiting,seq=0;
 function finish(error,text){if(!awaiting)return;const id=awaiting.id;awaiting=null;client.postMessage({id,error,text});}
 function send(){native.postMessage({jsonrpc:'2.0',method:'tools/call',id:++seq,params:{name:awaiting.name,arguments:awaiting.arguments}});}
 const origin=client.sender.origin;
 const revoke=(changes,area)=>{if(area==='local'&&changes.allowedChatSites&&!sites.includes(origin)&&!(changes.allowedChatSites.newValue||[]).includes(origin)){client.disconnect();cleanup();}};
 function cleanup(){awaiting=null;native?.disconnect();chrome.storage.onChanged.removeListener(revoke);}
 chrome.storage.onChanged.addListener(revoke);client.onDisconnect.addListener(cleanup);
 client.onMessage.addListener(async m=>{
  if(!await allowedSite(origin)){client.disconnect();cleanup();return;}
  if(awaiting||!['list_directory','read_text_file','write_text_file'].includes(m.name))return;
  awaiting=m;
  if(ready){send();return;}
  native=chrome.runtime.connectNative('com.lenlu.foldergate');
  native.onDisconnect.addListener(()=>{const reason=chrome.runtime.lastError?.message;native=null;ready=false;finish(reason||'Native host disconnected.');});
  native.onMessage.addListener(r=>{
   if(r.error){finish(r.error.message);return;}
   if(!ready){ready=true;native.postMessage({jsonrpc:'2.0',method:'notifications/initialized'});send();return;}
   const text=r.result?.content?.[0]?.text??'';finish(r.result?.isError?text:null,r.result?.isError?'':text);
  });
  native.postMessage({jsonrpc:'2.0',id:++seq,method:'initialize',params:{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'FolderGate in-chat',version:'1.2.0'}}});
 });
});
