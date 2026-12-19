'use strict';
// Формат без заголовка: [кількість, R, G, B], серія не довша за 255 пікселів.
function rle(data){
  const bytes=new Uint8Array(data.length/3*4);
  let at=0;
  for(let i=0;i<data.length;){
    let n=1;
    while(n<255 && i+3*n<data.length &&
      data[i]===data[i+3*n] && data[i+1]===data[i+3*n+1] && data[i+2]===data[i+3*n+2]) n++;
    bytes[at++]=n;
    for(let j=0;j<3;j++)bytes[at++]=data[i+j];
    i+=3*n;
  }
  return bytes.slice(0,at);
}
function unrle(bytes){
  const out=[];
  for(let i=0;i<bytes.length;i+=4)
    for(let j=0;j<bytes[i];j++)out.push(bytes[i+1],bytes[i+2],bytes[i+3]);
  return Uint8Array.from(out);
}
// 16-бітні коди (старший байт перший). Заповнений словник фіксується.
function lzw(data){
  if(!data.length)return new Uint8Array();
  const codes=new Uint8Array(2*data.length), dict=new Map();
  let at=0,next=256,w=data[0];
  function emit(v){codes[at++]=v>>8;codes[at++]=v&255;}
  for(let i=1;i<data.length;i++){
    const c=data[i],key=w*256+c;
    if(dict.has(key))w=dict.get(key);
    else{
      emit(w);
      if(next<65536)dict.set(key,next++);
      w=c;
    }
  }
  emit(w);
  return codes.slice(0,at);
}
function unlzw(bytes){
  if(!bytes.length)return new Uint8Array();
  const dict=Array.from({length:256},(_,i)=>[i]);
  let last=dict[bytes[0]*256+bytes[1]];
  const out=last.slice();
  for(let i=2;i<bytes.length;i+=2){
    const code=bytes[i]*256+bytes[i+1];
    const word=code===dict.length?last.concat(last[0]):dict[code];
    if(!word)throw Error('Пошкоджений код LZW');
    out.push(...word);
    if(dict.length<65536)dict.push(last.concat(word[0]));
    last=word;
  }
  return Uint8Array.from(out);
}
function rgb24(canvas){
  const {width:w,height:h}=canvas;
  const src=canvas.getContext('2d').getImageData(0,0,w,h).data;
  const dst=new Uint8Array(3*w*h);
  for(let i=0,j=0;i<src.length;i++)if(i%4!==3)dst[j++]=src[i];
  return dst;
}
function jpeg(canvas,q){
  return new Promise((ok,fail)=>canvas.toBlob(b=>b&&b.type==='image/jpeg'?ok(b):fail(Error('JPEG недоступний')),'image/jpeg',q));
}
async function psnr(original,blob){
  const bitmap=await createImageBitmap(blob);
  const temp=document.createElement('canvas');
  temp.width=bitmap.width; temp.height=bitmap.height;
  temp.getContext('2d').drawImage(bitmap,0,0); bitmap.close();
  const decoded=rgb24(temp);
  let sum=0;
  for(let i=0;i<original.length;i++)sum+=(original[i]-decoded[i])**2;
  return 10*Math.log10(255**2*original.length/sum);
}
async function measure(canvas,q,runs){
  const rgb=rgb24(canvas), result=[];
  for(const [name,encode,decode] of [['RLE',()=>rle(rgb),unrle],['LZW',()=>lzw(rgb),unlzw],['JPEG',()=>jpeg(canvas,q),null]]){
    await encode();
    const times=[];
    let data;
    for(let i=0;i<runs;i++){
      const t=performance.now();
      data=await encode();
      times.push(performance.now()-t);
    }
    const ms=times.sort((a,b)=>a-b)[Math.floor(runs/2)];
    let quality='Точно';
    if(decode){
      const back=decode(data);
      if(back.length!==rgb.length||!back.every((v,i)=>rgb[i]===v))throw Error(name+' не пройшов перевірку');
    }else quality=(await psnr(rgb,data)).toFixed(2)+' дБ';
    const blob=decode?new Blob([data]):data;
    result.push({name,before:rgb.length,after:blob.size,ms,quality,blob});
  }
  return result;
}
