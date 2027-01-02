// 同じ音（CM・ジングルなど）をさがす係（裏で動く）
// 音を0.032秒ごとの「指紋」（32ビットの数）に変え、ほかの回の指紋と比べて、同じ並びが続く所を見つける
const F=2048,HOP=256,B=33,BK=4,CO=Float64Array.from({length:F/2},(_,i)=>Math.cos(2*Math.PI*i/F)),SI=Float64Array.from({length:F/2},(_,i)=>-Math.sin(2*Math.PI*i/F)),WN=Float64Array.from({length:F},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/F)),L2=Math.log2(F),RV=Uint16Array.from({length:F},(_,i)=>{let r=0;for(let b=0;b<L2;b++)r|=(i>>b&1)<<(L2-1-b);return r}),ED=Array.from({length:B+1},(_,i)=>Math.round(300*Math.pow(10,i/B)*F/8000)),re=new Float64Array(F),im=new Float64Array(F);
function fft(){for(let n=2;n<=F;n<<=1){const h=n>>1,q=F/n;for(let j=0;j<h;j++){const c=CO[j*q],d=SI[j*q];for(let a=j;a<F;a+=n){const b=a+h,u=re[b]*c-im[b]*d,v=re[b]*d+im[b]*c;re[b]=re[a]-u;im[b]=im[a]-v;re[a]+=u;im[a]+=v}}}}
// pcm：16kHz。先頭に BK コマ分、後ろに1コマ分の余りを付けて渡す
function prints(p,n){const y=new Float32Array(p.length>>1);for(let i=0;i<y.length;i++)y[i]=(p[2*i]+p[2*i+1])/2;const T=n+BK,E=new Float32Array(T*B),S=new Float32Array(T);
 for(let t=0;t<T;t+=2){for(let i=0;i<F;i++){const w=WN[i],r=RV[i];re[r]=(y[t*HOP+i]||0)*w;im[r]=t+1<T?(y[(t+1)*HOP+i]||0)*w:0}fft();
  for(let b=0;b<B;b++){let u=0,v=0;for(let k=ED[b];k<Math.max(ED[b]+1,ED[b+1]);k++){const a=re[k],c=im[k],d=re[F-k],e=im[F-k];u+=(a+d)*(a+d)+(c-e)*(c-e);v+=(c+e)*(c+e)+(d-a)*(d-a)}E[t*B+b]=u/4;S[t]+=u/4;if(t+1<T){E[(t+1)*B+b]=v/4;S[t+1]+=v/4}}}
 const o=new Uint32Array(n);for(let t=0;t<n;t++){const a=(t+BK)*B,b=t*B;if(S[t+BK]<.02)continue;let h=0;for(let k=0;k<32;k++)h=h<<1|(E[a+k]-E[a+k+1]-E[b+k]+E[b+k+1]>0?1:0);o[t]=h>>>0||1}return o}
const PC=Uint8Array.from({length:65536},(_,i)=>{let n=0;while(i){n+=i&1;i>>=1}return n}),df=(a,b)=>{if(!a||!b)return 16;const x=a^b;return PC[x&65535]+PC[x>>>16]};
// fps の先頭 nt 個について、どこかほかの所と同じ音が min 秒以上続く区間を返す
function match(fps,nt,min){const H=.032,tot=fps.reduce((a,f)=>a+f.length,0),own=new Uint16Array(tot),st=[];let p=0;fps.forEach((f,i)=>{st.push(p);own.fill(i,p,p+f.length);p+=f.length});
 const K=new Float64Array(tot);let m=0;fps.forEach((f,i)=>{for(let j=0;j<f.length;j++)if(f[j])K[m++]=f[j]*2097152+st[i]+j});const Q=K.subarray(0,m).sort(),hit=new Map,NS=fps.length;
 for(let i=0;i<m;){const h=Math.floor(Q[i]/2097152);let j=i+1;while(j<m&&Math.floor(Q[j]/2097152)===h)j++;if(j-i>1&&j-i<=130)for(let x=i;x<j;x++){const gx=Q[x]-h*2097152,a=own[gx];if(a>=nt)continue;for(let y=i;y<j;y++){const gy=Q[y]-h*2097152,b=own[gy];if(x===y||(b<nt&&b<a))continue;const d=(gy-st[b])-(gx-st[a]);if(a===b&&d<940)continue;const k=(a*NS+b)*4194304+d+2097152;hit.set(k,(hit.get(k)||0)+1)}}i=j}
 const R=fps.slice(0,nt).map(()=>[]),W=47,lim=.31*32;
 for(const[k,c]of hit){if(c<2&&!((hit.get(k-1)||0)+(hit.get(k+1)||0)))continue;const n0=hit.get(k-1)||0,n1=hit.get(k+1)||0;if(n0>c||n1>=c&&n1>c)continue;if(c+n0+n1<3)continue;
  const pr=Math.floor(k/4194304),d=k-pr*4194304-2097152,a=Math.floor(pr/NS),b=pr%NS,A=fps[a],C=fps[b],s=Math.max(0,-d),e=Math.min(A.length,C.length-d),n=e-s;if(n<min/H)continue;
  // 前後1.5秒をならして、ちがいの割合が31%より小さい所を「同じ音」とみなす
  const cs=new Float64Array(n+1);for(let i=0;i<n;i++)cs[i+1]=cs[i]+df(A[s+i],C[s+i+d]);let on=-1;for(let i=0;i<=n;i++){const lo=Math.max(0,i-W),hi=Math.min(n,i+W+1),ok=i<n&&(cs[hi]-cs[lo])/(hi-lo)<lim;if(ok&&on<0)on=i;if(!ok&&on>=0){if((i-on)*H>=min){R[a].push([s+on,s+i]);if(b<nt)R[b].push([s+on+d,s+i+d])}on=-1}}}
 return R.map(r=>{r.sort((x,y)=>x[0]-y[0]);const o=[];for(const[x,y]of r){const l=o[o.length-1];if(l&&x<=l[1]+30)l[1]=Math.max(l[1],y);else o.push([x,y])}return o.map(([x,y])=>[x*H+.06,y*H+.12])})}
if(typeof WorkerGlobalScope!=='undefined')onmessage=e=>{const d=e.data;try{if(d.type==='fp'){const u=prints(d.pcm,d.n);postMessage({ok:1,u},[u.buffer])}else postMessage({ok:1,u:match(d.fps,d.nt,d.min)})}catch(x){postMessage({error:String(x)})}};
