// scanner.js — camera → YOLOv8 detect → track → CLIP identify → allergen chips
import { maybeCapture, flush } from './capture-queue.js';

const CFG = {
  detectMs: 250, conf: 0.35, nmsIou: 0.45, size: 640,
  minHits: 2, trackIou: 0.30, lostMs: 1200,
  clipThresh: 0.84,   // green needs top sim ≥ this (provisional — calibrate from your numbers)
  marginGate: 0.05,   // AND top must beat 2nd-best by this gap (lookalike / false-green defense)
  retryMs: 1500,
UPLOAD_ENDPOINT: 'https://bwfjbohzrgoabqgyilxa.supabase.co/functions/v1/upload-captures',
UPLOAD_TOKEN: 'pd!1oHCHqf90$nwUGD^*QHs@WLO#&YIZiVkM&m1oE$l59NQ',
ANON_KEY: 'sb_publishable_fa5GNRPubk4L-HRkDsZUtg_LFYSlhZO',

};
const MEAN=[0.48145466,0.4578275,0.40821073], STD=[0.26862954,0.26130258,0.27577711];

const $=id=>document.getElementById(id);
const video=$('cam'), canvas=$('overlay'), ctx2d=canvas.getContext('2d'), bar=$('bar');
const profile={peanut:true,treenut:true,sesame:true,shell:true};
const app={consentOn:false, deviceId:localStorage.getItem('cc.device')||crypto.randomUUID()};
localStorage.setItem('cc.device',app.deviceId);
let det=null, clip=null, catalog=null, tracks=[], nextId=1, stats={tries:0,ok:0,ms:0}, backend='?';

// ORT-web allows only ONE run() in flight per page — every inference goes through this queue
let ortQueue = Promise.resolve();
function queuedRun(run){
  const p = ortQueue.then(run, run);
  ortQueue = p.catch(()=>{});
  return p;
}

// ---------- models ----------
async function loadModels(){
  const ep=(navigator.gpu)?['webgpu','wasm']:['wasm'];
  bar.textContent='models: detector…';
  det  = await ort.InferenceSession.create('./detector.onnx',{executionProviders:ep});
  bar.textContent='models: clip…';
  clip = await ort.InferenceSession.create('./clip_image.onnx',{executionProviders:['wasm']});
  bar.textContent='models: catalog…';
  const r=await fetch('./catalog.json'); catalog=await r.json();
  catalog.mat=new Float32Array(catalog.items.length*1024);
  catalog.items.forEach((it,i)=>{
    const f=new Float32Array(Uint8Array.from(atob(it.emb),c=>c.charCodeAt(0)).buffer);
    catalog.mat.set(f,i*1024);
  });
  backend=(navigator.gpu)?'webgpu+wasm':'wasm';
}

// ---------- camera ----------
async function startCamera(){
  const s=await navigator.mediaDevices.getUserMedia(
    {video:{facingMode:'environment',width:{ideal:1920},height:{ideal:1080}}});
  video.srcObject=s; await video.play();
  canvas.width=video.videoWidth; canvas.height=video.videoHeight;
}

// ---------- detection ----------
function letterbox(){
  const vw=video.videoWidth, vh=video.videoHeight, s=Math.min(640/vw,640/vh);
  const dw=vw*s, dh=vh*s, ox=(640-dw)/2, oy=(640-dh)/2;
  const c=document.createElement('canvas'); c.width=c.height=640;
  c.getContext('2d').drawImage(video,ox,oy,dw,dh);
  return {c,s,ox,oy};
}
let detBusy=false;
async function detect(){
  if(detBusy || !det || !clip || video.readyState<2) return;
  detBusy=true;
  try{
    const {c,s,ox,oy}=letterbox();
    const d=c.getContext('2d').getImageData(0,0,640,640).data;
    const x=new Float32Array(3*640*640);
    for(let i=0,p=0;i<d.length;i+=4,p++){ x[p]=d[i]/255; x[640*640+p]=d[i+1]/255; x[2*640*640+p]=d[i+2]/255; }
    const out=(await queuedRun(()=>det.run({images:new ort.Tensor('float32',x,[1,3,640,640])})))[det.outputNames[0]];
    trackStep(decodeYolo(out,s,ox,oy));
  } finally { detBusy=false; }
}
function decodeYolo(t,s,ox,oy){
  const dim=t.dims;
  let D=t.data, stride=dim[2], off=(k,i)=> D[k*stride+i];
  const cands=[];
  for(let i=0;i<stride;i++){
    const sc=off(4,i); if(sc<CFG.conf) continue;
    cands.push({x:(off(0,i)-off(2,i)/2-ox)/s, y:(off(1,i)-off(3,i)/2-oy)/s,
                w:off(2,i)/s, h:off(3,i)/s, sc});
  }
  cands.sort((a,b)=>b.sc-a.sc);
  const keep=[];
  for(const c of cands){ if(keep.every(k=>iou(k,c)<CFG.nmsIou)) keep.push(c); if(keep.length>60) break; }
  return keep;
}
const iou=(a,b)=>{ const x1=Math.max(a.x,b.x),y1=Math.max(a.y,b.y),
  x2=Math.min(a.x+a.w,b.x+b.w),y2=Math.min(a.y+a.h,b.y+b.h);
  const inter=Math.max(0,x2-x1)*Math.max(0,y2-y1);
  return inter/(a.w*a.h+b.w*b.h-inter); };

