'use strict';
const $=id=>document.getElementById(id), num=id=>Number($(id).value);
const drawing=$('drawing'),original=$('original'),converted=$('converted');
function slider(parent,id,title,min,max,value,unit='',step=1){
  const label=document.createElement('label');
  label.className='slider';
  label.innerHTML=title+'<output></output><input type="range">';
  const i=label.lastChild;
  Object.assign(i,{id,min,max,step,defaultValue:value,value});
  i.oninput=()=>label.querySelector('output').value=i.value+unit;
  $(parent).append(label);i.oninput();
}
slider('depthRow','depth','Рівень рекурсії',0,5,3);
slider('motion','tx','Зсув X',-360,360,0,' px');
slider('motion','ty','Зсув Y',-250,250,0,' px');
slider('motion','size','Масштаб',10,200,100,' %');
slider('motion','angle','Поворот',-180,180,0,'°');
slider('light','lit','Світлота HSL',-60,60,0,' в.п.');
slider('light','gain','Яскравість RGB',0,200,100,' %');
slider('hueBox','hue','Зсув тону',-180,180,0,'°');
slider('qualityBox','quality','Якість JPEG',5,100,80,' %');
slider('roundBox','rounds','Кількість повторів',1,15,5,'',2);
function download(blob,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),5000);
}
const clean=document.createElement('canvas');
clean.width=drawing.width;clean.height=drawing.height;
function render(){
  const type=$('shape').selectedIndex, edges=segments(type,num('depth'));
  $('depthRow').hidden=!type;
  $('method').textContent=type?'Сніжинка Коха':'Алгоритм Брезенгема';
  $('count').textContent=edges.length+' відрізків  ·  720 × 500';
  const cx=Math.min(719,Math.max(0,num('cx'))),cy=Math.min(499,Math.max(0,num('cy')));
  $('point').textContent='Центр ('+cx+', '+cy+')';
  const ink=$('ink').value.slice(1).match(/../g).map(v=>parseInt(v,16));
  const rgb=recolor(ink,num('lit'),num('gain'));
  $('chip').style.backgroundColor=$('rgb').textContent='rgb('+rgb.join(', ')+')';
  const args=[cx,cy,num('size')/100,num('angle'),num('tx'),num('ty')];
  const project=p=>transform(p,...args);
  raster(drawing,edges,project,rgb,num('thick'),true);
  raster(clean,edges,project,rgb,num('thick'));
  const g=drawing.getContext('2d');
  g.strokeStyle='#ffac56';g.lineWidth=1.7;g.beginPath();g.arc(cx,cy,6,0,Math.PI*2);g.stroke();
  g.fillStyle='#ffac56';g.fillRect(cx-11,cy-1,22,2);g.fillRect(cx-1,cy-11,2,22);
}
$('geometry').oninput=render;
drawing.onclick=e=>{
  const r=drawing.getBoundingClientRect();
  $('cx').value=Math.floor((e.clientX-r.left)*720/r.width);
  $('cy').value=Math.floor((e.clientY-r.top)*500/r.height); render();
};
for(const key of ['cx','cy'])$(key).onchange=()=>{
  $(key).value=Math.max(0,Math.min(+$(key).max,Math.round(num(key))));render();
};
$('reset').onclick=()=>{
  for(const i of $('geometry').querySelectorAll('input')){i.value=i.defaultValue;if(i.oninput)i.oninput();}
  $('thick').selectedIndex=1;render();
};
$('save').onclick=()=>clean.toBlob(b=>download(b,'figure.png'));
$('saveColor').onclick=()=>converted.toBlob(b=>download(b,'converted.png'));
render();

