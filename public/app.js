const $ = s => document.querySelector(s);
const storageKey = 'framepick-simple-v1';
let photos = [], choices = {}, urls = new Map(), mode = 'pending', heldPass = [];
try { choices = JSON.parse(localStorage.getItem(storageKey) || '{}'); } catch {}
const status = p => choices[p.id] || 'pending';
const queue = () => photos.filter(p => mode === 'hold' ? heldPass.includes(p.id) : status(p) === 'pending');
let focusedPhotoId = null;
let isPhotoLoading=false,photoReady=false,displayedSource=null,loadVersion=0;
const current = () => photos.find(p => p.id === focusedPhotoId) || queue()[0];
function save() { try { localStorage.setItem(storageKey, JSON.stringify(choices)); } catch {} }
function render() {
  const p = current();
  $('#photo').style.display = p && photoReady ? 'block' : 'none';
  $('#message').hidden = !!p;
  if(p){loadCurrentPhoto(p);}
  else { loadVersion++;isPhotoLoading=false;photoReady=false;displayedSource=null;$('#photoLoading').hidden=true;$('#photo').removeAttribute('src'); $('#filename').textContent = ''; $('#message').textContent = photos.length ? 'Done.' : 'Select photos to start.'; }
  for (const id of ['reject','hold','choose']) $('#' + id).disabled = !p || isPhotoLoading || !photoReady || animating;
  $('#selection').hidden = !photos.some(p => status(p) === 'chosen');
  $('#decisionReview').hidden = !photos.length;
  updatePolish(); renderFilmstrip();
}
let animating = false, history = [];
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
function resetDrag() { $('#viewer').style.transform = ''; $('#swipeStamp').style.opacity = '0'; }
function updatePolish() {
  const p = current(), held = photos.filter(p => status(p) === 'hold').length;
  const reviewed = photos.filter(p => status(p) !== 'pending').length;
  $('#empty').hidden = !!p;
  $('#fullSize').hidden = !p;
  $('#chosenCount').textContent = selected().length;
  $('#reviewCount').textContent = reviewed + ' / ' + photos.length + ' reviewed';
  $('#holdCount').textContent = held + ' for later';
  $('#undo').disabled = !history.length || animating || isPhotoLoading;
  $('#reviewLater').hidden = mode !== 'hold' && !held;
  $('#utilitySpacer').hidden = !$('#reviewLater').hidden;
  $('#reviewLater').title = mode === 'hold' ? 'Return to remaining photos' : 'Review held photos';
  $('#savedNotice').textContent = photos.length ? 'Saved on this device' : 'Original files. No compression.';
  if (!p) {
    $('#empty h1').innerHTML = photos.length ? 'A little less.<br><em>A little better.</em>' : 'Keep the ones<br>you <em>feel.</em>';
    $('#message').textContent = photos.length ? (held ? 'Your favorites are saved. Revisit the ones held for later.' : 'Your favorites are ready when you are.') : 'Add your photos. Find your favorites.';
    $('#emptyAdd').textContent = photos.length ? 'Add more photos' : 'Add photos';
  }
}
async function decide(value) {
  const p = current(); if (!p || animating || isPhotoLoading || !photoReady) return;
  animating = true;
  for (const id of ['reject','hold','choose']) $('#' + id).disabled = true;
  const view = $('#viewer'), stamp = $('#swipeStamp');
  stamp.textContent = {chosen:'KEEP',rejected:'PASS',hold:'LATER'}[value];
  stamp.style.color = {chosen:'#9a73dc',rejected:'#df8f99',hold:'#c7a060'}[value];
  stamp.style.opacity = '1';
  try {
    if (!reducedMotion() && view.animate) {
      const transform = value === 'chosen' ? 'translateX(65%) rotate(14deg)' : value === 'rejected' ? 'translateX(-65%) rotate(-14deg)' : 'translateY(35%) scale(.92)';
      await view.animate([{transform:view.style.transform || 'none',opacity:1},{transform,opacity:0}],{duration:260,easing:'cubic-bezier(.32,.05,.67,.99)'}).finished;
    }
  } catch {}
  history.push({id:p.id,previous:status(p),mode,heldPass:[...heldPass],focusedPhotoId:p.id});
  choices[p.id] = value; heldPass = heldPass.filter(id => id !== p.id);
  const next = queue().find(item => photos.indexOf(item) > photos.indexOf(p)) || queue()[0];
  focusedPhotoId = next ? next.id : null;
  save(); resetDrag(); animating = false; render();
  if (!reducedMotion() && current() && view.animate) view.animate([{transform:'translateY(10px) scale(.985)',opacity:.3},{transform:'none',opacity:1}],{duration:240,easing:'ease-out'});
}
$('#reject').onclick = () => decide('rejected');
$('#hold').onclick = () => decide('hold');
$('#choose').onclick = () => decide('chosen');
$('#reviewLater').onclick = () => { if (animating) return; focusedPhotoId = null; mode = mode === 'hold' ? 'pending' : 'hold'; heldPass = photos.filter(p => status(p) === 'hold').map(p => p.id); render(); };
$('#files').onchange = e => {
  const known = new Set(photos.map(p => p.id));
  for (const f of e.target.files) {
    if (!f.type.startsWith('image/') && !/\.(jpe?g|png|webp|gif|avif|heic|tiff?|bmp)$/i.test(f.name)) continue;
    const id = f.name + ':' + f.size + ':' + f.lastModified;
    if (urls.has(id)) URL.revokeObjectURL(urls.get(id));
    urls.set(id, URL.createObjectURL(f));
    if (!known.has(id)) { photos.push({id, name:f.name,folder:f.webkitRelativePath ? f.webkitRelativePath.split('/').slice(0,-1).join('/') : ''}); known.add(id); }
  }
  const firstFolder=Array.from(e.target.files).find(f=>f.webkitRelativePath);
  if(firstFolder)$('#exportFolder').value=firstFolder.webkitRelativePath.split('/')[0];
  focusedPhotoId = null; mode = 'pending'; render(); e.target.value = '';
};
document.addEventListener('keydown', e => {
  if (document.querySelector('dialog[open]') || e.target.tagName === 'INPUT') return;
  const map = {ArrowLeft:'rejected', ArrowDown:'hold', ArrowRight:'chosen'};
  if (map[e.key]) { e.preventDefault(); decide(map[e.key]); }
});
let start;
$('#viewer').onpointerdown = e => {
  if (!current() || animating || isPhotoLoading || !photoReady || e.target.closest('button') || e.button > 0) return;
  start = {x:e.clientX,y:e.clientY}; $('#viewer').setPointerCapture(e.pointerId);
};
$('#viewer').onpointermove = e => {
  if (!start || animating) return;
  const x = e.clientX - start.x, y = e.clientY - start.y;
  const down = y > Math.abs(x), value = down ? 'hold' : x > 0 ? 'chosen' : 'rejected';
  $('#viewer').style.transform = 'translate(' + x * .6 + 'px,' + y * .45 + 'px) rotate(' + x * .025 + 'deg)';
  $('#swipeStamp').textContent = {chosen:'KEEP',rejected:'PASS',hold:'LATER'}[value];
  $('#swipeStamp').style.color = {chosen:'#9a73dc',rejected:'#df8f99',hold:'#c7a060'}[value];
  $('#swipeStamp').style.opacity = Math.min(Math.max(Math.abs(x),Math.abs(y)) / 100,1);
};
$('#viewer').onpointerup = e => {
  if (!start) return;
  const x = e.clientX-start.x, y = e.clientY-start.y; start = null;
  if (Math.max(Math.abs(x),Math.abs(y)) < 60) { resetDrag(); return; }
  if (y > Math.abs(x)) decide('hold');
  else if (Math.abs(x) > Math.abs(y)) decide(x > 0 ? 'chosen' : 'rejected');
  else resetDrag();
};
$('#viewer').onpointercancel = () => { start = null; resetDrag(); };
$('#photo').onerror = () => { $('#photo').style.display = 'none'; $('#empty').hidden = false; $('#message').hidden = false; $('#message').textContent = 'Preview unavailable. Try a JPEG or PNG.'; };
const selected = () => photos.filter(p => status(p) === 'chosen');
$('#selection').onclick = () => { $('#list').replaceChildren(); for (const p of selected()) { const row = document.createElement('p'); row.textContent = p.name; $('#list').append(row); } $('#results').showModal(); };
function confirmed() { const remaining = photos.filter(p => ['pending','hold'].includes(status(p))).length; return !remaining || confirm(remaining + ' photos still pending or held. Export selected photos?'); }
function download(name,text,type) { const u = URL.createObjectURL(new Blob([text],{type})), a = document.createElement('a'); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u),5000); }
$('#export').onclick = () => { if (confirmed()) download('selected-photos.txt',selected().map(p => p.name).join('\r\n'),'text/plain;charset=utf-8'); };
function esc(s) { const el = document.createElement('span'); el.textContent = s; return el.innerHTML; }
$('#webExport').onclick = () => { if (!confirmed()) return; download('selected-photos.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Selected photos</title><style>body{font:16px system-ui;max-width:800px;margin:40px auto;padding:20px}li{padding:10px;overflow-wrap:anywhere}</style><h1>Selected photos</h1><ol>' + selected().map(p => '<li>' + esc(p.name) + '</li>').join('') + '</ol></html>','text/html;charset=utf-8'); };

