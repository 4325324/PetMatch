// Transición entre las tres posiciones del diseño original. Sin dependencias.
const running=new WeakMap();
const easing="cubic-bezier(.4,0,.2,1)";
const duration=1000;
const rect=(node,origin)=>{const r=node.getBoundingClientRect();return {x:r.left-origin.left,y:r.top-origin.top,w:r.width,h:r.height}};
const geometry=r=>({left:r.x+"px",top:r.y+"px",width:r.w+"px",height:r.h+"px"});
const photograph=node=>node.querySelector(".stage-side-photo,.stage-photo .photo");
export function finishCarousel(stage){running.get(stage)?.();}
export function captureCarousel(stage){
 const origin=stage.getBoundingClientRect();
 return [...stage.querySelectorAll(".stage-deck > [data-breed]")].map(node=>{
  const photo=photograph(node),box=rect(node,origin),p=photo?rect(photo,origin):null;
  return {id:node.dataset.breed,slot:Number(node.dataset.slot),box,photo:p,clone:node.cloneNode(true),image:photo?.cloneNode(true)};
 }).filter(x=>x.box.w>0&&x.box.h>0);
}
export function pairCards(before,after,direction,span){
 const step=direction==="backward"?1:-1,used=new Set(),pairs=[];
 for(const a of before){
  const index=after.findIndex((b,i)=>!used.has(i)&&a.id===b.id&&b.slot===a.slot+step);
  if(index>=0){used.add(index);pairs.push({from:a,to:after[index]})}
  else pairs.push({from:a,to:null,offset:step*span});
 }
 after.forEach((b,i)=>{if(!used.has(i))pairs.push({from:null,to:b,offset:-step*span})});
 return pairs;
}
function relativePhoto(p,b){return p?{left:100*(p.x-b.x)/b.w+"%",top:100*(p.y-b.y)/b.h+"%",width:100*p.w/b.w+"%",height:100*p.h/b.h+"%"}:null}
export function animateCarousel(stage,before,direction){
 const after=captureCarousel(stage),deck=stage.querySelector(".stage-deck");
 if(!deck||!before.length||!after.length||typeof stage.animate!=="function")return;
 const layer=document.createElement("div");layer.className="stage-motion-layer";layer.inert=true;layer.setAttribute("aria-hidden","true");
 const animations=[];const play=(el,keys,opts={})=>{const a=el.animate(keys,{duration,easing,fill:"both",...opts});animations.push(a);return a};
 for(const pair of pairCards(before,after,direction,stage.clientWidth*.24)){
  const a=pair.from,b=pair.to,from=a?.box||{...b.box,x:b.box.x+pair.offset},to=b?.box||{...a.box,x:a.box.x+pair.offset};
  const frame=document.createElement("div");frame.className="stage-motion-card";frame.style.zIndex=String(b?.slot===0?4:a?.slot===0?3:2);Object.assign(frame.style,geometry(from));layer.append(frame);
  play(frame,[{...geometry(from),opacity:a?1:0,borderRadius:a?.slot===0?"24px":"18px"},{...geometry(to),opacity:b?1:0,borderRadius:b?.slot===0?"24px":"18px"}]);
  function content(snapshot,entering){
   if(!snapshot)return;
   const clone=snapshot.clone;const p=photograph(clone);if(p)p.style.visibility="hidden";
   clone.classList.add("stage-motion-copy");clone.removeAttribute("data-breed");clone.removeAttribute("data-slot");
   Object.assign(clone.style,{width:snapshot.box.w+"px",height:snapshot.box.h+"px"});frame.append(clone);
   const scale=r=>"scale("+Math.min(r.w/snapshot.box.w,r.h/snapshot.box.h)+")";
   play(clone,[{transform:scale(from)},{transform:scale(to)}]);
   if(a&&b)play(clone,entering?[{opacity:0,offset:0},{opacity:0,offset:.45},{opacity:1,offset:.88},{opacity:1,offset:1}]:[{opacity:1,offset:0},{opacity:1,offset:.04},{opacity:0,offset:.28},{opacity:0,offset:1}],{easing:"linear"});
  }
  content(a,false);content(b,true);
  const img=(a?.image||b?.image);const p1=relativePhoto(a?.photo||b?.photo,a?.box||b?.box),p2=relativePhoto(b?.photo||a?.photo,b?.box||a?.box);
  if(img&&p1&&p2){img.classList.add("stage-motion-photo");img.querySelectorAll("img").forEach(i=>i.loading="eager");Object.assign(img.style,p1);frame.append(img);play(img,[p1,p2]);}
 }
 stage.append(layer);deck.classList.add("stage-motion-hidden");stage.classList.add("carousel-moving");
 let done=false;const finish=()=>{if(done)return;done=true;clearTimeout(timer);layer.remove();deck.classList.remove("stage-motion-hidden");stage.classList.remove("carousel-moving");running.delete(stage);for(const a of animations)a.cancel()};
 const timer=setTimeout(finish,duration+150);running.set(stage,finish);Promise.allSettled(animations.map(a=>a.finished)).then(finish);
}
