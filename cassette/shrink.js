// 曲を軽くする部品。長い番組でも端末が止まらないように、全体を一度に開かず約40秒ずつ処理する
const Shrink=(()=>{
const str=(u,p,n)=>String.fromCharCode(...u.subarray(p,p+n)),be=(u,p)=>((u[p]<<24)|(u[p+1]<<16)|(u[p+2]<<8)|u[p+3])>>>0,be64=(u,p)=>be(u,p)*4294967296+be(u,p+4);
const cat=a=>{let n=0;for(const x of a)n+=x.length;const o=new Uint8Array(n);n=0;for(const x of a){o.set(x,n);n+=x.length}return o};

const RT=[96000,88200,64000,48000,44100,32000,24000,22050,16000,12000,11025,8000];

/* ---- MP4 / M4A ---- */
function boxes(u,p,e){const r=[];while(p+8<=e){let z=be(u,p),h=8;const t=str(u,p+4,4);if(z===1){z=be64(u,p+8);h=16}else if(z===0)z=e-p;if(z<h)break;r.push({t,s:p,b:p+h,e:Math.min(e,p+z)});p+=z}return r}
const kid=(u,b,...path)=>{for(const t of path){if(!b)return null;b=boxes(u,b.b,b.e).find(x=>x.t===t)}return b};
function mp4(u){const top=boxes(u,0,u.length),moov=top.find(b=>b.t==='moov');if(!moov)return null;let video=false,tr=null;
 for(const t of boxes(u,moov.b,moov.e).filter(b=>b.t==='trak')){const h=kid(u,t,'mdia','hdlr'),k=h&&str(u,h.b+8,4);if(k==='vide')video=true;if(k==='soun'&&!tr)tr=t}
 if(!tr)return null;const md=kid(u,tr,'mdia','mdhd'),scale=be(u,md.b+(u[md.b]===1?20:12)),st=kid(u,tr,'mdia','minf','stbl'),g=n=>kid(u,st,n),sd=g('stsd'),off=[],size=[],dur=[];
 const sz=g('stsz'),sc=g('stsc'),co=g('stco')||g('co64'),tt=g('stts');
 if(sz&&be(u,sz.b+8)){const fix=be(u,sz.b+4),n=be(u,sz.b+8),big=co.t==='co64',nc=be(u,co.b+4),ne=be(u,sc.b+4);let i=0,e=0;
  for(let c=0;c<nc&&i<n;c++){while(e+1<ne&&be(u,sc.b+8+(e+1)*12)<=c+1)e++;let p=big?be64(u,co.b+8+c*8):be(u,co.b+8+c*4);for(let k=be(u,sc.b+12+e*12);k>0&&i<n;k--,i++){const s=fix||be(u,sz.b+12+i*4);off.push(p);size.push(s);p+=s}}
  for(let k=0,m=be(u,tt.b+4);k<m;k++)for(let c=be(u,tt.b+8+k*8),d=be(u,tt.b+12+k*8);c>0;c--)dur.push(d)}
 // 細切れに保存された形（fragmented MP4）
 const th=kid(u,tr,'tkhd'),id=be(u,th.b+(u[th.b]===1?20:12)),mv=kid(u,moov,'mvex'),tx=mv&&boxes(u,mv.b,mv.e).find(b=>b.t==='trex'&&be(u,b.b+4)===id);
 for(const mf of top.filter(b=>b.t==='moof'))for(const tf of boxes(u,mf.b,mf.e).filter(b=>b.t==='traf')){const h=kid(u,tf,'tfhd');if(!h||be(u,h.b+4)!==id)continue;const fl=be(u,h.b)&0xffffff;let p=h.b+8,base=mf.s,dd=tx?be(u,tx.b+12):0,ds=tx?be(u,tx.b+16):0;
  if(fl&1){base=be64(u,p);p+=8}if(fl&2)p+=4;if(fl&8){dd=be(u,p);p+=4}if(fl&16)ds=be(u,p);let at=base;
  for(const rn of boxes(u,tf.b,tf.e).filter(b=>b.t==='trun')){const f=be(u,rn.b)&0xffffff,n=be(u,rn.b+4);let q=rn.b+8;if(f&1){at=base+(be(u,q)|0);q+=4}if(f&4)q+=4;for(let i=0;i<n;i++){let d=dd,s=ds;if(f&256){d=be(u,q);q+=4}if(f&512){s=be(u,q);q+=4}if(f&1024)q+=4;if(f&2048)q+=4;off.push(at);size.push(s);dur.push(d);at+=s}}}
 if(!off.length||off[off.length-1]+size[size.length-1]>u.length)return null;
 const codec=str(u,sd.b+12,4),r={kind:'mp4',video,codec,scale,off,size,dur,stsd:u.slice(sd.s,sd.e),bytes:size.reduce((a,b)=>a+b,0),sec:dur.reduce((a,b)=>a+b,0)/scale};
 if(codec==='mp4a'){let p=-1;for(let i=sd.b;i<sd.e-4;i++)if(u[i]===101&&u[i+1]===115&&u[i+2]===100&&u[i+3]===115){p=i+8;break}
  const len=()=>{let n=0,b;do{b=u[p++];n=n<<7|b&127}while(b&128);return n};
  if(p>0&&u[p++]===3){len();p+=3;if(u[p++]===4){len();const ot=u[p];p+=13;if((ot===0x40||ot===0x67)&&u[p++]===5){len();const a=u[p],b=u[p+1],aot=a>>3,sf=(a&7)<<1|b>>7,ch=b>>3&15;if([1,2,5,29].includes(aot)&&sf<13){r.adts={sf,ch:ch||2};r.sr=RT[sf]}}}}}
 return r}
function m4a(u,m){ // 音の部分だけを、音質を変えずに新しいM4Aへ移す
 const B=(t,...a)=>{const c=cat(a),o=new Uint8Array(8+c.length);new DataView(o.buffer).setUint32(0,o.length);for(let i=0;i<4;i++)o[4+i]=t.charCodeAt(i);o.set(c,8);return o};
 const W=(...a)=>{const o=new Uint8Array(a.length*4),v=new DataView(o.buffer);a.forEach((x,i)=>v.setUint32(i*4,x>>>0));return o},T=s=>Uint8Array.from(s,c=>c.charCodeAt(0));
 const n=m.size.length,total=m.dur.reduce((a,b)=>a+b,0),ms=Math.round(total/m.scale*1000),PC=48,nc=Math.ceil(n/PC),mat=[65536,0,0,0,65536,0,0,0,1073741824],tt=[];
 for(const d of m.dur){const l=tt[tt.length-1];if(l&&l[1]===d)l[0]++;else tt.push([1,d])}
 const table=a=>{const o=new Uint8Array(a.length*4),v=new DataView(o.buffer);for(let i=0;i<a.length;i++)v.setUint32(i*4,a[i]);return o};
 const last=n-(nc-1)*PC,sc=last===PC||nc===1?[[1,nc===1?last:PC,1]]:[[1,PC,1],[nc,last,1]];
 const ftyp=B('ftyp',T('M4A '),W(0),T('M4A mp42isom'));
 const moov=st=>B('moov',B('mvhd',W(0,0,0,1000,ms,65536,16777216,0,0,...mat,0,0,0,0,0,0,2)),B('trak',B('tkhd',W(7,0,0,1,0,ms,0,0,0,16777216,...mat,0,0)),B('mdia',B('mdhd',W(0,0,0,m.scale,total,0x55c40000)),B('hdlr',W(0,0),T('soun'),W(0,0,0),T('Sound\0')),B('minf',B('smhd',W(0,0)),B('dinf',B('dref',W(0,1),B('url ',W(1)))),B('stbl',m.stsd,B('stts',W(0,tt.length),table(tt.flat())),B('stsc',W(0,sc.length),table(sc.flat())),B('stsz',W(0,0,n),table(m.size)),B('stco',W(0,nc),table(st)))))));
 const st=new Array(nc).fill(0),head=ftyp.length+moov(st).length+8;let p=head;for(let i=0;i<n;i++){if(i%PC===0)st[i/PC]=p;p+=m.size[i]}
 const o=new Uint8Array(p),mv=moov(st);o.set(ftyp,0);o.set(mv,ftyp.length);new DataView(o.buffer).setUint32(head-8,p-head+8);o.set(T('mdat'),head-4);p=head;for(let i=0;i<n;i++){o.set(u.subarray(m.off[i],m.off[i]+m.size[i]),p);p+=m.size[i]}return o.buffer}

/* ---- MP3・AAC・WAV ---- */
const BR=[[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320],[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160]],SR=[44100,48000,32000];
const mh=(u,p)=>{if(u[p]!==255||(u[p+1]&0xe6)!==0xe2)return null;const v=u[p+1]>>3&3,b=u[p+2]>>4,s=u[p+2]>>2&3;if(v===1||b===0||b===15||s===3)return null;const one=v===3,sr=SR[s]/(one?1:v===2?2:4);return{sr,spf:one?1152:576,z:Math.floor((one?144:72)*BR[one?0:1][b]*1000/sr)+(u[p+2]>>1&1),one,mono:u[p+3]>>6===3}};
function mp3(u){let p=0;if(str(u,0,3)==='ID3')p=10+(u[6]<<21|u[7]<<14|u[8]<<7|u[9]);const off=[],size=[];let f0=null,bad=0;
 while(p+4<u.length){const h=mh(u,p);if(h&&(f0?h.sr===f0.sr&&h.one===f0.one:(()=>{const q=mh(u,p+h.z);return q&&q.sr===h.sr})())&&p+h.z<=u.length){if(!f0){f0=h;const x=p+4+(h.one?h.mono?17:32:h.mono?9:17),t=str(u,x,4);if(t==='Xing'||t==='Info'){p+=h.z;continue}}off.push(p);size.push(h.z);p+=h.z}else{p++;if(!off.length&&++bad>2e5)return null}}
 return off.length>10?{kind:'mp3',sr:f0.sr,off,size,fd:f0.spf/f0.sr,sec:off.length*f0.spf/f0.sr}:null}
function aac(u){const off=[],size=[];let p=str(u,0,3)==='ID3'?10+(u[6]<<21|u[7]<<14|u[8]<<7|u[9]):0,sf=-1;while(p+7<u.length){if(u[p]!==255||(u[p+1]&0xf6)!==0xf0)break;const z=(u[p+3]&3)<<11|u[p+4]<<3|u[p+5]>>5;if(z<7)break;if(sf<0)sf=u[p+2]>>2&15;off.push(p);size.push(z);p+=z}
 const r=RT[sf];return off.length>10&&r?{kind:'aac',sr:r,off,size,fd:1024/r,sec:off.length*1024/r}:null}
function wav(u){const v=new DataView(u.buffer,u.byteOffset,u.length);let p=12,f=null;while(p+8<=u.length){const t=str(u,p,4),z=v.getUint32(p+4,true);if(t==='fmt ')f={s:p+8,z,al:v.getUint16(p+20,true),sr:v.getUint32(p+12,true)};if(t==='data'&&f&&f.al&&f.sr){const n=Math.min(z,u.length-p-8),per=Math.round(f.sr/50)*f.al,off=[],size=[];for(let i=0;i<n;i+=per){off.push(p+8+i);size.push(Math.min(per,n-i))}return{kind:'wav',sr:f.sr,off,size,fd:per/f.al/f.sr,sec:n/f.al/f.sr,f}}p+=8+z+(z&1)}return null}
function read(buf){const u=new Uint8Array(buf);try{if(str(u,4,4)==='ftyp')return mp4(u);if(str(u,0,4)==='RIFF')return wav(u);return aac(u)||mp3(u)}catch{return null}}

/* frames i〜j を、それだけで鳴らせる小さなファイルにする */
function piece(u,m,i,j){const a=[];if(m.kind==='mp4')for(;i<j;i++){const z=m.size[i]+7,{sf,ch}=m.adts;a.push(Uint8Array.of(255,0xf1,1<<6|sf<<2|ch>>2,(ch&3)<<6|z>>11,z>>3&255,(z&7)<<5|31,0xfc),u.subarray(m.off[i],m.off[i]+m.size[i]))}
 else{if(m.kind==='wav'){let n=0;for(let k=i;k<j;k++)n+=m.size[k];const h=new Uint8Array(20),v=new DataView(h.buffer);h.set([82,73,70,70]);v.setUint32(4,20+m.f.z+n,true);h.set([87,65,86,69,102,109,116,32],8);v.setUint32(16,m.f.z,true);const d=new Uint8Array(8);d.set([100,97,116,97]);new DataView(d.buffer).setUint32(4,n,true);a.push(h,u.subarray(m.f.s,m.f.s+m.f.z),d)}for(;i<j;i++)a.push(u.subarray(m.off[i],m.off[i]+m.size[i]))}return cat(a).buffer}
// もとの細かさ（サンプリング周波数）に合わせる。半端な変換をしないほうが、つなぎ目がぴったり合う
const rateOf=r=>[44100,22050,11025,88200].includes(r)?44100:[48000,24000,12000,96000].includes(r)?48000:[32000,16000,8000,64000].includes(r)?32000:44100;
const canEncode=m=>!!m&&(m.kind!=='mp4'||!!m.adts);

async function encode(buf,m,{kbps,ch},step,stopped){const u=new Uint8Array(buf),R=rateOf(m.sr),Ctx=self.OfflineAudioContext||self.webkitOfflineAudioContext,ctx=new Ctx(2,1,R),fd=m.fd||m.sec/m.off.length,N=m.off.length,per=Math.max(1,Math.round(40/fd)),pre=Math.ceil(.7/fd),post=Math.ceil(.4/fd);
 const w=new Worker('lame-worker.js'),ask=(msg,t)=>new Promise((ok,ng)=>{w.onmessage=e=>e.data.error?ng(Error(e.data.error)):ok(e.data.u);w.onerror=()=>ng(Error('worker'));w.postMessage(msg,t||[])}),out=[],W=6000;let tail=null,shift=0,made=0;
 try{await ask({type:'start',ch,rate:R,kbps});
  for(let a=0;a<N;a+=per){if(stopped())throw Error('stop');const z=Math.min(N,a+per),s=Math.max(0,a-pre),last=z>=N,part=piece(u,m,s,Math.min(N,z+post));
   const d=await new Promise((ok,ng)=>{const q=ctx.decodeAudioData(part,ok,ng);q&&q.then&&q.then(ok,ng)}),l=d.getChannelData(0),r=d.numberOfChannels>1?d.getChannelData(1):l;
   // つなぎ目：前の終わりと同じ波の形を探して、ずれなくつなぐ
   let from=0;if(a>0){const p0=Math.round((a-s)*fd*R)-W;let e0=0;for(let i=0;i<W;i+=2)e0+=tail[i]*tail[i];if(e0>1e-3){let best=-1,at=0;for(let k=-3200;k<=3200;k++){const p=p0+k;if(p<0||p+W>l.length)continue;let c=0,e=0;for(let i=0;i<W;i+=2){const x=l[p+i];c+=x*tail[i];e+=x*x}const v=c/Math.sqrt(e*e0+1e-12);if(v>best){best=v;at=k}}if(best>.8)shift=at}from=Math.max(0,p0+shift+W)}
   const want=Math.round(z*fd*R)-made,to=last?l.length:Math.min(l.length,from+want);if(to<=from)break;
   let L=l.slice(from,to),Q=null;tail=l.slice(Math.max(0,to-W),to);if(tail.length<W)tail=cat32(new Float32Array(W-tail.length),tail);made+=to-from;
   if(ch===2)Q=r.slice(from,to);else if(r!==l)for(let i=0;i<L.length;i++)L[i]=(L[i]+r[from+i])/2;
   out.push(await ask({type:'pcm',L,R:Q},Q?[L.buffer,Q.buffer]:[L.buffer]));step(z/N)}
  out.push(await ask({type:'end'}))}finally{w.terminate()}
 if(Math.abs(made/R-m.sec)>Math.max(1,m.sec*.01))throw Error('length');return cat(out).buffer}
const cat32=(a,b)=>{const o=new Float32Array(a.length+b.length);o.set(a);o.set(b,a.length);return o};

/* ---- 話し声をさがす ---- */
const FR=512/16000;
async function pcm16(u,m,a,b){ // a〜b秒（aは負でもよい）の音を16kHz・モノラルで返す
 const fd=m.fd||m.sec/m.off.length,N=m.off.length,i=Math.max(0,Math.floor((a-1.6)/fd)),j=Math.min(N,Math.ceil((b+.3)/fd)),o=new Float32Array(Math.round((b-a)*16000));if(j-i<3)return o;const part=piece(u,m,i,j),Ctx=self.OfflineAudioContext||self.webkitOfflineAudioContext;let R=16000,ctx;try{ctx=new Ctx(1,1,R)}catch{R=48000;ctx=new Ctx(1,1,R)}
 const d=await new Promise((ok,ng)=>{const q=ctx.decodeAudioData(part,ok,ng);q&&q.then&&q.then(ok,ng)}),k=R/16000,C=d.numberOfChannels,s=Math.round((a-i*fd)*16000),L=Math.floor(d.length/k);for(let c=0;c<C;c++){const y=d.getChannelData(c);for(let q=Math.max(0,-s),e=Math.min(o.length,L-s);q<e;q++){let v=0;for(let z=0;z<k;z++)v+=y[(q+s)*k+z];o[q]+=v/k/C}}return o}
const call=(w,msg,t)=>new Promise((ok,ng)=>{w.onmessage=e=>e.data.error?ng(Error(e.data.error)):ok(e.data.u);w.onerror=()=>ng(Error('worker'));w.postMessage(msg,t||[])});
async function hear(u,m,a,b,w){ // a〜b秒の「話し声らしさ」を 0.032秒ごとに返す（1.28秒前から聞かせて耳を慣らす）
 const x=await pcm16(u,m,a-40*FR,b),r=await call(w,x,[x.buffer]);return r.slice(40,40+Math.round((b-a)/FR))}
// 音の指紋を作る／同じ音が続く区間をさがす
async function finger(buf,m,step,stopped,from=0,to=m.sec){const u=new Uint8Array(buf),w=new Worker('finger-worker.js'),out=[],n=Math.floor((to-from)/FR),S=1500;try{for(let i=0;i<n;i+=S){if(stopped())throw Error('stop');const k=Math.min(S,n-i),a=from+i*FR,x=await pcm16(u,m,a-4*FR,a+k*FR+.256);out.push(await call(w,{type:'fp',pcm:x,n:k},[x.buffer]));step(Math.min(1,(i+k)/n))}}finally{w.terminate()}
 const o=new Uint32Array(n);let p=0;for(const x of out){o.set(x,p);p+=x.length}return o}
// 一度にくらべられる量には限りがあるので、多いときは約9時間分ずつの組に分けて、すべての組み合わせをくらべる
async function same(fps,nt,min){const LIM=1e6,sum=a=>a.reduce((n,i)=>n+fps[i].length,0),pack=l=>{const r=[];let c=[];for(const i of l){if(c.length&&sum(c)+fps[i].length>LIM){r.push(c);c=[]}c.push(i)}if(c.length)r.push(c);return r},all=fps.map((_,i)=>i),tg=pack(all.slice(0,nt)),ot=pack(all.slice(nt)),R=all.slice(0,nt).map(()=>[]),w=new Worker('finger-worker.js');
 const run=async(a,b,n)=>{const ids=[...a,...b],r=await call(w,{type:'match',fps:ids.map(i=>fps[i]),nt:n,min});r.forEach((x,k)=>R[ids[k]].push(...x))};
 try{if(sum(all)<=2*LIM)await run(all.slice(0,nt),all.slice(nt),nt);else for(let i=0;i<tg.length;i++){if(tg.length===1&&!ot.length)await run(tg[0],[],tg[0].length);for(let j=i+1;j<tg.length;j++)await run(tg[i],tg[j],tg[i].length+tg[j].length);for(const o of ot)await run(tg[i],o,tg[i].length)}}finally{w.terminate()}
 return R.map(r=>{r.sort((x,y)=>x[0]-y[0]);const o=[];for(const[x,y]of r){const l=o[o.length-1];if(l&&x<=l[1]+1)l[1]=Math.max(l[1],y);else o.push([x,y])}return o})}
// 前後5秒に1.5秒以上の声がある所だけを「話している」とみなす（BGMの中の一瞬のまちがいを除く）
function talk(p){const n=p.length,c=new Float32Array(n+1),W=Math.round(5/FR);for(let i=0;i<n;i++)c[i+1]=c[i]+(p[i]>.5?FR:0);const o=[];for(let i=0;i<n;i++)if(p[i]>.5&&c[Math.min(n,i+W)]-c[Math.max(0,i-W)]>=1.5)o.push(i);return o}
async function findEnd(buf,m,step,stopped){const u=new Uint8Array(buf),w=new Worker('vad-worker.js'),E=m.sec,S=30;let P=new Float32Array(0),b=E;try{
 while(b>0&&E-b<1200){if(stopped())throw Error('stop');const a=Math.max(0,b-S),q=await hear(u,m,a,b,w);P=cat32(q,P);b=a;const t=talk(P);step(Math.min(.95,(E-b)/300));
  if(t.length&&(t[t.length-1]*FR>6||b===0)){const last=b+t[t.length-1]*FR+1;return E-last>=10?[last,E]:null}}
 return null}finally{w.terminate()}}
async function findAll(buf,m,step,stopped,min=15){const u=new Uint8Array(buf),w=new Worker('vad-worker.js'),E=m.sec,S=40;let P=[];try{for(let a=0;a<E;a+=S){if(stopped())throw Error('stop');const q=await hear(u,m,a,Math.min(E,a+S),w);P.push(q);step(Math.min(1,(a+S)/E))}
 const n=P.reduce((x,y)=>x+y.length,0),all=new Float32Array(n);let k=0;for(const q of P){all.set(q,k);k+=q.length}const t=talk(all).map(i=>i*FR),r=[];if(!t.length)return r;if(t[0]-.6>=min)r.push([0,t[0]-.6]);for(let i=1;i<t.length;i++)if(t[i]-t[i-1]>=min+1.6)r.push([t[i-1]+1,t[i]-.6]);const l=t[t.length-1]+1;if(E-l>=10)r.push([l,E]);return r}finally{w.terminate()}}

/* ---- いらない部分を切り取る（音は作り直さないので、音質は変わらない） ---- */
function trim(buf,m,cuts){const u=new Uint8Array(buf),N=m.off.length,keep=[];let t=0;const fd=m.fd||0;for(let i=0;i<N;i++){const d=m.kind==='mp4'?m.dur[i]/m.scale:fd,c=t+d/2;if(!cuts.some(([a,b])=>c>=a&&c<b))keep.push(i);t+=d}
 if(keep.length<20)throw Error('empty');const off=keep.map(i=>m.off[i]),size=keep.map(i=>m.size[i]);if(m.kind==='mp4')return{buf:m4a(u,{...m,off,size,dur:keep.map(i=>m.dur[i])}),type:'audio/mp4',ext:'m4a'};
 const body=off.map((o,i)=>u.subarray(o,o+size[i])),n=size.reduce((a,b)=>a+b,0);if(m.kind==='aac')return{buf:cat(body).buffer,type:'audio/aac',ext:'aac'};
 if(m.kind==='wav'){const h=new Uint8Array(20),v=new DataView(h.buffer);h.set([82,73,70,70]);v.setUint32(4,20+m.f.z+n,true);h.set([87,65,86,69,102,109,116,32],8);v.setUint32(16,m.f.z,true);const d=new Uint8Array(8);d.set([100,97,116,97]);new DataView(d.buffer).setUint32(4,n,true);return{buf:cat([h,u.subarray(m.f.s,m.f.s+m.f.z),d,...body]).buffer,type:'audio/wav',ext:'wav'}}
 // MP3は先頭に「全体の長さ」を書いた枠を付ける（付けないと、長さが正しく出ないことがある）
 const hd=u.slice(off[0],off[0]+4);hd[1]|=1;let q=null;for(let b=1;b<15;b++){hd[2]=hd[2]&12|b<<4;q=mh(hd,0);if(q&&q.z>=200)break}const x=new Uint8Array(q.z),v=new DataView(x.buffer),s=4+(q.one?q.mono?17:32:q.mono?9:17);x.set(hd);x.set([88,105,110,103],s);v.setUint32(s+4,7);v.setUint32(s+8,size.length);v.setUint32(s+12,n+q.z);let acc=q.z,i=0;for(let k=0;k<100;k++){const to=Math.floor(size.length*k/100);while(i<to)acc+=size[i++];x[s+16+k]=Math.min(255,Math.floor(acc/(n+q.z)*256))}
 return{buf:cat([x,...body]).buffer,type:'audio/mpeg',ext:'mp3'}}

return{read,canEncode,finger,same,findEnd,findAll,trim,m4a:(buf,m)=>m4a(new Uint8Array(buf),m),encode};
})();