// ---------- tracking ----------
function trackStep(boxes){
  const now=performance.now();
  for(const t of tracks) t.matched=false;
  for(const b of boxes){
    let best=null,bi=-1;
    tracks.forEach((t,i)=>{ if(t.matched) return; const v=iou(t.box,b);
      if(v>CFG.trackIou && (!best||v>best.v)) best={v:t}, bi=i; });
    if(best){ const t=tracks[bi]; t.box=b; t.matched=true; t.lastSeen=now; t.hits++; }
    else tracks.push({id:nextId++, box:b, hits:1, matched:true, lastSeen:now,
                      ident:null, lastTry:0, captures:0, lastCapture:0});
  }
  tracks=tracks.filter(t=>now-t.lastSeen<CFG.lostMs);
}

// ---------- identification ----------
let idBusy=false;
async function identify(){
  if(idBusy || !clip || !catalog) return;
  idBusy=true;
  const now=performance.now();
  try{
    const t=tracks.find(t=>t.hits>=CFG.minHits && !t.ident && now-t.lastTry>CFG.retryMs)
            || tracks.find(t=>t.ident?.unknown && now-t.lastTry>CFG.retryMs);
    if(!t) return;
    bar.textContent='identifying…';
    t.lastTry=now;
    const t0=performance.now();
    const e=await embedCrop(t.box);
    let bi=-1,bv=-1,sv=-1;                       // best index, best sim, 2nd-best sim
    for(let i=0;i<catalog.items.length;i++){ let d=0;
      for(let k=0;k<1024;k++) d+=e[k]*catalog.mat[i*1024+k];
      if(d>bv){ sv=bv; bv=d; bi=i; } else if(d>sv){ sv=d; } }
    stats.tries++; stats.ms=performance.now()-t0;
    const margin=bv-sv;
    // green requires BOTH: high absolute similarity AND a clear gap to the runner-up
    if(bv>=CFG.clipThresh && margin>=CFG.marginGate){
      t.ident={...catalog.items[bi], sim:bv, margin, unknown:false}; stats.ok++;
      capture(t);
    } else { t.ident={unknown:true, sim:bv}; if(!t.captures) capture(t); }
    bar.textContent=`${backend} · id ${stats.ok}/${stats.tries} @ ${stats.ms|0}ms · top ${bv.toFixed(3)} · 2nd ${sv.toFixed(3)}`;
  }catch(err){ bar.textContent='⚠ ident: '+err.message; console.warn('ident failed',err); }
  finally { idBusy=false; }
}
async function embedCrop(box){
  const c=document.createElement('canvas'); c.width=c.height=224;
  c.getContext('2d').drawImage(video, box.x,box.y,box.w,box.h, 0,0,224,224);
  const d=c.getContext('2d').getImageData(0,0,224,224).data;
  const x=new Float32Array(3*224*224);
  for(let i=0,p=0;i<d.length;i+=4,p++){
    x[p]          =(d[i]  /255-MEAN[0])/STD[0];
    x[224*224+p]  =(d[i+1]/255-MEAN[1])/STD[1];
    x[2*224*224+p]=(d[i+2]/255-MEAN[2])/STD[2]; }
  const out=(await queuedRun(()=>clip.run({[clip.inputNames[0]]:new ort.Tensor('float32',x,[1,3,224,224])})))[clip.outputNames[0]];
  const e=out.data; let n=0; for(let k=0;k<1024;k++) n+=e[k]*e[k];
  n=Math.sqrt(n); for(let k=0;k<1024;k++) e[k]/=n; return e;
}
function capture(t){
  if(!app.consentOn || !S.store) return;
  maybeCapture(t,{video, storeId:S.store, aisle:$('aisle').value||null,
    consentOn:true, deviceId:app.deviceId, consentTier:'open'});
}
// ---------- store detect (GPS → nearest mapped store) ----------
const S={ store:localStorage.getItem('cc.store')||null, stores:[] };
function hav(a,b,c,d){ const R=6371000,r=x=>x*Math.PI/180;
  const h=Math.sin(r(c-a)/2)**2+Math.cos(r(a))*Math.cos(r(c))*Math.sin(r(d-b)/2)**2;
  return 2*R*Math.asin(Math.sqrt(h)); }
