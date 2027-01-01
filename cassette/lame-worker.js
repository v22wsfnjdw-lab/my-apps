// 音をMP3に変える係（画面を止めないように、裏で動かす）。lame.min.js は lamejs 1.2.1（LGPL-3.0、https://github.com/zhuker/lamejs）
importScripts('lame.min.js');
let enc=null;
const i16=f=>{const o=new Int16Array(f.length);for(let i=0;i<f.length;i++){const v=f[i]<-1?-1:f[i]>1?1:f[i];o[i]=v<0?v*32768:v*32767}return o};
onmessage=e=>{const d=e.data;try{
  if(d.type==='start'){enc=new lamejs.Mp3Encoder(d.ch,d.rate,d.kbps);postMessage({ok:1});return}
  const r=d.type==='end'?enc.flush():enc.encodeBuffer(i16(d.L),d.R?i16(d.R):undefined),u=new Uint8Array(r);postMessage({ok:1,u},[u.buffer]);
}catch(x){postMessage({error:String(x)})}};
