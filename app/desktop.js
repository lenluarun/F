'use strict';
const $ = id => document.getElementById(id);
const limit = 1024 * 1024;
const allowed = /\.(md|txt|json|csv|yaml|yml|toml|xml|log)$/i;
const blocked = /^(\.|node_modules$|__pycache__$|id_rsa|credentials|secrets)/i;
let root, entries = [], selected, original = '', writable = false, busy = false;
const history = [];
const message = text => { $('notice').textContent = text; };
const changed = () => !!selected && $('editor').value !== normalized(original);
const normalized = text => text.replace(/\r\n?/g, '\n');
const discard = () => !changed() || window.confirm('Discard the unsaved draft?');
function record(action, path) {
  const time = new Date().toISOString();
  history.push([time, action, path]);
  const li = document.createElement('li');
  li.textContent = new Date(time).toLocaleTimeString() + ' · ' + action + ' · ' + path;
  $('log').prepend(li);
}
function controls() {
  $('choose').disabled = busy;
  $('refresh').disabled = busy || !root;
  $('enable').disabled = busy || !selected;
  $('enable').textContent = writable ? 'Return to read only' : 'Enable edits';
  $('access').textContent = writable ? 'Review required' : 'Read only';
  $('editor').readOnly = busy || !writable || !selected;
  $('review').disabled = busy || !writable || !changed();
  $('save').disabled = busy;
}
async function task(operation) {
  if (busy) return;
  busy = true;
  try { controls(); await operation(); }
  catch (err) { if (err.name !== 'AbortError') message(err.message || 'Operation failed.'); }
  finally { busy = false; controls(); }
}
function renderFiles() {
  const query = $('search').value.toLowerCase();
  const rows = entries.filter(e => e.path.toLowerCase().includes(query)).map(entry => {
    const button = document.createElement('button');
    button.className = 'entry' + (selected === entry ? ' selected' : '');
    button.textContent = entry.path;
    button.onclick = () => task(async () => {
      if (entry === selected || !discard()) return;
      const text = await read(entry.handle);
      selected = entry; original = text; writable = false;
      $('editor').value = text; $('filename').textContent = entry.path;
      record('Opened', entry.path); message(''); renderFiles();
    });
    return button;
  });
  $('list').replaceChildren(...rows);
  if (!rows.length) $('list').textContent = root ? 'No matching text files.' : 'No workspace open.';
}
async function read(handle) {
  const file = await handle.getFile();
  if (file.size > limit) throw Error('This file exceeds the 1 MiB editor limit.');
  const bytes = await file.arrayBuffer();
  const text = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes);
  if (text.includes('\u0000')) throw Error('This file contains binary data.');
  return text;
}
async function scan(folder) {
  const found = [];
  let visited = 0;
  async function walk(directory, prefix, depth) {
    for await (const [name, handle] of directory.entries()) {
      if (++visited > 10000) throw Error('Workspace scan exceeds 10,000 entries. Choose a smaller folder.');
      if (blocked.test(name)) continue;
      const path = prefix + name;
      if (handle.kind === 'directory' && depth < 8) await walk(handle, path + '/', depth + 1);
      else if (handle.kind === 'file' && allowed.test(name)) found.push({path, handle});
    }
  }
  await walk(folder, '', 0);
  entries = found.sort((a,b) => a.path.localeCompare(b.path));
  root = folder; selected = null; original = ''; writable = false;
  $('folder').textContent = root.name; $('summary').textContent = entries.length + ' supported text files';
  $('editor').value = ''; $('filename').textContent = 'Select a file to preview';
  renderFiles(); record('Scanned', root.name); message('');
}
$('choose').onclick = () => task(async () => {
  if (!discard()) return;
  if (!window.showDirectoryPicker) throw Error('Open FolderGate in Microsoft Edge to choose a local folder.');
  await scan(await window.showDirectoryPicker({mode:'read'}));
});
$('refresh').onclick = () => task(async () => { if (discard()) await scan(root); });
$('search').oninput = renderFiles;
$('editor').oninput = controls;
$('enable').onclick = () => {
  if (writable && !discard()) return;
  if (writable) $('editor').value = original;
  writable = !writable; controls();
  if (writable) $('editor').focus();
};
function proposed() {
  const text = $('editor').value;
  if (original.includes('\r\n') && !original.replaceAll('\r\n','').includes('\n')) return text.replaceAll('\n','\r\n');
  return text;
}
$('review').onclick = () => {
  if (!changed()) return;
  if (new Blob([proposed()]).size > limit) return message('Draft exceeds the 1 MiB limit.');
  $('target').textContent = selected.path;
  $('before').textContent = original; $('after').textContent = proposed();
  $('confirm').showModal();
};
$('cancel').onclick = () => $('confirm').close();
$('save').onclick = () => task(async () => {
  const next = proposed(), entry = selected;
  $('confirm').close();
  if (await entry.handle.requestPermission({mode:'readwrite'}) !== 'granted') throw Error('Write permission was declined. Your draft is still open.');
  const path = await root.resolve(entry.handle);
  if (!path || path.join('/') !== entry.path) throw Error('File moved. Refresh before saving.');
  if (await read(entry.handle) !== original) throw Error('File changed on disk. Copy your draft, then refresh and review the current file.');
  const stream = await entry.handle.createWritable();
  try { await stream.write(next); await stream.close(); }
  catch (err) { try { await stream.abort(); } catch {} throw err; }
  original = next; writable = false;
  record('Saved approved edit', entry.path); message('Approved edit saved.');
});
$('export').onclick = () => {
  const csv = [['Time','Action','File'],...history].map(r => r.map(value => {
    const safe = /^[=+@\-\t\r]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"','""') + '"';
  }).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
  const link = document.createElement('a'); link.href=url; link.download='FolderGate-activity.csv'; link.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
};
window.addEventListener('beforeunload', e => { if (changed()) { e.preventDefault(); e.returnValue=''; } });
renderFiles(); controls();
