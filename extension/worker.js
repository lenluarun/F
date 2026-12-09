const sites = ['https://chatgpt.com','https://gemini.google.com','https://grok.com'];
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
chrome.action.onClicked.addListener(tab=>openPanel(tab));
chrome.contextMenus.onClicked.addListener((info,tab)=>{if(info.menuItemId==='review')openPanel(tab,info.selectionText);});