const imageSource = p => p.kind === 'drive' ? '/.netlify/functions/image?id=' + encodeURIComponent(p.id) : urls.get(p.id);
let driveFolder = '', drivePhotos = [], folderHistory = [], driveBusy = false;
$('#driveOpen').onclick = () => $('#driveDialog').showModal();
async function browseFolder(id, label, reset = false) {
  if (driveBusy) return;
  if (location.protocol === 'file:') { $('#driveStatus').textContent = 'Drive needs the Netlify deployment with GOOGLE_DRIVE_API_KEY configured. Local files work here.'; return; }
  driveBusy = true;
  $('#driveStatus').textContent = 'Loading…';
  $('#loadDrivePhotos').disabled = true;
  try {
    const response = await fetch('/.netlify/functions/drive?folder=' + encodeURIComponent(id));
    if (!(response.headers.get('content-type') || '').includes('application/json')) throw Error('Drive needs Netlify functions. Deploy the complete project first.');
    const data = await response.json();
    if (!response.ok) throw Error(data.error || 'Unable to load folder.');
    if (reset) folderHistory = [];
    driveFolder = id; label=data.name || label; drivePhotos = (data.photos || []).map(p=>({...p,folder:label}));
    $('#drivePath').textContent = label;
    $('#driveFolders').replaceChildren();
    for (const folder of data.folders || []) {
      const button = document.createElement('button');
      button.textContent = '📁 ' + folder.name;
      button.onclick = () => {
        const previous = {id:driveFolder, name:$('#drivePath').textContent};
        browseFolder(folder.id, folder.name).then(ok => { if (ok) folderHistory.push(previous); $('#driveBack').disabled = !folderHistory.length; });
      };
      $('#driveFolders').append(button);
    }
    $('#driveStatus').textContent = drivePhotos.length + ' photos · ' + (data.folders || []).length + ' folders';
    $('#loadDrivePhotos').disabled = !drivePhotos.length;
    $('#driveBack').disabled = !folderHistory.length;
    return true;
  } catch (error) { $('#driveStatus').textContent = error.message; return false; }
  finally { driveBusy = false; }
}
$('#browseDrive').onclick = () => {
  try {
    const link = new URL($('#driveLink').value);
    const id = link.pathname.match(/\/folders\/([\w-]+)/)?.[1];
    if (link.hostname !== 'drive.google.com' || !id) throw Error();
    browseFolder(id, 'Drive folder', true);
  } catch { $('#driveStatus').textContent = 'Enter a Google Drive folder link.'; }
};
$('#driveBack').onclick = async () => {
  const parent = folderHistory[folderHistory.length - 1];
  if (parent && await browseFolder(parent.id, parent.name)) folderHistory.pop();
  $('#driveBack').disabled = !folderHistory.length;
};
$('#loadDrivePhotos').onclick = () => {
  $('#exportFolder').value=$('#drivePath').textContent || 'Selected photos';
  const known = new Set(photos.map(p => p.id));
  for (const p of drivePhotos) if (!known.has(p.id)) { photos.push(p); known.add(p.id); }
  focusedPhotoId = null; mode = 'pending'; render(); $('#driveDialog').close();
};
$('#folderFiles').onchange = e => $('#files').onchange(e);

