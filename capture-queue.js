// capture-queue.js — local queue → opportunistic upload. No dependencies.
const DB_NAME='clearcart', DB_VERSION=1, STORE='captures';
const PER_TRACK_LIMIT=3, COOLDOWN_MS=4000;

function openDB(){ return new Promise((res,rej)=>{ const r=indexedDB.open(DB_NAME,DB_VERSION);
  r.onupgradeneeded=()=>r.result.createObjectStore(STORE,{keyPath:'id'});
  r.onsuccess=()=>res(r.result); r.onerror=()=>rej(r.error); }); }
async function put(rec){ const db=await openDB(); return new Promise((res,rej)=>{ const tx=db.transaction(STORE,'readwrite');
  tx.objectStore(STORE).put(rec); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); }
async function takeBatch(n){ const db=await openDB(); return new Promise((res,rej)=>{ const rq=db.transaction(STORE,'readonly').objectStore(STORE).getAll();
  rq.onsuccess=()=>res(rq.result.slice(0,n)); rq.onerror=()=>rej(rq.error); }); }
async function deleteKeys(ids){ const db=await openDB(); return new Promise((res,rej)=>{ const tx=db.transaction(STORE,'readwrite');
  const os=tx.objectStore(STORE); ids.forEach(id=>os.delete(id)); tx.oncomplete=res; tx.onerror=()=>rej(tx.error); }); }

function toB64(blob){ return new Promise(res=>{ const fr=new FileReader();
  fr.onload=()=>res(fr.result.split(',')[1]); fr.readAsDataURL(blob); }); }
async function cropWebP(video,box,maxW=640){ const s=Math.min(1,maxW/box.width);
  const c=document.createElement('canvas');
  c.width=Math.round(box.width*s); c.height=Math.round(box.height*s);
  c.getContext('2d').drawImage(video,box.x,box.y,box.width,box.height,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(r,'image/webp',0.8)); }
async function frameWebP(video,maxW=1280){ const s=Math.min(1,maxW/video.videoWidth);
  const c=document.createElement('canvas');
  c.width=Math.round(video.videoWidth*s); c.height=Math.round(video.videoHeight*s);
  c.getContext('2d').drawImage(video,0,0,c.width,c.height);
  return await new Promise(r=>c.toBlob(r,'image/webp',0.8)); }

const recentBarcodes = new Map();   // barcode → last capture time (dedupe)
const recentBarcodes = new Map();   // barcode → last capture time (dedupe)
export async function maybeCapture(track,ctx){
  if(!ctx.consentOn || !ctx.storeId) return;
  const bc = track.barcode || track.ident?.barcode;
  if(bc){
    if(Date.now()-(recentBarcodes.get(bc)||0) < 60000) return;   // 1/min per barcode
    recentBarcodes.set(bc, Date.now());
  }

  const bc = track.barcode || track.ident?.barcode;
  if(bc){
    if(Date.now()-(recentBarcodes.get(bc)||0) < 60000) return;   // 1/min per barcode
    recentBarcodes.set(bc, Date.now());
  }

  if(track.captures>=PER_TRACK_LIMIT) return;
  if(Date.now()-(track.lastCapture||0)<COOLDOWN_MS) return;
  const rec={ id:crypto.randomUUID(), storeId:ctx.storeId, aisle:ctx.aisle||null,
    barcode:track.barcode||null, skuGuess:track.ident?.name||track.skuGuess||null,
    matchConfidence:track.ident?.sim??track.confidence??null,
    capturedAt:Date.now(), deviceId:ctx.deviceId, consentTier:ctx.consentTier||'open',
    crop:null, frame:null };
  if(track.box) rec.crop=await cropWebP(ctx.video,track.box);
  rec.frame=await frameWebP(ctx.video);
  await put(rec);
  track.captures=(track.captures||0)+1; track.lastCapture=Date.now();
  console.log('[capture]',rec.barcode||rec.skuGuess,'queued');
}

export async function flush(endpoint,token,anonKey){
  if(!navigator.onLine || !endpoint) return;
  let batch;
  while((batch=await takeBatch(5)).length){
    const body=[];
    for(const c of batch) body.push({...c,
      crop:c.crop?await toB64(c.crop):null, frame:c.frame?await toB64(c.frame):null});
    const res=await fetch(endpoint,{method:'POST',
      headers:{'Content-Type':'application/json','x-upload-token':token||'',
                'Authorization':'Bearer '+(anonKey||'')},
      body:JSON.stringify({captures:body})});
    if(!res.ok){ console.warn('[flush] failed',res.status); return; }
    await deleteKeys(batch.map(c=>c.id));
    console.log('[flush]',batch.length,'uploaded');
  }
}
