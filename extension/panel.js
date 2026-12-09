'use strict';
const $=id=>document.getElementById(id);
let context={},port,sequence=0,pending=new Map(),connected=false,running=false,approved=false;
const guidance='For a local FolderGate file request, reply with one JSON object containing name and arguments. Supported tools: {"name":"list_directory","arguments":{}}, {"name":"read_text_file","arguments":{"name":"notes.md"}}, {"name":"write_text_file","arguments":{"name":"notes.md","text":"complete replacement text"}}. Use a single .txt, .md or .csv filename in the approved directory. The desktop user reviews each request. Wait for the user to return the result.';
function status(text){$('status').textContent=text;}
function buttons(){ $('send').disabled=running;$('request').readOnly=running;$('copy').disabled=!approved;$('insert').disabled=!approved||!context.tabId; }
function rpc(method,params){
  return new Promise((resolve,reject)=>{
    const id=++sequence;
    pending.set(id,{resolve,reject});
    try{port.postMessage({jsonrpc:'2.0',id,method,params});}
    catch(e){pending.delete(id);reject(e);}
  });
}
async function connect(){
  if(connected)return;
  port=chrome.runtime.connectNative('com.lenlu.foldergate');
  port.onMessage.addListener(m=>{
    const waiter=pending.get(m.id);if(!waiter)return;
    pending.delete(m.id);
    if(m.error)waiter.reject(Error(m.error.message));else waiter.resolve(m.result);
  });
  port.onDisconnect.addListener(()=>{
    const reason=chrome.runtime.lastError?.message||'Session ended.';
    for(const waiter of pending.values())waiter.reject(Error(reason));
    pending.clear();connected=false;port=null;
  });
  const reply=await rpc('initialize',{protocolVersion:'2025-11-25',capabilities:{},clientInfo:{name:'FolderGate Web AI',version:'1.1.0'}});
  if(!reply.capabilities?.tools)throw Error('Host did not advertise tool support.');
  port.postMessage({jsonrpc:'2.0',method:'notifications/initialized'});
  connected=true;
}
function parse(text){
  const clean=text.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');
  const r=JSON.parse(clean);
  if(!['list_directory','read_text_file','write_text_file'].includes(r.name)||!r.arguments||Array.isArray(r.arguments)||typeof r.arguments!=='object')throw Error('Use a supported tool name and arguments object.');
  return {name:r.name,arguments:r.arguments};
}
$('send').onclick=async()=>{
  approved=false;running=true;$('result').value='';buttons();
  try{
    const request=parse($('request').value);
    status('Waiting for FolderGate on your desktop…');await connect();
    const r=await rpc('tools/call',request);
    if(r.isError)throw Error(r.content[0].text);
    $('result').value=JSON.stringify({tool:request.name,content:r.content},null,2);
    approved=true;status('Desktop approved. Review the result before sharing it with the chat.');
  }catch(e){status(e.message);}
  finally{running=false;buttons();}
};
$('disconnect').onclick=()=>{port?.disconnect();connected=false;approved=false;$('result').value='';buttons();status('Session ended. The next request opens a new folder picker.');};
async function copy(text){try{await navigator.clipboard.writeText(text);status('Copied to clipboard.');}catch{status('Clipboard unavailable. Select and copy the text manually.');}}
$('guide').onclick=()=>copy(guidance);
$('copy').onclick=()=>copy($('result').value);
$('insert').onclick=async()=>{
  try{
    const tab=await chrome.tabs.get(context.tabId);
    if(tab.url!==context.url)throw Error('The original conversation has changed. Use Copy result to share manually.');
    const result=await chrome.scripting.executeScript({target:{tabId:context.tabId},func:(text,original)=>{
      if(location.href!==original)return false;
      const options=[...document.querySelectorAll('textarea:not([readonly]):not([disabled]),[contenteditable="true"]')].filter(el=>el.getClientRects().length && el.offsetHeight>0);
      if(options.length!==1)return false;
      const el=options[0];el.focus();
      if(el instanceof HTMLTextAreaElement){el.setSelectionRange(el.value.length,el.value.length);}
      else{const r=document.createRange();r.selectNodeContents(el);r.collapse(false);const s=window.getSelection();s.removeAllRanges();s.addRange(r);}
      return document.execCommand('insertText',false,'\n'+text);
    },args:[$('result').value,context.url]});
    if(!result[0]?.result)throw Error('The chat editor could not be identified. Use Copy result and paste into your chat.');
    await chrome.tabs.update(context.tabId,{active:true});status('Inserted in the chat draft. Review it before sending.');
  }catch(e){status(e.message);}
};
(async()=>{
  const key=location.hash.slice(1);
  if(key){context=(await chrome.storage.session.get(key))[key]||{};await chrome.storage.session.remove(key);}
  $('origin').textContent=context.url?'Source conversation · '+new URL(context.url).hostname:'Manual request · paste a tool request or copy the result to your AI chat.';
  $('request').value=context.selected||JSON.stringify({name:'list_directory',arguments:{}},null,2);
  buttons();
})();
