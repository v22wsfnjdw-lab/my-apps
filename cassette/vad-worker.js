// 話し声を見分ける係（裏で動く）。学習ずみモデル Silero VAD（MIT License、https://github.com/snakers4/silero-vad）を、
// 追加の部品なしで動くように書き直したもの。重みは vad.bin。16kHzの音を 512個（0.032秒）ずつ見て、話し声らしさを 0〜1 で返す
let M=null;const CV=[[129,128,1],[128,64,2],[64,64,2],[64,128,1]];
async function load(){if(M)return;const r=await fetch('vad.bin');if(!r.ok)throw Error('vad.bin');const a=new Float32Array(await r.arrayBuffer());let p=0;const t=n=>a.subarray(p,p+=n);M={c:CV.map(([i,o])=>[t(o*3*i),t(o)]),ih:t(512*128),hh:t(512*128),b:t(512),f:t(128),fb:t(1)}}
const HN=Float64Array.from({length:256},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/256)),CO=Float64Array.from({length:128},(_,i)=>Math.cos(2*Math.PI*i/256)),SI=Float64Array.from({length:128},(_,i)=>-Math.sin(2*Math.PI*i/256)),RV=Uint8Array.from({length:256},(_,i)=>{let r=0;for(let b=0;b<8;b++)r|=(i>>b&1)<<(7-b);return r}),re=new Float64Array(256),im=new Float64Array(256);
function mag(x,s,out,o){for(let i=0;i<256;i++){re[RV[i]]=x[s+i]*HN[i];im[i]=0}for(let n=2;n<=256;n<<=1){const h=n>>1,q=256/n;for(let i=0;i<256;i+=n)for(let j=0;j<h;j++){const c=CO[j*q],d=SI[j*q],a=i+j,b=a+h,u=re[b]*c-im[b]*d,v=re[b]*d+im[b]*c;re[b]=re[a]-u;im[b]=im[a]-v;re[a]+=u;im[a]+=v}}for(let k=0;k<129;k++)out[o+k]=Math.sqrt(re[k]*re[k]+im[k]*im[k])}
function conv(x,T,l){const[I,O,S]=CV[l],[w,b]=M.c[l],N=Math.floor((T-1)/S)+1,y=new Float32Array(N*O);for(let n=0;n<N;n++)for(let o=0;o<O;o++){let s=b[o];for(let k=0;k<3;k++){const t=n*S+k-1;if(t<0||t>=T)continue;const wp=(o*3+k)*I,xp=t*I;for(let i=0;i<I;i++)s+=w[wp+i]*x[xp+i]}y[n*O+o]=s>0?s:0}return[y,N]}
const sg=x=>1/(1+Math.exp(-x));
function run(pcm){const n=Math.floor(pcm.length/512),out=new Float32Array(n),x=new Float32Array(640);let h=new Float32Array(128),c=new Float32Array(128);const g=new Float32Array(512),sp=new Float32Array(4*129);
 for(let f=0;f<n;f++){const s=f*512;for(let i=0;i<576;i++)x[i]=s-64+i<0?0:pcm[s-64+i];for(let i=0;i<64;i++)x[576+i]=x[574-i];for(let k=0;k<4;k++)mag(x,k*128,sp,k*129);
  let y=sp,T=4;for(let l=0;l<4;l++)[y,T]=conv(y,T,l);
  for(let o=0;o<512;o++){let a=M.b[o];const p=o*128;for(let i=0;i<128;i++)a+=M.ih[p+i]*y[i]+M.hh[p+i]*h[i];g[o]=a}
  let z=M.fb[0];for(let i=0;i<128;i++){c[i]=sg(g[128+i])*c[i]+sg(g[i])*Math.tanh(g[256+i]);h[i]=sg(g[384+i])*Math.tanh(c[i]);if(h[i]>0)z+=M.f[i]*h[i]}out[f]=sg(z)}
 return out}
if(typeof onmessage!=='undefined'||typeof WorkerGlobalScope!=='undefined')onmessage=async e=>{try{await load();const r=run(e.data);postMessage({ok:1,u:r},[r.buffer])}catch(x){postMessage({error:String(x)})}};