async function initStores(){ const r=await fetch('./stores.json'); S.stores=(await r.json()).stores; paintStore(); }
function locateStore(){ if(!navigator.geolocation||!S.stores.length) return;
  navigator.geolocation.getCurrentPosition(p=>{ let best=null,bd=1e9;
    for(const st of S.stores){ const d=hav(p.coords.latitude,p.coords.longitude,st.lat,st.lng);
      if(d<bd){bd=d;best=st;} }
    if(best&&bd<=200){ S.store=best.id; localStorage.setItem('cc.store',best.id); paintStore(); }
  }, ()=>{}, {enableHighAccuracy:true, timeout:8000, maximumAge:30000}); }
function paintStore(){ const st=S.stores.find(s=>s.id===S.store);
  $('store').textContent=st?'📍 '+st.name.split('–')[0].trim():'📍 set store';
  $('store').classList.toggle('on',!!st); }

// ---------- barcode (native BarcodeDetector, or ZXing fallback) ----------
function verdictOf(st){
  if(!st) return 'unknown';
  const keys=[['peanut','peanut'],['treenut','treeNut'],['sesame','sesame'],['shell','shellfish']];
  let red=false, gray=false;
  for(const [p,k] of keys){ if(!profile[p]) continue;
    if(st[k]==='contains') red=true; else if(st[k]!=='free') gray=true; }
  return red?'⚠ CONTAINS your allergens':(gray?'some UNKNOWN':'free of your allergens');
}
function onBarcode(text, px, py){
  if(!catalog) return;
  const item=catalog.items.find(i=>String(i.barcode)===text);
  let t=null;
  if(px!=null)
    t=tracks.find(t=>px>=t.box.x&&px<=t.box.x+t.box.w&&py>=t.box.y&&py<=t.box.y+t.box.h);
  if(item&&t){ t.ident={...item,sim:1,exact:true,unknown:false}; capture(t); }   // inside a box → paint it
  else if(item){ bar.textContent=`✓ ${item.name} · ${verdictOf(item.states)}`;
    if(app.consentOn && S.store)
      maybeCapture({ box:null, barcode:text, ident:{...item, sim:1, exact:true},
        captures:0, lastCapture:0 },
        { video, storeId:S.store, aisle:$('aisle').value||null, consentOn:true,
          deviceId:app.deviceId, consentTier:'open' }); }

  else if(t){ t.barcode=text; capture(t); }                                       // ground truth capture
  else { bar.textContent=`barcode ${text} — not in catalog`; }
}

async function startBarcode(){
  try{
    if('BarcodeDetector' in window){
      const bd=new BarcodeDetector({formats:['ean_13','upc_a','upc_e','ean_8']});
      setInterval(async ()=>{ if(!catalog) return;
        try{ const codes=await bd.detect(video);
          for(const c of codes) onBarcode(c.rawValue, c.cornerPoints[0].x, c.cornerPoints[0].y);
        }catch(e){} }, 900);
    } else if(window.ZXingBrowser){
      const hints=new Map();
      hints.set(ZXingBrowser.DecodeHintType.POSSIBLE_FORMATS,
        [ZXingBrowser.BarcodeFormat.EAN_13, ZXingBrowser.BarcodeFormat.UPC_A,
         ZXingBrowser.BarcodeFormat.UPC_E, ZXingBrowser.BarcodeFormat.EAN_8]);
      const reader=new ZXingBrowser.BrowserMultiFormatReader(hints,{delayBetweenScanAttempts:150});
      await reader.decodeFromVideoElement(video,(result,err,controls)=>{
        if(!result) return;
        const p=result.getResultPoints()[0];
        onBarcode(result.text, p?p.x:null, p?p.y:null);
      });
      console.log('[barcode] zxing engine active');
    } else {
      console.warn('no barcode engine available on this device');
    }
  }catch(e){ console.warn('barcode engine failed',e); }
}


