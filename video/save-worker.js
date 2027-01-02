// 動画を少しずつ受け取って、端末の中（OPFS）に書きこむ。大きな動画でもメモリーを使いすぎない
const DIR='video-deck';
let now=null;
const size=async h=>await h.getSize();
const head=async h=>{const b=new Uint8Array(16);h.read(b,{at:0});return b};
// 先頭の数文字で、動画の種類を見分ける（サイトが言う種類はあてにならないことがある）
function kind(b){const s=String.fromCharCode(...b);
  if(s.slice(4,8)==='ftyp')return s.slice(8,10)==='qt'?'video/quicktime':'video/mp4';
  if(/^(moov|mdat|wide|free|skip)$/.test(s.slice(4,8)))return'video/quicktime';
  if(b[0]===0x1a&&b[1]===0x45&&b[2]===0xdf&&b[3]===0xa3)return'video/webm';
  if(s.startsWith('OggS'))return'video/ogg';
  return''}
class Stop extends Error{constructor(kind,status){super(kind);this.kind=kind;this.status=status}}

onmessage=({data:m})=>{if(m.stop){if(now?.id===m.stop)now.ac.abort();return}run(m)};

async function run(m){
  const ac=new AbortController,id=m.id;now={id,ac};let h,got=0,body=false;
  try{
    let dir;
    try{dir=await(await navigator.storage.getDirectory()).getDirectoryHandle(DIR,{create:true});
      h=await(await dir.getFileHandle(id,{create:true})).createSyncAccessHandle()}
    catch(e){throw new Stop(e.name==='NoModificationAllowedError'?'busy':'store')}
    let tick=0;
    const put=u=>{let w;try{w=h.write(u,{at:got})}catch(e){throw new Stop('space')}
      if(w<u.byteLength)throw new Stop('space');got+=w;const t=Date.now();if(t-tick>250){tick=t;postMessage({t:'prog',id,got})}};
    if(m.file){
      await h.truncate(0);postMessage({t:'start',id,got:0,total:m.file.size});
      const n=4<<20;for(let i=0;i<m.file.size;i+=n){if(ac.signal.aborted)throw new Stop('stop');put(new Uint8Array(await m.file.slice(i,i+n).arrayBuffer()))}
    }else{
      const opt={mode:'cors',credentials:'omit',referrerPolicy:'no-referrer',signal:ac.signal};
      const have=await size(h);let r=null;
      // 途中まであれば、続きだけをもらう。できないサイトなら最初から
      if(have&&m.total>have){r=await fetch(m.url,{...opt,headers:{Range:`bytes=${have}-`}}).catch(()=>null);
        if(r&&r.status===206&&+r.headers.get('content-length')===m.total-have)got=have;else{r?.body?.cancel().catch(()=>{});r=null}}
      if(!r){try{r=await fetch(m.url,opt)}catch(e){throw new Stop(ac.signal.aborted?'stop':have?'net':'cors')}await h.truncate(0);got=0}
      if(!r.ok){r.body?.cancel().catch(()=>{});throw new Stop('http',r.status)}
      if(/^(text\/html|application\/(xhtml|json))/.test(r.headers.get('content-type')||'')){r.body?.cancel().catch(()=>{});throw new Stop('page')}
      const total=got+(+r.headers.get('content-length')||0);
      postMessage({t:'start',id,got,total:total>got?total:0});
      if(total>got&&navigator.storage.estimate){const e=await navigator.storage.estimate();if(e.quota&&e.quota-e.usage<total-got){r.body.cancel().catch(()=>{});throw new Stop('space')}}
      body=true;const rd=r.body.getReader();
      for(;;){const{done,value}=await rd.read();if(done)break;put(value)}
      if(total>got)throw new Stop('net')
    }
    h.flush();const type=kind(await head(h));if(!type)throw new Stop('type');
    await h.close();h=null;now=null;postMessage({t:'done',id,size:got,type})
  }catch(e){
    const k=ac.signal.aborted?'stop':e.kind||(body?'net':'other');
    try{if(h){if(k==='type'||k==='page')await h.truncate(0);await h.close()}}catch{}
    now=null;postMessage({t:'fail',id,kind:k,status:e.status,got})
  }
}
