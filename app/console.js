'use strict';
(()=>{
const id=s=>document.getElementById(s);
let secret=sessionStorage.getItem('foldergate-link')||'';
if(location.hash.length>20 && id('operation')){secret=location.hash.slice(1);sessionStorage.setItem('foldergate-link',secret);history.replaceState(null,'',location.pathname);}
async function api(route,data){
 const headers={'X-FolderGate':'dashboard'};
 if(secret)headers.Authorization='Bearer '+secret;
 if(data!==undefined)headers['Content-Type']='application/json';
 const r=await fetch('/api/'+route,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:JSON.stringify(data)});
 if(!r.ok)throw Error((await r.text()).slice(0,180)||'Host unavailable.');
 return r.json();
}
if(id('operation')){
 const op=id('operation'),state=id('state'),result=id('result');
 op.onchange=()=>id('draftLabel').hidden=op.value!=='write_text_file';
 id('submit').onclick=async()=>{
  const path=id('path').value.trim();
  const args=op.value==='list_directory'?(path?{directory:path}:{}):{name:path};
  if(op.value==='write_text_file')args.text=id('draft').value;
  id('submit').disabled=true;state.textContent='Waiting for desktop approval…';result.textContent='';
  try{const r=await api('tool',{name:op.value,arguments:args});state.textContent=r.isError?'Request declined or unavailable.':'Approved';result.textContent=r.content[0].text;}
  catch(e){state.textContent=e.message;}finally{id('submit').disabled=false;}
 };
 id('end').onclick=async()=>{try{await api('disconnect',{});sessionStorage.removeItem('foldergate-link');secret='';result.textContent='';id('draft').value='';id('path').value='';state.textContent='Session ended.';}catch(e){state.textContent=e.message;}};
 return;
}
const notes=id('hostNotice');
async function refresh(){
 try{
  const s=await api('status');id('hostStatus').textContent='Host online';id('endpoint').textContent=s.address;id('lanStatus').textContent=s.lanActive?'Sharing via HTTPS':'Private · off';
  const logs=await api('logs');id('hostLog').replaceChildren(...logs.filter(Boolean).reverse().map(line=>{const li=document.createElement('li');li.textContent=line;return li;}));
 }catch{ id('hostStatus').textContent='Host unavailable';notes.textContent='Open FolderGate from the Windows Start menu to start the installed host.';}
}
for(const [button,route,message] of [['install','install','Extension folder opened. In Chrome or Edge, open Extensions, enable Developer mode and choose Load unpacked.'],['network','network','Continue in the Windows host controller to choose the interface and TLS files.'],['stopNetwork','network-stop','Network stop requested.']]){
 id(button).onclick=async()=>{try{const r=await api(route,route==='install'?{browser:id('installBrowser').value}:{});notes.textContent=route==='install'&&r.managerOpened?'In the extensions manager, enable Developer mode and select Load unpacked. Choose the extension folder just opened.':message;await refresh();}catch(e){notes.textContent=e.message;}};
}
id('refreshLogs').onclick=refresh;refresh();setInterval(()=>{if(!document.hidden)refresh();},5000);
})();
