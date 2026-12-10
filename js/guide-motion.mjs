import {mascotSVG} from "./mascot.mjs?v=5";
// Local side-profile vector, with articulated legs and rounded shading.
let serial=0;
export function runnerSVG(){
 const id="pgr"+(++serial),g=n=>"url(#"+id+n+")";
 return '<svg class="pet-run-svg" viewBox="0 0 340 230" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs>'+
 '<radialGradient id="'+id+'coat" cx=".32" cy=".22" r=".9"><stop stop-color="#f4c99a"/><stop offset=".55" stop-color="#d99b61"/><stop offset="1" stop-color="#9b5a35"/></radialGradient>'+
 '<radialGradient id="'+id+'cream" cx=".3" cy=".2" r=".85"><stop stop-color="#fff9e9"/><stop offset=".56" stop-color="#f4dfbd"/><stop offset="1" stop-color="#c3a078"/></radialGradient>'+
 '<linearGradient id="'+id+'ear" x2=".8" y2="1"><stop stop-color="#e4ad75"/><stop offset="1" stop-color="#8d4e30"/></linearGradient>'+
 '<linearGradient id="'+id+'green" x2=".7" y2="1"><stop stop-color="#9cba72"/><stop offset="1" stop-color="#3d6945"/></linearGradient>'+
 '<radialGradient id="'+id+'shade"><stop stop-color="#17251b" stop-opacity=".26"/><stop offset="1" stop-color="#17251b" stop-opacity="0"/></radialGradient></defs>'+
 '<ellipse class="pr-shadow" cx="169" cy="204" rx="141" ry="17" fill="'+g("shade")+'"/>'+
 '<g class="pr-body">'+
 '<g class="pr-tail"><path d="M77 111C47 116 22 100 20 75Q18 60 30 61Q42 62 44 79Q52 98 78 92Z" fill="'+g("coat")+'"/><path d="M21 75Q16 61 28 59Q42 60 43 76L37 91Q24 86 21 75Z" fill="'+g("cream")+'"/></g>'+
 '<g class="pr-leg pr-back-far"><path d="M92 129Q112 128 110 148L92 171 107 190Q110 199 94 199Q83 198 77 187L64 172 77 139Z" fill="#ad794d"/></g>'+
 '<g class="pr-leg pr-front-far"><path d="M214 128Q234 124 236 146L241 181Q258 184 254 195Q248 202 229 196L218 181 205 144Z" fill="#c2a17c"/></g>'+
 '<path d="M73 100C104 72 157 81 196 90Q221 87 239 101L249 129Q235 151 198 156L106 153Q69 151 65 128Z" fill="'+g("coat")+'"/>'+
 '<path d="M141 132Q182 134 196 98Q219 84 239 101L249 129Q232 151 198 156L145 153Z" fill="'+g("cream")+'"/>'+
 '<path d="M90 100Q120 85 161 94" fill="none" stroke="#ffdfb5" stroke-width="5" opacity=".45" stroke-linecap="round"/>'+
 '<g class="pr-leg pr-back-near"><ellipse cx="100" cy="132" rx="27" ry="28" fill="'+g("coat")+'"/><path d="M90 137Q116 129 117 149L104 170 122 189Q127 200 109 201Q94 201 88 189L76 171Z" fill="'+g("coat")+'"/><ellipse cx="111" cy="195" rx="16" ry="8" fill="'+g("cream")+'"/></g>'+
 '<g class="pr-leg pr-front-near"><path d="M203 124Q230 115 235 143L232 178Q249 185 248 195Q243 204 225 200Q213 196 210 181L202 155Z" fill="'+g("cream")+'"/><path d="M231 192v6m7-6v5" stroke="#c4a17c" stroke-width="1.5" stroke-linecap="round"/></g>'+
 '<path d="M205 106Q226 118 247 110L233 142 210 129Z" fill="'+g("green")+'"/>'+
 '<g class="pr-head"><path d="M206 81Q211 39 252 32Q290 29 305 58Q319 65 324 83L322 103Q315 119 290 120Q265 139 234 120Q211 111 206 81Z" fill="'+g("cream")+'"/><path d="M211 80Q211 45 251 34Q270 31 282 39Q261 43 259 70L240 91Z" fill="'+g("coat")+'"/>'+
 '<g class="pr-ear"><path d="M243 48Q217 34 205 61Q194 91 208 116Q224 132 240 111Q246 94 239 75L250 54Z" fill="'+g("ear")+'"/><path d="M215 65Q207 89 216 106" fill="none" stroke="#f2c192" stroke-width="4" opacity=".45" stroke-linecap="round"/></g>'+
 '<ellipse cx="280" cy="70" rx="13" ry="16" fill="#563c2c"/><ellipse cx="281" cy="71" rx="10" ry="13" fill="#fff8e9"/><ellipse cx="285" cy="72" rx="7" ry="10" fill="#513424"/><circle cx="288" cy="67" r="3" fill="#fff"/><path d="M268 50Q278 44 287 49" fill="none" stroke="#86512f" stroke-width="4" stroke-linecap="round"/>'+
 '<path d="M296 96Q315 93 318 102Q307 119 291 109Z" fill="#694032"/><path d="M301 107Q309 102 314 106Q315 118 307 119Z" fill="#e49b91"/><ellipse cx="320" cy="83" rx="10" ry="8" fill="#51382e"/><ellipse cx="322" cy="80" rx="4" ry="2" fill="#a28a76"/>'+
 '</g></g></svg>';
}
export const tourPhases=Object.freeze([["leave",380],["run",1000],["peek",1450],["return",1000],["arrive",420]]);
export function createTour(onPhase,{schedule=setTimeout,cancel=clearTimeout}={}){
 let timer=null,version=0;
 function stop(){version++;if(timer!==null)cancel(timer);timer=null;onPhase("home");}
 function start(){stop();const ticket=version;function step(i){if(ticket!==version)return;if(i===tourPhases.length){timer=null;onPhase("home");return;}const [phase,duration]=tourPhases[i];onPhase(phase);timer=schedule(()=>step(i+1),duration);}step(0);}
 return {start,stop};
}
export function petGestureDistance(a,b){return Math.hypot(b.x-a.x,b.y-a.y)}
export function mountGuide({art,message,petButton}){
 const doc=art.ownerDocument,win=doc.defaultView;
 art.innerHTML='<span class="guide-seated">'+mascotSVG()+'</span><span class="guide-runner">'+runnerSVG()+'</span><span class="guide-hearts" aria-hidden="true"><i></i><i></i><i></i></span>';
 const phrases={perfil:"Cuéntame cómo es tu día a día.",afinidad:"¡Vamos a conocer tus posibles compañeros!",razas:"Cada raza tiene su propia historia.",comparar:"Comparemos lo que necesita cada perro.",inferir:"Veamos qué encaja con tu vida."};
 const lane=doc.createElement("div");lane.className="guide-lane";lane.setAttribute("aria-hidden","true");lane.innerHTML='<span class="guide-lane-run">'+runnerSVG()+'</span><span class="guide-lane-peek">'+mascotSVG()+'</span>';
 let current="perfil",phase="home",petTimer=null,idleTimer=null,previous=null,distance=0,lastPet=0,lastActivity=Date.now();
 const reduced=win.matchMedia("(prefers-reduced-motion: reduce)"),wide=win.matchMedia("(min-width: 1101px)");
 const tour=createTour(p=>{phase=p;art.dataset.phase=p;lane.dataset.phase=p;if(p==="home")lane.remove();});
 function calm(){clearTimeout(petTimer);art.classList.remove("is-petted");message.textContent=phrases[current]||phrases.perfil;}
 function eligible(){const rect=petButton.getBoundingClientRect();return wide.matches&&!reduced.matches&&!doc.hidden&&!doc.querySelector("dialog[open]")&&!doc.activeElement?.matches("input,select,textarea,[contenteditable=true]")&&rect.bottom>0&&rect.top<win.innerHeight;}
 function wander(){
  if(!eligible()||art.classList.contains("is-petted"))return false;
  const header=doc.querySelector("#"+current+" > .sectionhead");if(!header)return false;
  tour.stop();header.append(lane);const rect=lane.getBoundingClientRect();if(rect.width<112||rect.top<0||rect.bottom>win.innerHeight){lane.remove();return false;}
  tour.start();header.append(lane);return true;
 }
 function scheduleIdle(){clearTimeout(idleTimer);idleTimer=setTimeout(()=>{if(Date.now()-lastActivity>=32000&&phase==="home")wander();scheduleIdle()},36000);}
 function setTab(tab){
  const changed=current!==tab;current=tab;lastActivity=Date.now();tour.stop();calm();scheduleIdle();
  if(changed)win.requestAnimationFrame(()=>{if(current===tab&&phase==="home")wander()});
 }
 function greet(){
  tour.stop();lastPet=Date.now();lastActivity=lastPet;clearTimeout(petTimer);
  art.classList.remove("is-petted");void art.offsetWidth;art.classList.add("is-petted");
  message.textContent="¡Mmm… me encantan las caricias!";
  petTimer=setTimeout(calm,2400);scheduleIdle();
 }
 function stroke(e){
  if(phase!=="home"||e.pointerType==="touch"&&!e.buttons){previous=null;distance=0;return}
  const now={x:e.clientX,y:e.clientY};
  if(previous){const move=petGestureDistance(previous,now);if(move<80)distance+=move;}
  previous=now;
  if(distance>=45&&Date.now()-lastPet>1000){distance=0;greet();}
 }
 petButton.addEventListener("click",greet);petButton.addEventListener("pointermove",stroke);
 petButton.addEventListener("pointerleave",()=>{previous=null;distance=0});
 petButton.addEventListener("pointercancel",()=>{previous=null;distance=0});
 doc.addEventListener("pointerdown",e=>{lastActivity=Date.now();if(phase!=="home"&&!petButton.contains(e.target))tour.stop();});
 doc.addEventListener("keydown",()=>{lastActivity=Date.now();if(phase!=="home")tour.stop()});
 doc.addEventListener("visibilitychange",()=>{if(doc.hidden){tour.stop();clearTimeout(idleTimer);}else scheduleIdle()});
 win.addEventListener("resize",()=>{if(!wide.matches)tour.stop()});
 reduced.addEventListener?.("change",()=>{if(reduced.matches)tour.stop()});
 art.dataset.phase="home";scheduleIdle();return {setTab,greet};
}