$('#emptyAdd').onclick = () => $('#files').click();
$('#fullSize').onclick = () => { const p=current(); if(p) window.open(imageSource(p),'_blank','noopener'); };
$('#undo').onclick = () => { if(animating || isPhotoLoading || !history.length)return; const h=history.pop(); choices[h.id]=h.previous;mode=h.mode;heldPass=h.heldPass;focusedPhotoId=h.focusedPhotoId || h.id;save();render(); };
render();
// Fit the card to each original image rather than leaving a wide white frame.
function fitPhotoCard() {
  const image = $('#photo'), deck = document.querySelector('.deck');
  if (!image.naturalWidth || !image.naturalHeight || image.style.display === 'none') {
    deck.style.removeProperty('--card-width'); return;
  }
  const width = Math.min(deck.clientWidth, deck.clientHeight * image.naturalWidth / image.naturalHeight);
  deck.style.setProperty('--card-width', width + 'px');
}
$('#photo').addEventListener('load', fitPhotoCard);
new ResizeObserver(fitPhotoCard).observe(document.querySelector('.deck'));
const originalRender = render;
render = function() { originalRender(); fitPhotoCard(); };
fitPhotoCard();
let galleryIds = [], previewIndex = 0;
function galleryChoice(p, value) {
  history.push({id:p.id,previous:status(p),mode,heldPass:[...heldPass],focusedPhotoId:p.id});
  choices[p.id] = value;
  save(); render(); renderGallery();
  if ($('#galleryPreview').open) renderGalleryPreview();
}
function renderGallery() {
  const list = $('#list'); list.replaceChildren();
  for (const id of galleryIds) {
    const p = photos.find(photo => photo.id === id); if (!p) continue;
    const tile = document.createElement('div'); tile.className = 'gallery-tile';
    tile.classList.toggle('not-selected', status(p) !== 'chosen');
    const open = document.createElement('button'); open.className = 'gallery-open';
    open.setAttribute('aria-label', 'Preview ' + p.name);
    const image = document.createElement('img'); image.src = imageSource(p); image.alt = p.name; image.loading = 'lazy';
    open.append(image); open.onclick = () => { previewIndex = galleryIds.indexOf(id); renderGalleryPreview(); $('#galleryPreview').showModal(); };
    const label = document.createElement('label'); label.className = 'gallery-check';
    const check = document.createElement('input'); check.type = 'checkbox'; check.checked = status(p) === 'chosen';
    check.setAttribute('aria-label', 'Select ' + p.name);
    check.onchange = () => galleryChoice(p, check.checked ? 'chosen' : 'rejected');
    const name = document.createElement('span'); name.textContent = p.name;
    label.append(check, name); tile.append(open, label); list.append(tile);
  }
  updateReviewTabs();
  $('#downloadBundle').disabled = !selected().length;
  $('#export').disabled = $('#webExport').disabled = !selected().length;
}
function renderGalleryPreview() {
  const p = photos.find(photo => photo.id === galleryIds[previewIndex]); if (!p) return;
  $('#galleryImage').src = imageSource(p); $('#galleryImage').alt = p.name;
  $('#galleryName').textContent = p.name + ' · ' + ({chosen:'Selected',hold:'Later',rejected:'Passed',pending:'Not reviewed'}[status(p)]);
  $('#galleryToggle').textContent = status(p) === 'chosen' ? '✓ Selected — deselect' : '♡ Select photo';
  $('#galleryToggle').setAttribute('aria-pressed', String(status(p) === 'chosen'));
  $('#galleryLater').textContent = status(p) === 'hold' ? 'Saved for later' : '↓ Decide later';
  $('#galleryPrev').disabled = previewIndex === 0;
  $('#galleryNext').disabled = previewIndex === galleryIds.length - 1;
}
$('#selection').onclick = () => {
  galleryIds = selected().map(p => p.id); renderGallery(); $('#results').showModal();
};
$('#galleryToggle').onclick = () => { const p = photos.find(p => p.id === galleryIds[previewIndex]); if(p) galleryChoice(p, status(p) === 'chosen' ? 'rejected' : 'chosen'); };
$('#galleryLater').onclick = () => { const p = photos.find(p => p.id === galleryIds[previewIndex]); if(p) galleryChoice(p, 'hold'); };
$('#galleryPrev').onclick = () => { if (previewIndex > 0) { previewIndex--; renderGalleryPreview(); } };
$('#galleryNext').onclick = () => { if (previewIndex < galleryIds.length-1) { previewIndex++; renderGalleryPreview(); } };
$('#galleryPreview').addEventListener('keydown', e => {
  if(e.key === 'ArrowLeft') { e.preventDefault(); $('#galleryPrev').click(); }
  if(e.key === 'ArrowRight') { e.preventDefault(); $('#galleryNext').click(); }
});
function renderFilmstrip() {
  const strip = $('#filmstrip');
  strip.replaceChildren();
  strip.hidden = !photos.length;
  const p = current();
  const index = p ? photos.indexOf(p) : photos.length - 1;
  const startIndex = Math.max(0, Math.min(index - 3, photos.length - 7));
  for (let i = startIndex; i < Math.min(photos.length, startIndex + 7); i++) {
    const item = photos[i], button = document.createElement('button');
    button.className = 'film-thumb';
    button.classList.toggle('is-current', item.id === p?.id);
    button.setAttribute('aria-label', 'Compare ' + item.name);
    if (item.id === p?.id) button.setAttribute('aria-current', 'true');
    button.title = item.name;
    const image = document.createElement('img'); image.src = imageSource(item); image.alt = item.name;
    image.loading = 'lazy'; image.decoding = 'async';
    const marker = document.createElement('span'); marker.className = 'film-status ' + status(item);
    marker.textContent = {chosen:'♥',hold:'↓',rejected:'×',pending:''}[status(item)];
    const name = document.createElement('span'); name.className = 'film-name'; name.textContent = item.name;
    button.append(image, marker, name);
    button.onclick = () => { if (animating) return; focusedPhotoId = item.id; resetDrag(); render(); };
    strip.append(button);
  }
}
function syncPhotoControls() {
  for (const id of ['reject','hold','choose']) $('#'+id).disabled = !current() || isPhotoLoading || !photoReady || animating;
  $('#undo').disabled = !history.length || animating || isPhotoLoading;
  $('#viewer').setAttribute('aria-busy', String(isPhotoLoading));
}
function loadCurrentPhoto(p, retry=false) {
  const source=imageSource(p);
  if(!retry && displayedSource===source)return;
  displayedSource=source;
  const version=++loadVersion, started=Date.now();
  isPhotoLoading=true;photoReady=false;
  $('#photo').style.display='none';$('#photo').removeAttribute('src');
  $('#filename').textContent='Loading photo…';
  $('#photoLoading').hidden=false;$('#loadingText').textContent='Loading photo…';$('#retryPhoto').hidden=true;
  syncPhotoControls();
  const incoming=new Image();
  const fail=()=>{
    if(version!==loadVersion)return;
    clearTimeout(timeout);loadVersion++;isPhotoLoading=false;photoReady=false;
    $('#loadingText').textContent='Photo could not load.';$('#retryPhoto').hidden=false;
    $('#filename').textContent=p.name;syncPhotoControls();
  };
  const timeout=setTimeout(fail,45000);
  incoming.onerror=fail;
  incoming.onload=async()=>{
    try{if(incoming.decode)await incoming.decode()}catch{fail();return}
    if(version!==loadVersion)return;
    clearTimeout(timeout);
    setTimeout(()=>{
      if(version!==loadVersion || current()?.id!==p.id)return;
      $('#photo').src=source;$('#photo').alt=p.name;$('#photo').style.display='block';
      $('#filename').textContent=p.name;$('#photoLoading').hidden=true;
      photoReady=true;fitPhotoCard();
      setTimeout(()=>{if(version!==loadVersion)return;isPhotoLoading=false;syncPhotoControls()},250);
    },Math.max(0,350-(Date.now()-started)));
  };
  incoming.src=source;
}
$('#retryPhoto').onclick=()=>{const p=current();if(p)loadCurrentPhoto(p,true)};

