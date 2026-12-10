import {mascotSVG} from "./mascot.mjs?v=5";
import {runnerSVG} from "./guide-motion.mjs?v=1";
// All coordinates are viewport CSS pixels, at the center of the mascot's box.
export const lerp=(a,b,t)=>a+(b-a)*t;
export function routePlan(home,side,main,header,viewport){
 const w=home.width,h=home.height,x=home.left+w/2,y=home.top+h/2;
 const inside=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
 if(w<36||h<36||home.top<0||home.bottom>viewport.height||home.right>viewport.width)return null;
 const gap=main&&side?main.left-side.right:0;
 const laneY=header?header.bottom-31:0;
 const full=gap>=62&&header&&header.top>=0&&header.bottom<=viewport.height&&main.right<=viewport.width&&header.right-header.left>=240;
 if(full){
  const g=(main.left+side.right)/2,finish=header.right-47;
  return [{x,y,w},{x:g,y,w:56},{x:g,y:laneY,w:56},{x:finish,y:laneY,w:76}];
 }
 // If the section is outside the viewport, play a full running loop in the mascot's own card.
 const small=Math.min(w*.65,86);
 return [{x,y,w},{x:inside(x+w*.18,home.left+small/2,home.right-small/2),y:y+6,w:small},{x:inside(x-w*.17,home.left+small/2,home.right-small/2),y:y-8,w:small},{x,y,w:small}];
}
export function pathSegments(points){
 return points.slice(1).map((b,i)=>{const a=points[i],distance=Math.hypot(b.x-a.x,b.y-a.y);return {a,b,ms:Math.max(220,Math.min(2600,distance/310*1000)),face:b.x<a.x?-1:1};});
}
export function samplePath(segments,elapsed){
 if(!segments.length)return null;
 let left=Math.max(0,elapsed);
 for(const {a,b,ms,face} of segments){
  if(left<=ms){const t=Math.min(1,left/ms),u=t*t*(3-2*t);return {x:lerp(a.x,b.x,u),y:lerp(a.y,b.y,u),w:lerp(a.w,b.w,u),face,done:false};}
  left-=ms;
 }
 const last=segments.at(-1);return {...last.b,face:last.face,done:true};
}
export function mountGuide({art,message,petButton}){
 const doc=art.ownerDocument,win=doc.defaultView,walk=doc.getElementById("petWalk");
 art.innerHTML='<span class="guide-seated">'+mascotSVG()+'</span><span class="guide-hearts" aria-hidden="true"><i></i><i></i><i></i></span>';
 const traveler=doc.createElement("div");traveler.className="pet-traveler";traveler.setAttribute("aria-hidden","true");traveler.innerHTML='<div class="traveler-run">'+runnerSVG()+'</div><div class="traveler-sit">'+mascotSVG()+'</div>';
 const phrases={perfil:"Cuéntame cómo es tu día a día.",afinidad:"¡Vamos a conocer tus posibles compañeros!",razas:"Cada raza tiene su propia historia.",comparar:"Comparemos lo que necesita cada perro.",inferir:"Veamos qué encaja con tu vida."};
 const reduced=win.matchMedia("(prefers-reduced-motion: reduce)");
 let tab="perfil",frame=0,generation=0,running=false,idle=0,petTimer=0,lastAction=Date.now(),lastPet=0,previous=null,travel=0;
 function text(){message.textContent=phrases[tab]||phrases.perfil;}
 function stop(){generation++;win.cancelAnimationFrame(frame);frame=0;running=false;traveler.remove();art.classList.remove("is-away");if(walk)walk.disabled=false;}
 function pose(name){traveler.dataset.pose=name;}
 function place(v){traveler.style.width=v.w+"px";traveler.style.transform="translate3d("+v.x+"px,"+v.y+"px,0) translate(-50%,-50%)";traveler.style.setProperty("--face",v.face||1);}
 function eligible(){return !reduced.matches&&!doc.hidden&&!doc.querySelector("dialog[open]")&&art.getBoundingClientRect().width>0;}
 function roam(){
  if(running||!eligible())return false;
  const home=art.getBoundingClientRect(),side=doc.querySelector(".shell>aside")?.getBoundingClientRect(),main=doc.querySelector(".shell>main")?.getBoundingClientRect(),header=doc.querySelector("#"+tab+" > .sectionhead")?.getBoundingClientRect();
  const points=routePlan(home,side,main,win.innerWidth>=900?header:null,{width:win.innerWidth,height:win.innerHeight});if(!points)return false;
  stop();clearTimeout(petTimer);art.classList.remove("is-petted");running=true;if(walk)walk.disabled=true;const ticket=generation;
  const out=pathSegments(points),back=pathSegments([...points].reverse()),outTime=out.reduce((n,s)=>n+s.ms,0),backTime=back.reduce((n,s)=>n+s.ms,0);
  const prep=320,peek=1400,settle=380,total=prep+outTime+peek+backTime+settle;
  doc.body.append(traveler);place({...points[0],face:1});pose("ready");art.classList.add("is-away");message.textContent="¡Voy a dar una vuelta!";
  let start=null;
  function tick(now){
   if(ticket!==generation)return;if(start===null)start=now;const t=now-start;
   if(t<prep){place({...points[0],face:1});pose("ready");}
   else if(t<prep+outTime){pose("run");place(samplePath(out,t-prep));}
   else if(t<prep+outTime+peek){pose("peek");place({...points.at(-1),face:1});}
   else if(t<total-settle){pose("run");place(samplePath(back,t-prep-outTime-peek));}
   else if(t<total){pose("settle");place({...points[0],face:-1});}
   else{stop();text();return;}
   frame=win.requestAnimationFrame(tick);
  }
  frame=win.requestAnimationFrame(tick);return true;
 }
 function schedule(){clearTimeout(idle);idle=setTimeout(()=>{if(Date.now()-lastAction>=16000&&!art.classList.contains("is-petted"))roam();if(!doc.hidden)schedule();},18000);}
 function greet(){
  stop();lastAction=lastPet=Date.now();clearTimeout(petTimer);
  if(!art.classList.contains("is-petted")){art.classList.add("is-petted");}
  message.textContent="¡Me encantan las caricias!";
  petTimer=setTimeout(()=>{art.classList.remove("is-petted");text()},2800);schedule();
 }
 function stroke(e){
  if(e.pointerType==="touch"&&!e.buttons)return;
  const now={x:e.clientX,y:e.clientY};
  if(previous){const d=Math.hypot(now.x-previous.x,now.y-previous.y);if(d<90)travel+=d;}
  previous=now;if(travel>=24&&Date.now()-lastPet>300){travel=0;greet();}
 }
 petButton.addEventListener("click",greet);petButton.addEventListener("pointermove",stroke);
 for(const event of ["pointerleave","pointercancel"])petButton.addEventListener(event,()=>{previous=null;travel=0});
 walk?.addEventListener("click",()=>{lastAction=Date.now();roam();schedule()});
 function setTab(next){const changed=tab!==next;tab=next;lastAction=Date.now();stop();clearTimeout(petTimer);art.classList.remove("is-petted");text();schedule();if(changed){const ticket=generation;win.requestAnimationFrame(()=>{if(ticket===generation)roam()})}}
 function cancelTravel(){if(running){stop();text()}}
 win.addEventListener("resize",cancelTravel);win.addEventListener("scroll",cancelTravel,{passive:true});
 doc.addEventListener("pointerdown",e=>{lastAction=Date.now();if(!petButton.contains(e.target)&&e.target!==walk)cancelTravel()});
 doc.addEventListener("keydown",e=>{lastAction=Date.now();if(e.key==="Escape")cancelTravel()});
 doc.addEventListener("visibilitychange",()=>{if(doc.hidden){cancelTravel();clearTimeout(idle)}else schedule()});
 reduced.addEventListener?.("change",()=>{if(reduced.matches)cancelTravel()});
 schedule();const initial=generation;setTimeout(()=>{if(initial===generation&&!art.classList.contains("is-petted"))roam()},1600);
 return {setTab,greet,roam,stop};
}
