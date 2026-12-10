import {setBudgetBreeds,openBudgetFor} from "./budget.mjs?v=7";
import {originES,descriptionES} from "./es.mjs?v=6";
import {evaluate,rank,validateProfile} from "./engine.mjs?v=5";
import {loadCatalog,readCache} from "./api.mjs?v=5";
import {mountWorld} from "./world.mjs?v=3";
import {mascotSVG,mountGuide} from "./mascot.mjs?v=4";
const $=id=>document.getElementById(id), form=$("profile"), sizeNames={small:"Pequeño",medium:"Mediano",large:"Grande"};
let breeds=[], ranked=[], matchLimit=12,catalogLimit=12,selected=["","",""],active="perfil",loading=false,featuredIndex=0,world=null,guide=null;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==="https:"?u.href:null}catch{return null}};
const plain=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const lookup=id=>breeds.find(b=>b.id===id);
function profile(){const d=new FormData(form);return {home:d.get("home"),activity:Number(d.get("activity")),minutes:Number(d.get("minutes")),experience:d.get("experience"),kids:d.has("kids"),dogs:d.has("dogs"),size:d.get("size"),noise:d.get("noise"),grooming:d.get("grooming")}}
function saveProfile(){try{localStorage.setItem("petmatch-profile",JSON.stringify(profile()))}catch{}}
function restore(){try{const p=JSON.parse(localStorage.getItem("petmatch-profile"));if(p)for(const [k,v] of Object.entries(validateProfile(p))){const el=form.elements.namedItem(k);if(el){if(el.type==="checkbox")el.checked=!!v;else if(el.type==="range"&&Number.isFinite(v))el.value=v;else if([...el.options].some(o=>o.value===String(v)))el.value=v}}if(localStorage.getItem("petmatch-theme")==="dark")document.body.classList.add("dark")}catch{}}
function toast(msg){$("toast").textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$("toast").textContent="",2800)}
function go(tab){if(!["perfil","afinidad","razas","comparar","inferir"].includes(tab))return;active=tab;guide?.setTab(tab);document.querySelectorAll(".view").forEach(v=>v.hidden=v.id!==tab);document.querySelectorAll(".nav").forEach(n=>{n.classList.toggle("active",n.dataset.tab===tab);if(n.dataset.tab===tab)n.setAttribute("aria-current","page");else n.removeAttribute("aria-current")});render();scheduleCarousel();$(tab).scrollIntoView({block:"start",behavior:"instant"})}
function image(b){const i=b.images.find(i=>safeUrl(i?.medium||i?.url||i?.thumb)),url=safeUrl(i?.medium||i?.url||i?.thumb);const a=i?.attribution;const credit=a?esc(a.author||"Autor no indicado")+" · "+esc(a.license||"Licencia no indicada"):"Crédito no disponible";const link=safeUrl(a?.source_url),lic=safeUrl(a?.license_url);return '<div class="photo"><span class="fallback" aria-hidden="true">🐾</span>'+(url?'<img loading="lazy" alt="'+esc(b.name)+'" src="'+esc(url)+'">':"")+'</div>'+(url?'<div class="photo-credit">'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener">'+credit+'</a>':credit)+(lic?' · <a href="'+esc(lic)+'" target="_blank" rel="noopener">Licencia</a>':"")+'</div>':"")}
document.addEventListener("error",e=>{if(e.target instanceof HTMLImageElement)e.target.hidden=true},true);
function gauge(score){return '<div class="gauge" style="--p:'+(score??0)+'"><span>'+(score===null?"—":score+"%")+'</span></div>'}
function life(b){return Number.isFinite(b.life?.min)&&Number.isFinite(b.life?.max)?b.life.min+"–"+b.life.max+" años":"No disponible"}
function card(b,r){return '<article class="breed">'+image(b)+'<div class="breedbody"><span class="tag">'+esc(sizeNames[b.size]||"Tamaño desconocido")+'</span><h3>'+esc(b.name)+'</h3><span class="muted">'+esc(life(b))+'</span>'+(r?'<div class="scoreline">'+gauge(r.score)+'<div><b>'+esc(r.status)+'</b><div class="muted">'+(r.coverage<1?"Información parcial":"Según tu perfil")+'</div></div></div>'+(r.warnings.length?'<small class="warning">'+esc(r.warnings[0])+'</small>':""):"")+'<div class="actions"><button class="secondary" data-detail="'+esc(b.id)+'">Ver ficha</button><button class="secondary" data-add="'+esc(b.id)+'">+ Comparar</button>'+(r?'<button class="secondary" data-reason="'+esc(b.id)+'">¿Por qué?</button>':"")+'<button class="secondary" data-budget="'+esc(b.id)+'">Elegir y ver alimentos</button>'+'</div></div></article>'}
function empty(){return loading?'<div class="notice" role="status">Estamos preparando el catálogo de razas…</div>':'<div class="notice">No pudimos cargar las razas. Comprueba tu conexión y pulsa Actualizar.</div>'}
let carouselPaused=false,carouselVisible=true,carouselTimer=null;
const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
const featuredRows=()=>ranked.filter(r=>r.status==="Compatible"||r.status==="Compatibilidad moderada").slice(0,8);
function scheduleCarousel(){
 clearTimeout(carouselTimer);
 const stage=$("matchStage");
 const focused=document.activeElement;
 const interacting=stage.contains(focused)&&focused.matches(":focus-visible")&&!focused.matches("[data-play],[data-motion]");
 if(active!=="afinidad"||carouselPaused||!carouselVisible||document.hidden||stage.hidden||interacting||!$("budgetPanel").hidden||$("detail").open||featuredRows().length<2)return;
 carouselTimer=setTimeout(()=>{
  const keepPlayFocus=stage.contains(document.activeElement)&&document.activeElement.matches("[data-play]");
  featuredIndex++;featured("forward");
  if(keepPlayFocus)stage.querySelector("[data-play]")?.focus({preventScroll:true});
  scheduleCarousel();
 },3000);
}
// Las tarjetas mantienen su identidad en el DOM; sólo cambia su posición.
let carouselSignature="",force3D=false;
try{force3D=localStorage.getItem("petmatch-cover-motion")==="on"}catch{}
function coverSlot(index,center,count){
 const delta=(index-center+count)%count;
 if(delta===0)return "center";
 if(delta===1)return "next";
 if(delta===count-1)return "previous";
 return delta<=count/2?"far-next":"far-previous";
}
function featured(direction=""){
 const stage=$("matchStage"),top=featuredRows(),count=top.length;stage.hidden=!count;
 if(!count){stage.replaceChildren();carouselSignature="";return}
 featuredIndex=((featuredIndex%count)+count)%count;
 const signature=JSON.stringify(top.map(v=>[v.breed.id,v.breed.name,v.score,v.status,v.coverage,v.warnings,v.breed.images]));
 if(signature!==carouselSignature||!stage.querySelector(".cover-deck")){
  carouselSignature=signature;
  stage.innerHTML='<div class="stage-title"><span class="eyebrow">DESCUBRE TUS AFINIDADES</span><span class="stage-position"></span></div><div class="cover-deck" aria-label="Razas destacadas">'+top.map((r,i)=>{
   const b=r.breed;
   return '<article class="cover-card" data-cover="'+i+'" data-slot="'+coverSlot(i,featuredIndex,count)+'"><div class="cover-photo">'+image(b)+'</div><div class="cover-copy"><span class="eyebrow">'+(r.status==="Compatible"?"UNA RAZA QUE PODRÍA ENCAJAR CONTIGO":"CONOCE ESTA POSIBILIDAD")+'</span><h3>'+esc(b.name)+'</h3><div class="scoreline">'+gauge(r.score)+'<div><b>'+esc(r.status)+'</b><div class="muted">'+(r.coverage<1?"Información parcial":"Según tus preferencias")+'</div></div></div>'+(r.warnings.length?'<p class="warning">'+esc(r.warnings[0])+'</p>':'')+'<div class="stage-actions"><button class="primary" data-reason="'+esc(b.id)+'">Descubrir nuestra afinidad →</button><button class="primary" data-budget="'+esc(b.id)+'">Elegir y ver alimentos</button><button class="secondary" data-add="'+esc(b.id)+'">+ Comparar</button></div></div><button type="button" class="cover-select" data-feature="'+i+'" aria-label="Ver '+esc(b.name)+'"><strong>'+esc(b.name)+'</strong></button></article>';
  }).join("")+'</div><div class="stage-controls"><button class="secondary stage-arrow" data-step="-1" aria-label="Raza anterior">←</button><div class="stage-dots">'+top.map((v,i)=>'<button type="button" data-feature="'+i+'" aria-label="Ver '+esc(v.breed.name)+'"></button>').join("")+'</div><button class="secondary stage-arrow" data-step="1" aria-label="Raza siguiente">→</button><button class="secondary stage-play" data-play="true"></button><button class="secondary stage-play" data-motion="true"></button></div>';
 }
 stage.classList.toggle("force-cover-motion",force3D);
 stage.querySelector(".stage-position").textContent=(featuredIndex+1)+" / "+count;
 const deck=stage.querySelector(".cover-deck");deck.dataset.count=String(count);deck.dataset.direction=direction;
 for(const card of deck.querySelectorAll("[data-cover]")){
  const slot=coverSlot(Number(card.dataset.cover),featuredIndex,count),center=slot==="center",far=slot.startsWith("far");
  card.dataset.slot=slot;
  card.inert=far;
  card.setAttribute("aria-hidden",String(far));
  card.querySelector(".cover-copy").inert=!center;
  const select=card.querySelector(".cover-select");select.disabled=center||far;select.tabIndex=center||far?-1:0;
 }
 for(const dot of stage.querySelectorAll(".stage-dots button"))dot.setAttribute("aria-pressed",String(Number(dot.dataset.feature)===featuredIndex));
 for(const arrow of stage.querySelectorAll("[data-step]"))arrow.disabled=count<2;
 const play=stage.querySelector("[data-play]");play.disabled=count<2;play.setAttribute("aria-pressed",String(carouselPaused));play.textContent=carouselPaused?"▶ Reproducir":"Ⅱ Pausar";
 const motion=stage.querySelector("[data-motion]");motion.hidden=!reduceMotion.matches;motion.setAttribute("aria-pressed",String(force3D));motion.textContent=force3D?"Desactivar efectos 3D":"Activar efectos 3D";
}
function renderChosen(){const chosen=lookup($("budgetBreed").value);if(!chosen)return;$("chosenBreedSummary").innerHTML='<div><span class="eyebrow">ALIMENTOS PARA</span><h3>'+esc(chosen.name)+'</h3><p>Productos según su tamaño y etapa de vida.</p></div>';}
function recommendations(){ranked=rank(profile(),breeds);const good=ranked.filter(r=>r.status==="Compatible").length;$("matchSummary").textContent=breeds.length?good?good+" razas compatibles de "+breeds.length+" evaluadas. La afinidad es orientativa.":"No encontramos una raza plenamente compatible con tus preferencias actuales. Revisa las alternativas y sus necesidades antes de decidir.":"Aún no hay razas para evaluar.";featured();renderChosen();const highlighted=new Set(featuredRows().map(r=>r.breed.id)),remaining=ranked.filter(r=>!highlighted.has(r.breed.id));$("matches").innerHTML=remaining.length?remaining.slice(0,matchLimit).map(r=>card(r.breed,r)).join(""):ranked.length?"":empty();$("moreMatches").hidden=remaining.length<=matchLimit;$("moreMatchesHeading").hidden=!remaining.length&&!!ranked.length;scheduleCarousel()}
const matchStage=$("matchStage");
$("closeFoodCatalog").addEventListener("click",()=>{$("budgetPanel").hidden=true;matchStage.scrollIntoView({block:"center",behavior:reduceMotion.matches?"instant":"smooth"});scheduleCarousel()});
matchStage.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
 if(d.motion!==undefined){force3D=!force3D;try{localStorage.setItem("petmatch-cover-motion",force3D?"on":"off")}catch{}featured();scheduleCarousel();return}
 if(d.play!==undefined){carouselPaused=!carouselPaused;b.setAttribute("aria-pressed",String(carouselPaused));b.textContent=carouselPaused?"▶ Reproducir":"Ⅱ Pausar";scheduleCarousel();return}
 if(d.feature===undefined&&d.step===undefined)return;
 const old=featuredIndex,step=d.step!==undefined?Number(d.step):d.feature!==undefined?Number(d.feature)===((old-1+featuredRows().length)%featuredRows().length)?-1:1:1;
 featuredIndex=d.feature!==undefined?Number(d.feature):old+step;featured(step<0?"backward":"forward");
 const focus=matchStage.querySelector(d.step!==undefined?'[data-step="'+d.step+'"]':'.stage-dots [aria-pressed="true"]');focus?.focus({preventScroll:true});scheduleCarousel()
});
matchStage.addEventListener("focusin",scheduleCarousel);
matchStage.addEventListener("focusout",()=>setTimeout(scheduleCarousel,0));
document.addEventListener("visibilitychange",scheduleCarousel);
$("detail").addEventListener("close",scheduleCarousel);
reduceMotion.addEventListener?.("change",()=>{if(active==="afinidad")featured();scheduleCarousel()});
if(typeof IntersectionObserver!=="undefined")new IntersectionObserver(entries=>{carouselVisible=entries[0].isIntersecting;scheduleCarousel()},{threshold:.15}).observe(matchStage);

