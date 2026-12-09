(() => {
 if (document.getElementById('foldergate-chat')) return;
 const holder=document.createElement('div');holder.id='foldergate-chat';document.documentElement.append(holder);
 const ui=holder.attachShadow({mode:'closed'});
 ui.innerHTML='<style>:host{all:initial;position:fixed;bottom:18px;right:18px;z-index:2147483646;color:#172a46;font:14px/1.45 system-ui}button,input,select,textarea{font:inherit;box-sizing:border-box}button{border:1px solid #c8d7ec;background:#f0f5fc;color:#173252;border-radius:9px;padding:7px 11px;cursor:pointer}button:disabled{opacity:.55}.launch{background:#1e497b;color:white;float:right}section{background:white;box-shadow:0 12px 40px #18325435;border:1px solid #bbcee4;border-radius:15px;width:min(340px,88vw);padding:14px;margin-bottom:8px;max-height:70vh;overflow:auto}label{display:block;margin:7px 0}input,select,textarea{width:100%;padding:7px;border:1px solid #bbc8d5;border-radius:6px}pre{white-space:pre-wrap;max-height:115px;overflow:auto;background:#f4f7fa}p{margin:6px 0}small{color:#4d6175}</style><section hidden><b>FolderGate workspace</b><p><small>Every file request opens a desktop review.</small></p><p><button class="instructions">Add tool instructions</button> <button class="detect">Use AI request</button></p><label>Operation<select><option value="list_directory">Browse folder</option><option value="read_text_file">Read file</option><option value="write_text_file">Save proposed text</option></select></label><label>Workspace path<input placeholder="e.g. drafts/notes.md"></label><div class="writing" hidden><label>Proposed file contents<textarea rows="4"></textarea></label><button class="latest">Use latest reply</button></div><p><button class="run">Request approval</button> <button class="end">End session</button></p><small role="status"></small><pre></pre><button class="insert" disabled>Add result to chat draft</button></section><button class="launch">FolderGate</button>';
 const q=s=>ui.querySelector(s),section=q('section'),status=q('[role=status]'),op=q('select'),path=q('input'),text=q('textarea');
 let port,route=location.href,requestId=0,busy=false;
 function reset(){if(port){port.disconnect();port=null;}requestId++;busy=false;q('.run').disabled=false;q('.insert').disabled=true;q('pre').textContent='';text.value='';path.value='';status.textContent='Session ended.';}
 function syncRoute(){if(route!==location.href){reset();route=location.href;}}
 window.addEventListener('pagehide',reset);const routeTimer=setInterval(syncRoute,500);
 chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local'&&changes.allowedChatSites&&!['https://chatgpt.com','https://gemini.google.com','https://grok.com'].includes(location.origin)&&!(changes.allowedChatSites.newValue||[]).includes(location.origin)){
   reset();clearInterval(routeTimer);holder.remove();
  }
 });
 q('.launch').onclick=e=>{if(!e.isTrusted)return;syncRoute();section.hidden=!section.hidden;};
 chrome.runtime.onMessage.addListener(m=>{if(m?.type==='open-foldergate'){syncRoute();section.hidden=false;}});
 op.onchange=()=>q('.writing').hidden=op.value!=='write_text_file';
 q('.latest').onclick=e=>{
  if(!e.isTrusted)return;
  const selectors={'chatgpt.com':'[data-message-author-role="assistant"]','gemini.google.com':'model-response','grok.com':'[data-testid="assistant-message"],.message-bubble'};
  const selector=selectors[location.hostname];
  const replies=selector?[...document.querySelectorAll(selector)]:[];
  const last=replies.at(-1);
  const candidate=getSelection()?.toString() || (last?.querySelector('pre code')||last)?.innerText;
  if(!candidate){status.textContent='Select the proposed text in the conversation, then choose Use latest reply.';return;}
  text.value=candidate;status.textContent='Review the proposed contents before requesting approval.';
 };
 q('.end').onclick=e=>{if(e.isTrusted)reset();};
 q('.run').onclick=e=>{
  if(!e.isTrusted||busy)return;syncRoute();const here=route;
  const name=op.value, file=path.value.trim();
  if(name!=='list_directory'&&!file){status.textContent='Enter a workspace-relative filename.';return;}
  const args=name==='list_directory'?(file?{directory:file}:{}):name==='read_text_file'?{name:file}:{name:file,text:text.value};
  if(!port){
   const channel=chrome.runtime.connect({name:'foldergate-chat'});port=channel;
   channel.onDisconnect.addListener(()=>{const msg=chrome.runtime.lastError?.message;if(port!==channel)return;port=null;busy=false;q('.run').disabled=false;status.textContent=msg||'Disconnected. Click Request approval to reconnect.';});
   channel.onMessage.addListener(m=>{if(port!==channel||m.id!==requestId||here!==location.href)return;busy=false;q('.run').disabled=false;status.textContent=m.error||'Desktop approved. Review the result before sharing.';q('pre').textContent=m.text||'';q('.insert').disabled=!!m.error;});
  }
  busy=true;q('.run').disabled=true;q('.insert').disabled=true;q('pre').textContent='';status.textContent='Waiting for desktop approval…';
  port.postMessage({id:++requestId,name,arguments:args});
 };
 function insertDraft(value){
  const inputs=[...document.querySelectorAll('textarea:not([readonly]):not([disabled]),[contenteditable="true"]')].filter(el=>el.getClientRects().length&&el.offsetHeight>0);
  if(inputs.length!==1){status.textContent='Click the chat editor, then try again. The result is also available above.';return;}
  const el=inputs[0];el.focus();
  if(el instanceof HTMLTextAreaElement)el.setSelectionRange(el.value.length,el.value.length);
  else{const r=document.createRange();r.selectNodeContents(el);r.collapse(false);const s=getSelection();s.removeAllRanges();s.addRange(r);}
  status.textContent=document.execCommand('insertText',false,'\n'+value)?'Added to the chat draft. Review and send.':'This editor could not accept the result.';
 };
 q('.insert').onclick=e=>{if(!e.isTrusted)return;syncRoute();if(!q('.insert').disabled)insertDraft(q('pre').textContent);};
 q('.instructions').onclick=e=>{if(e.isTrusted)insertDraft('When you need a workspace file, return one JSON code block with name and arguments. Tools: list_directory with optional directory, read_text_file with name, write_text_file with name and complete text. Use workspace-relative paths. Wait for the approved result.');};
 q('.detect').onclick=e=>{
  if(!e.isTrusted)return;
  const blocks=[...document.querySelectorAll('pre code,pre')].filter(n=>n.getClientRects().length);
  for(const block of blocks.reverse().slice(0,12)){
   try{
    const req=JSON.parse(block.textContent);
    if(!['list_directory','read_text_file','write_text_file'].includes(req.name)||!req.arguments)continue;
    op.value=req.name;op.onchange();path.value=String(req.arguments.name??req.arguments.directory??'');text.value=String(req.arguments.text??'');
    status.textContent='AI request loaded. Check the path and contents, then request approval.';return;
   }catch{}
  }
  status.textContent='No matching tool request found. Use the operation menu or add tool instructions to the chat.';
 };
})();