function fitted(image,w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  const g=c.getContext('2d'); g.fillStyle='white';g.fillRect(0,0,w,h);
  g.drawImage(image,0,0,w,h);return c;
}
const names=['Кристал','Сніжинка','Смуги','Градієнт','Квітка','Храм'];
const samples=[];
async function prepare(){
  for(let i=0;i<6;i++){
    const c=document.createElement('canvas');c.width=360;c.height=240;
    const g=c.getContext('2d');
    if(i<2)raster(c,segments(i,3),([x,y])=>[x/2,y/2-5],[97,227,211],2);
    if(i===2)['#153140','#245b70','#28aa9a','#92d5b0','#fce1a6','#f28965'].forEach((v,j)=>{
      g.fillStyle=v;g.fillRect(0,j*40,360,40);
    });
    if(i===3){
      const grad=g.createLinearGradient(0,0,360,240);
      ['#1c2361','#6a51aa','#e26a80','#ffcb7b'].forEach((v,j)=>grad.addColorStop(j/3,v));
      g.fillStyle=grad;g.fillRect(0,0,360,240);
    }
    if(i>=4){
      const img=new Image();img.src=photos[i-4];await img.decode();g.drawImage(img,0,0,360,240);
    }
    samples.push(c);$('source').add(new Option(names[i]));
  }
  $('source').add(new Option('Поточна фігура'));
  $('source').selectedIndex=4; redraw(); thumbs();
}
function redraw(){
  const i=$('source').selectedIndex,source=i===6?clean:samples[i];
  if(!source)return;
  const {width:w,height:h}=source;
  for(const c of [original,converted]){c.width=w;c.height=h;}
  const g=original.getContext('2d');
  g.drawImage(source,0,0);
  const img=g.getImageData(0,0,w,h),data=img.data;
  const mode=$('model').selectedIndex,angle=num('hue');
  for(let p=0;p<data.length;p+=4){
    const rgb=convert([data[p],data[p+1],data[p+2]],mode,angle);
    data.set(rgb,p);
  }
  converted.getContext('2d').putImageData(img,0,0);
  $('hueBox').hidden=!mode;$('mode').textContent=['Gray','HSL → RGB','HSV → RGB'][mode];
  $('colorTip').textContent='Наведіть курсор на зображення для порівняння пікселів. '+(mode?'Нульовий зсув тону відтворює оригінал.':'Сірий рівень обчислено за вагами 0,299 · R + 0,587 · G + 0,114 · B.');
  probe(Math.floor(w/2),Math.floor(h/2));
}
function probe(x,y){
  for(const [id,c] of [['p1',original],['p2',converted]]){
    const rgb=c.getContext('2d').getImageData(x,y,1,1).data.slice(0,3);
    const mode=$('model').selectedIndex;
    let text='('+x+', '+y+')   RGB ('+rgb.join(', ')+')';
    if(mode){
      const [h,s,v]=toHS(rgb,mode===1);
      text+='  ·  '+(mode===1?'HSL':'HSV')+' ('+Math.round(h)+'°, '+Math.round(s*100)+'%, '+Math.round(v*100)+'%)';
    }
    $(id).textContent=text;
  }
}
for(const c of [original,converted])c.onmousemove=e=>{
  const r=c.getBoundingClientRect();
  probe(Math.floor((e.clientX-r.left)*c.width/r.width),Math.floor((e.clientY-r.top)*c.height/r.height));
};
$('model').onchange=redraw;$('source').onchange=redraw;$('hue').addEventListener('input',redraw);
$('upload').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    const img=await createImageBitmap(f), k=Math.min(1,900/img.width,650/img.height);
    samples[7]=fitted(img,Math.max(1,Math.round(img.width*k)),Math.max(1,Math.round(img.height*k)));img.close();
    if($('source').length===7)$('source').add(new Option('Власний файл'));
    $('source').selectedIndex=7;redraw();
  }catch{$('colorTip').textContent='Файл не вдалося прочитати. Оберіть PNG або JPEG.';}
};
function batch(){
  if($('set').selectedIndex)return [[original,'Власний зразок']];
  return samples.slice(0,6).map((c,i)=>[c,names[i]]);
}
function thumbs(){
  $('thumbs').replaceChildren();
  for(const [c,name] of batch()){
    const fig=document.createElement('figure');
    fig.innerHTML='<img alt=""><figcaption></figcaption>';
    fig.firstChild.src=c.toDataURL();fig.lastChild.textContent=name+' · '+c.width+'×'+c.height;
    $('thumbs').append(fig);
  }
}
function clearResults(){
  $('csv').disabled=true;$('rows').replaceChildren();
  $('status').textContent='Виберіть параметри та запустіть вимірювання';
}
$('set').onchange=()=>{clearResults();thumbs();};
for(const id of ['quality','rounds'])$(id).addEventListener('input',clearResults);
let records=[];
$('run').onclick=async()=>{
  const q=num('quality'), runs=num('rounds');
  const locks=document.querySelectorAll('nav button,#set,#run,#quality,#rounds');
  locks.forEach(i=>i.disabled=true);clearResults();records=[];
  try{
    for(const [c,title] of batch()){
      $('status').textContent='Кодування · '+title;
      const list=await measure(c,q/100,runs),min=Math.min(...list.map(r=>r.after));
      for(const r of list){
        const row=$('rows').insertRow();
        const values=[title,r.name,r.before,r.after,(r.before/r.after).toFixed(2),r.ms.toFixed(2),r.quality];
        for(const v of values)row.insertCell().textContent=v;
        records.push([...values,q,runs,c.width,c.height]);
        if(r.after===min)row.cells[3].className='best';
        const a=document.createElement('button');a.textContent='↓';a.title='Завантажити '+r.name;
        a.onclick=()=>download(r.blob,title+'-'+c.width+'x'+c.height+'.'+(r.name==='JPEG'?'jpg':r.name.toLowerCase()));
        row.insertCell().append(a);
      }
    }
    $('status').textContent='Готово · '+records.length+' вимірювань · JPEG '+q+' %';
    $('csv').disabled=false;
  }catch(e){$('status').textContent=e.message;}
  finally{locks.forEach(i=>i.disabled=false);}
};
$('csv').onclick=()=>{
  const lines=['Зображення;Метод;До;Після;Коефіцієнт;мс;Точність;JPEG %;Повторів;Ширина;Висота',...records.map(row=>row.join(';'))];
  download(new Blob(['\uFEFF'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}),'results.csv');
};
const tabs=[...document.querySelectorAll('nav button')];
tabs.forEach((b,i)=>b.onclick=()=>{
  tabs.forEach((el,j)=>el.classList.toggle('on',i===j));
  document.querySelectorAll('section').forEach((s,j)=>s.hidden=i!==j);
  if(i===1)redraw();
  if(i===2){if($('set').selectedIndex)clearResults();thumbs();}
});
const ready=prepare();