function catalog(){const q=plain($("search").value),s=$("sizeFilter").value;const found=breeds.filter(b=>plain([b.name,...b.aliases].join(" ")).includes(q)&&(s==="any"||s===b.size));$("catalogSummary").textContent=found.length+" razas encontradas";$("catalog").innerHTML=found.length?found.slice(0,catalogLimit).map(b=>card(b)).join(""):breeds.length?'<div class="notice">No hay coincidencias. Cambia los filtros.</div>':empty();$("moreCatalog").hidden=found.length<=catalogLimit}
function options(chosen,blank=true){return (blank?'<option value="">Selecciona una raza</option>':"")+breeds.map(b=>'<option value="'+esc(b.id)+'" '+(chosen===b.id?"selected":"")+'>'+esc(b.name)+'</option>').join("")}
const traits=[["energy","Energía"],["trainability","Entrenamiento"],["apartment_friendly","Adaptación a departamento"],["good_with_children","Convivencia con niños"],["good_with_dogs","Convivencia con perros"],["barking","Ladridos"],["grooming","Aseo"]];
function bars(b){return traits.map(([k,n])=>{const v=b.traits[k],ok=typeof v==="number"&&v>=1&&v<=5;return '<div class="barrow"><div><span>'+esc(n)+'</span><b>'+(ok?v+"/5":"—")+'</b></div><div class="bar"><span style="width:'+(ok?v*20:0)+'%"></span></div></div>'}).join("")}
function compare(){const arr=selected.map(lookup).filter(Boolean);$("selectors").innerHTML=selected.map((id,i)=>'<select aria-label="Raza '+(i+1)+'" data-slot="'+i+'">'+options(id)+'</select>').join("");$("comparison").innerHTML=arr.length?'<div class="comparison-grid" style="--n:'+arr.length+'">'+arr.map(b=>{const r=evaluate(profile(),b);return '<article class="compare-item">'+image(b)+'<h3>'+esc(b.name)+'</h3><div class="scoreline">'+gauge(r.score)+'<b>'+esc(r.status)+'</b></div><p>Ejercicio: '+esc(b.traits.exercise_minutes??"No disponible")+' '+(Number.isFinite(b.traits.exercise_minutes)?"min/día":"")+'</p><p>Vida: '+esc(life(b))+'</p>'+bars(b)+'</article>'}).join("")+'</div>':'<div class="notice">Selecciona razas o agrégalas desde el catálogo. Las barras muestran tendencias de cada raza; más no siempre es mejor.</div>'}
function friendlyFact(f){
 const labels={R01:"Tiempo para paseos",R02:"Ritmo de vida",R03:"Tu vivienda",R04:"Educación y aprendizaje",R05:"Convivencia familiar",R06:"Otros perros",R07:"Tamaño",R08:"Ruido en casa",R09:"Cuidado del pelaje"};
 const names={match:"Encaja contigo",partial:"Conviene considerar",mismatch:"Necesita atención",unknown:"Información no disponible"};
 const icons={match:"✓",partial:"~",mismatch:"!",unknown:"?"};
 return '<article class="fit-tile '+esc(f.status)+'"><span class="fit-icon" aria-hidden="true">'+icons[f.status]+'</span><div><small>'+names[f.status]+'</small><h4>'+esc(labels[f.id]||f.label)+'</h4><p>'+esc(f.detail)+'</p></div></article>';
}
function reasoning(){
 const current=$("reasonBreed").value,chosen=lookup(current)||rank(profile(),breeds)[0]?.breed;
 $("reasonBreed").innerHTML=options(chosen?.id,false);
 if(!chosen){$("reasoning").innerHTML=empty();$("simulator").hidden=true;return}
 const r=evaluate(profile(),chosen),p=profile(),positive=r.facts.filter(f=>f.status==="match"),other=r.facts.filter(f=>f.status!=="match");
 $("reasoning").innerHTML='<div class="fit-hero">'+image(chosen)+'<div class="fit-copy"><span class="eyebrow">TU CONEXIÓN PERSONAL</span><h3>'+esc(chosen.name)+'</h3><div class="scoreline">'+gauge(r.score)+'<div><b>'+esc(r.status)+'</b><div class="muted">Afinidad orientativa con tu estilo de vida</div></div></div>'+(r.coverage<1?'<p class="muted">Hay características sin información suficiente.</p>':'')+r.warnings.map(w=>'<p class="warning">'+esc(w.replace("Hay necesidades importantes sin cubrir:","Necesidades que conviene atender:").replace("Información insuficiente para una recomendación firme.","Aún no contamos con información suficiente para recomendar esta raza con confianza."))+'</p>').join("")+'</div></div><h3>Lo que tienen en común</h3><div class="fit-grid">'+(positive.length?positive.map(friendlyFact).join(""):'<p class="muted">No encontramos coincidencias claras con la información disponible.</p>')+'</div><h3>Lo que debes tener en cuenta</h3><div class="fit-grid">'+(other.length?other.map(friendlyFact).join(""):'<p class="muted">No se detectaron otros ajustes en los aspectos evaluados. Conoce siempre al perro individualmente.</p>')+'</div><p class="muted">Cada perro es único. Su salud, educación y socialización también influyen en la convivencia.</p><button class="secondary" data-go="perfil">Editar mis preferencias</button>';
 $("simulator").hidden=false;$("simMinutes").value=p.minutes;simulate()
}
function detail(b){const r=evaluate(profile(),b),localized=descriptionES(b);const sources=b.sources.map(s=>{const url=safeUrl(s?.url);return url?'<li><a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(s.title||url)+'</a></li>':""}).join("");$("detailContent").innerHTML=image(b)+'<h2>'+esc(b.name)+'</h2><div class="scoreline">'+gauge(r.score)+'<b>'+esc(r.status)+'</b></div><p>Origen: '+esc(originES(b.origin))+' · Vida: '+esc(life(b))+'</p><p>Ejercicio: '+esc(b.traits.exercise_minutes??"No disponible")+' '+(Number.isFinite(b.traits.exercise_minutes)?"min/día":"")+'</p><p class="muted">'+(localized.kind==="translation"?"Acerca de esta raza (traducción al español)":"Características de la raza (resumen en español)")+'</p><p>'+esc(localized.text)+'</p>'+(localized.original?'<details class="original-description"><summary>Consultar descripción original de la fuente (inglés)</summary><p lang="en">'+esc(localized.original)+'</p></details>':"")+bars(b)+(sources?'<h3>Fuentes de la raza</h3><ul>'+sources+'</ul>':"")+'<div class="actions"><button class="secondary" data-add="'+esc(b.id)+'">+ Comparar</button><button class="secondary" data-reason="'+esc(b.id)+'">Conocer mi afinidad</button><button class="secondary" data-budget="'+esc(b.id)+'">Elegir y ver alimentos</button></div>';$("detail").showModal()}
function render(){if(active==="afinidad")recommendations();else if(active==="razas")catalog();else if(active==="comparar")compare();else if(active==="inferir")reasoning()}
function applyCatalog(data,live){breeds=data.breeds.slice().sort((a,b)=>a.name.localeCompare(b.name));setBudgetBreeds(breeds);$("count").textContent=breeds.length;$("status").textContent=(live?"Catálogo disponible · ":"Catálogo guardado · ")+breeds.length+" razas"+(live?"":" · "+new Date(data.date).toLocaleDateString("es-MX"));selected=selected.map(id=>lookup(id)?id:"");render()}
async function connect(){if(loading)return;loading=true;$("refresh").disabled=true;render();$("status").textContent="Preparando las razas…";try{applyCatalog(await loadCatalog(),true);toast("Catálogo actualizado")}catch(e){const cached=readCache();if(cached){applyCatalog(cached,false);toast("No se pudo actualizar; usando copia local.")}else{$("status").textContent="Catálogo no disponible";$("count").textContent="0";render();toast("No pudimos cargar las razas. Comprueba tu conexión e intenta actualizar.")}}finally{loading=false;$("refresh").disabled=false;render()}}
document.addEventListener("petmatch:breed-selected",renderChosen);
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;if(d.tab||d.go)go(d.tab||d.go);else if(d.budget&&lookup(d.budget)){if($("detail").open)$("detail").close();go("afinidad");$("budgetPanel").hidden=false;openBudgetFor(d.budget,true);scheduleCarousel()}else if(d.detail&&lookup(d.detail))detail(lookup(d.detail));else if(d.add&&lookup(d.add)){if(selected.includes(d.add))return toast("Esta raza ya está en el comparador.");const slot=selected.indexOf("");if(slot===-1)return toast("El comparador admite tres razas. Quita una primero.");selected[slot]=d.add;toast("Raza añadida al comparador");if(active==="comparar")compare()}else if(d.reason&&lookup(d.reason)){if($("detail").open)$("detail").close();go("inferir");$("reasonBreed").value=d.reason;reasoning()}});
form.addEventListener("input",()=>{$("minutesOut").textContent=profile().minutes+" min";saveProfile()});form.addEventListener("submit",e=>{e.preventDefault();try{validateProfile(profile())}catch{toast("Revisa tus preferencias antes de continuar.");return}matchLimit=12;featuredIndex=0;go("afinidad")});$("start").onclick=()=>go("perfil");$("refresh").onclick=connect;$("theme").onclick=()=>{document.body.classList.toggle("dark");try{localStorage.setItem("petmatch-theme",document.body.classList.contains("dark")?"dark":"light")}catch{}};$("search").oninput=$("sizeFilter").onchange=()=>{catalogLimit=12;catalog()};$("moreMatches").onclick=()=>{matchLimit+=12;recommendations()};$("moreCatalog").onclick=()=>{catalogLimit+=12;catalog()};$("selectors").onchange=e=>{const i=Number(e.target.dataset.slot),v=e.target.value;if(!Number.isInteger(i)||i<0||i>=selected.length)return;if(v&&!lookup(v))return;if(v&&selected.includes(v)&&selected[i]!==v){toast("Selecciona una raza diferente");compare();return}selected[i]=v;compare()};$("reasonBreed").onchange=reasoning;$("closeDetail").onclick=()=>$("detail").close();
function simulate(){
 const b=lookup($("reasonBreed").value),p=profile(),minutes=Number($("simMinutes").value);
 $("simMinutesOut").textContent=minutes+" min";
 if(!b){$("simulator").hidden=true;return}
 world?.simulate({...p,minutes});
 const a=evaluate(p,b),s=evaluate({...p,minutes},b),delta=a.score===null||s.score===null?null:s.score-a.score;
 $("simResult").innerHTML='<div class="notice"><div class="scoreline">'+gauge(a.score)+'<span>Actual: '+esc(a.status)+'</span></div><div class="scoreline">'+gauge(s.score)+'<span>Hipotético: '+esc(s.status)+(delta===null?'':' · '+(delta>0?'+':'')+delta+' puntos')+'</span></div><p>'+esc(s.facts.find(f=>f.id==="R01")?.detail||"")+'</p><small>Simulación de un solo factor; no modifica tu perfil ni garantiza compatibilidad real.</small></div>';
}
$("simMinutes").oninput=simulate;$("resetSim").onclick=()=>{$("simMinutes").value=profile().minutes;simulate()};

restore();$("heroGuide").innerHTML=mascotSVG();guide=mountGuide({art:$("guideArt"),message:$("guideMessage"),petButton:$("petGuide")});world=mountWorld({form,profile,hero:$("worldHero"),preview:$("worldPreview"),simPreview:$("simWorld")});$("minutesOut").textContent=profile().minutes+" min";const cache=readCache();if(cache)applyCatalog(cache,false);connect();

/* Profundidad interactiva: sólo dispositivos con puntero fino y movimiento permitido. */
if(matchMedia("(hover: hover) and (pointer: fine)").matches&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
 let tilted=null,frame=0;
 document.addEventListener("pointermove",e=>{
  const card=e.target.closest(".breed,.heroart,.compare-item");
  if(tilted!==card){if(tilted){tilted.style.removeProperty("--rx");tilted.style.removeProperty("--ry")}tilted=card}
  cancelAnimationFrame(frame);if(!card)return;
  const x=e.clientX,y=e.clientY;
  frame=requestAnimationFrame(()=>{const r=card.getBoundingClientRect();card.style.setProperty("--rx",Math.max(-5,Math.min(5,-(y-r.top-r.height/2)/r.height*10))+"deg");card.style.setProperty("--ry",Math.max(-7,Math.min(7,(x-r.left-r.width/2)/r.width*14))+"deg")})
 },{passive:true});
 document.addEventListener("pointerout",e=>{if(tilted&&(!(e.relatedTarget instanceof Node)||!tilted.contains(e.relatedTarget))){cancelAnimationFrame(frame);tilted.style.removeProperty("--rx");tilted.style.removeProperty("--ry");tilted=null}});
}