let galleryType='chosen';
function openDecisionGallery(type){
  galleryType=type;galleryIds=photos.filter(p=>status(p)===type).map(p=>p.id);
  renderGallery();$('#results').showModal();
}
function updateReviewTabs(){
  const labels={chosen:'Selected',hold:'Later',rejected:'Passed'};
  for(const type of Object.keys(labels)){
    const button=$('#galleryTab-'+type);
    button.textContent=labels[type]+' '+photos.filter(p=>status(p)===type).length;
    button.setAttribute('aria-pressed',String(type===galleryType));
  }
  $('#galleryTitle').textContent={chosen:'Your favorites.',hold:'Decide later.',rejected:'Passed photos.'}[galleryType];
  $('#galleryCount').textContent=galleryIds.length+' photos in this view · '+selected().length+' selected';
  $('#decisionReview').hidden=!photos.length;
}
for(const type of ['chosen','hold','rejected'])$('#galleryTab-'+type).onclick=()=>{galleryType=type;galleryIds=photos.filter(p=>status(p)===type).map(p=>p.id);renderGallery()};
$('#decisionReview').onclick=()=>openDecisionGallery('rejected');
$('#selection').onclick=()=>openDecisionGallery('chosen');
$('#galleryReject').onclick=()=>{const p=photos.find(p=>p.id===galleryIds[previewIndex]);if(p)galleryChoice(p,'rejected')};
$('#downloadBundle').onclick=()=>{
  if(!selected().length||!confirmed())return;
  const folder=$('#exportFolder').value.trim()||'Selected photos';
  const bundle=selectionBundle(folder,photos,status);
  download(bundle.name,bundle.bytes,'application/zip');
};