// ---------- render ----------
function chipColor(st){
  if(!st) return '#616161';
  const keys=[['peanut','peanut'],['treenut','treeNut'],['sesame','sesame'],['shell','shellfish']];
  let red=false, gray=false;
  for(const [p,k] of keys){ if(!profile[p]) continue;
    if(st[k]==='contains') red=true; else if(st[k]!=='free') gray=true; }
  return red?'#c62828':(gray?'#616161':'#2e7d32');
}
function render(){
  requestAnimationFrame(render);
  if(!video.videoWidth) return;
  ctx2d.clearRect(0,0,canvas.width,canvas.height);
  for(const t of tracks){
    if(t.hits<CFG.minHits) continue;
    const col=t.ident?.unknown?'#616161':chipColor(t.ident?.states);
    ctx2d.strokeStyle=col; ctx2d.lineWidth=3;
    ctx2d.strokeRect(t.box.x,t.box.y,t.box.w,t.box.h);
    const label=t.ident?.exact? '✓ '+(t.ident.name||'').slice(0,22)
               : t.ident?.unknown? '?'
               : (t.ident?.name||'').slice(0,22)+(t.ident?` (${t.ident.sim.toFixed(2)})`:'');
    ctx2d.font='600 15px system-ui'; const w=ctx2d.measureText(label).width+14;
    ctx2d.fillStyle=col; roundRect(t.box.x,t.box.y-24,w,22,6); ctx2d.fill();
    ctx2d.fillStyle='#fff'; ctx2d.fillText(label,t.box.x+7,t.box.y-8);
    if(t.captures){ ctx2d.fillStyle='#ffd54f'; ctx2d.beginPath();
      ctx2d.arc(t.box.x+t.box.w-8,t.box.y+8,5,0,7); ctx2d.fill(); }
  }
}
function roundRect(x,y,w,h,r){ ctx2d.beginPath(); ctx2d.moveTo(x+r,y);
  ctx2d.arcTo(x+w,y,x+w,y+h,r); ctx2d.arcTo(x+w,y+h,x,y+h,r);
  ctx2d.arcTo(x,y+h,x,y,r); ctx2d.arcTo(x,y,x+w,y,r); ctx2d.closePath(); }

// ---------- UI ----------
for(const a of ['peanut','treenut','sesame','shell']){
  $('a_'+a).onclick=e=>{ profile[a]=!profile[a]; e.target.classList.toggle('on',profile[a]); }; }
$('consent').onclick=e=>{ app.consentOn=!app.consentOn;
  e.target.classList.toggle('on',app.consentOn);
  e.target.textContent=`⬆ feed dataset: ${app.consentOn?'on':'off'}`;
  if(app.consentOn && !S.store) locateStore(); };
$('store').onclick=()=>{ locateStore();
  const i=S.stores.findIndex(s=>s.id===S.store);
  S.store=S.stores[(i+1)%S.stores.length].id;
  localStorage.setItem('cc.store',S.store); paintStore(); };

// ---------- boot ----------
(async()=>{
  if('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js');
  const state={ camera:'starting', models:'loading…' };
  const warn=S.store?'':' · ⚠ no store selected';
  const paint=()=>bar.textContent=`camera: ${state.camera} · models: ${state.models}${warn}`;
  initStores();
  if(navigator.onLine) flush(CFG.UPLOAD_ENDPOINT, CFG.UPLOAD_TOKEN, CFG.ANON_KEY);
  addEventListener('online',()=>flush(CFG.UPLOAD_ENDPOINT, CFG.UPLOAD_TOKEN, CFG.ANON_KEY));
  startCamera()
    .then(()=>{ state.camera='live'; paint(); })
    .catch(e=>{ state.camera='✗ '+e.name+': '+(e.message||'').slice(0,60); paint(); });
  loadModels()
    .then(()=>{ state.models=`ready · ${catalog.items.length} SKUs · ${backend}`; paint(); startBarcode(); })
    .catch(e=>{ console.error(e); state.models='✗ '+e.message; paint(); });
  setInterval(detect, CFG.detectMs);
  setInterval(identify, 400);
  render();
  paint();
})();


