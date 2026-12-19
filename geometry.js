'use strict';
// Усі координати до растеризації зберігаємо як дійсні числа.
function line(x,y,u,v,put) {
  const dx=Math.abs(u-x), sx=x<u?1:-1;
  const dy=-Math.abs(v-y), sy=y<v?1:-1;
  let e=dx+dy;
  while(true) {
    put(x,y);
    if(x===u && y===v) break;
    const e2=2*e;
    if(e2>=dy){e+=dy; x+=sx;}
    if(e2<=dx){e+=dx; y+=sy;}
  }
}

function koch(a,b,n,emit) {
  if(!n){emit(a,b); return;}
  const x=(b[0]-a[0])/3, y=(b[1]-a[1])/3;
  const p=[a[0]+x,a[1]+y], q=[a[0]+2*x,a[1]+2*y];
  const k=Math.sqrt(3)/2;
  const t=[p[0]+x/2+k*y,p[1]+y/2-k*x];
  koch(a,p,n-1,emit); koch(p,t,n-1,emit);
  koch(t,q,n-1,emit); koch(q,b,n-1,emit);
}

function transform([x,y],cx,cy,s,deg,tx,ty) {
  const rad=deg*Math.PI/180;
  const c=Math.cos(rad), h=Math.sin(rad);
  x-=cx; y-=cy;
  return [cx+s*(c*x-h*y)+tx,cy+s*(h*x+c*y)+ty];
}

function segments(type,n) {
  const result=[], add=(a,b)=>result.push([a,b]);
  if(type===1){
    const tri=[[360,54],[360+98*Math.sqrt(3),348],[360-98*Math.sqrt(3),348]];
    tri.forEach((a,i)=>koch(a,tri[(i+1)%3],n,add));
  }else{
    const v=[[107,202],[195,94],[525,94],[613,202],[360,416],
             [264,202],[456,202],[360,94]];
    for(const [i,j] of [[0,1],[1,2],[2,3],[3,4],[4,0],[0,3],
      [1,5],[5,7],[7,6],[6,2],[5,4],[6,4]]) add(v[i],v[j]);
  }
  return result;
}

function raster(canvas,edges,project,color,size,grid=false) {
  const {width:w,height:h}=canvas, ctx=canvas.getContext('2d');
  ctx.fillStyle='#101f30'; ctx.fillRect(0,0,w,h);
  if(grid){
    ctx.fillStyle='#203245';
    for(let x=0;x<w;x+=20)ctx.fillRect(x,0,1,h);
    for(let y=10;y<h;y+=20)ctx.fillRect(0,y,w,1);
  }
  const img=ctx.getImageData(0,0,w,h);
  function put(x,y) {
    const start=-Math.floor((size-1)/2);
    for(let i=start;i<start+size;i++)for(let j=start;j<start+size;j++){
      const a=x+i,b=y+j;
      if(a<0||b<0||a>=w||b>=h)continue;
      const pos=4*(b*w+a);
      for(let k=0;k<3;k++)img.data[pos+k]=color[k];
    }
  }
  for(const [a,b] of edges){
    const p=project(a).map(Math.round), q=project(b).map(Math.round);
    line(...p,...q,put);
  }
  ctx.putImageData(img,0,0);
}

// h у градусах, s і третя компонента у [0,1].
function toHS([r,g,b],hsl){
  r/=255; g/=255; b/=255;
  const m=Math.max(r,g,b),d=m-Math.min(r,g,b),l=m-d/2;
  let h=0;
  if(d) h=m===r?(g-b)/d:m===g?2+(b-r)/d:4+(r-g)/d;
  const s=!d?0:hsl?d/(1-Math.abs(2*l-1)):d/m;
  return [(60*h+360)%360,s,hsl?l:m];
}
function fromHS([h,s,v],hsl){
  const c=(hsl?1-Math.abs(2*v-1):v)*s, m=v-(hsl?c/2:c);
  const x=c*(1-Math.abs((h/60)%2-1));
  const rgb=[[c,x,0],[x,c,0],[0,c,x],[0,x,c],[x,0,c],[c,0,x]][Math.floor(h/60)%6];
  return rgb.map(a=>Math.round(255*(a+m)));
}
function recolor(rgb,light,gain){
  const hsl=toHS(rgb,true);
  hsl[2]=Math.max(0,Math.min(1,hsl[2]+light/100));
  return fromHS(hsl,true).map(v=>Math.min(255,Math.round(v*gain/100)));
}
function convert(rgb,mode,angle){
  if(!mode){
    const [r,g,b]=rgb;
    const y=Math.round(.299*r+.587*g+.114*b);
    return [y,y,y];
  }
  const hs=toHS(rgb,mode===1);
  hs[0]=(hs[0]+angle+360)%360;
  return fromHS(hs,mode===1);
}
