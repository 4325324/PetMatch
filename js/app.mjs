import {breedNameES,breedNameLabel,breedNameHTML} from "./breed-names.mjs?v=1";
import {mergeEvidence,safeAliases,consultSources,combineResponses,needsLookup,terminalResponse,assessEvidence,sourcesHealth} from "./breed-sources.mjs?v=4";
import {rangeLabel,exerciseLabel,traitCards,traitLevel,evidence,adjustment,breedRows,criterionValues} from "./presentation.mjs?v=6";
import {captureCarousel,animateCarousel,finishCarousel} from "./carousel-motion.mjs?v=1";
import {setBudgetBreeds,openBudgetFor} from "./budget.mjs?v=21";
import {catalogHistory} from "./catalog-history.mjs?v=3";
import {originES,descriptionES,breedBrief} from "./es.mjs?v=8";
import {evaluate,rank,validateProfile,sizeClass,sizeMatches,sizeLabel as breedSizeLabel} from "./engine.mjs?v=14";
import {loadCatalog,readCache} from "./api.mjs?v=11";
import {mountWorld} from "./world.mjs?v=7";
import {mountGuide} from "./guide-roam.mjs?v=2";
import {mountClimate} from "./climate.mjs?v=3";
import {partitionCoverage,coverageGaps,auditBreed,selectRecommendations} from "./coverage-gate.mjs?v=7";
import {mountListings} from "./listings.mjs?v=36";
import {mountLocation} from "./location-selects.mjs?v=3";
import {carePlan,careSources} from "./care.mjs?v=6";
let climateContext=null,detailCareStage="adult";
const $=id=>document.getElementById(id), form=$("profile"), sizeNames={small:"Pequeño",medium:"Mediano",large:"Grande"};
const profileLocation=mountLocation({country:form.elements.country,state:form.elements.state,city:form.elements.city});
let breeds=[], ranked=[], matchLimit=12,catalogLimit=12,selected=["","",""],active="perfil",loading=false,featuredIndex=0,world=null,guide=null;
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==="https:"?u.href:null}catch{return null}};
const plain=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const lookup=id=>breeds.find(b=>b.id===id);
function profile(){const d=new FormData(form);return {home:d.get("home"),indoorSpace:d.get("indoorSpace")||undefined,outdoorSpace:d.get("outdoorSpace")||undefined,activity:Number(d.get("activity")),minutes:Number(d.get("minutes")),experience:d.get("experience"),kids:d.has("kids"),dogs:d.has("dogs"),size:d.get("size"),noise:d.get("noise"),grooming:d.get("grooming"),alone:d.get("alone"),companion:d.get("companion"),climate:d.get("climate"),training:d.get("training"),shedding:d.get("shedding"),drooling:d.get("drooling"),visitors:d.get("visitors"),livingArea:d.get("livingArea"),cooling:d.get("cooling"),heating:d.get("heating"),country:d.get("country"),state:d.get("state")?.trim(),city:d.get("city")?.trim(),...(climateContext?.flags()||{})}}
function hasHousing(p){return !!(p.indoorSpace&&p.outdoorSpace);}
function hasLocation(p){return !!(p.country==="mx"&&p.state&&p.city&&p.climate!=="unknown");}
function saveProfile(){try{localStorage.setItem("petmatch-profile",JSON.stringify(profile()))}catch{}}
function restore(){try{const p=JSON.parse(localStorage.getItem("petmatch-profile"));if(p){validateProfile(p);if([...form.elements.country.options].some(o=>o.value===p.country))form.elements.country.value=p.country;profileLocation.set(p.country==="mx"?p.state:"",p.country==="mx"?p.city:"");for(const [k,v] of Object.entries(p)){if(["country","state","city"].includes(k))continue;const el=form.elements.namedItem(k);if(el){if(k==="indoorSpace")el.value=v;else if(el.type==="checkbox")el.checked=!!v;else if(el.type==="range"&&Number.isFinite(v))el.value=v;else if(el.tagName==="SELECT"&&[...el.options].some(o=>o.value===String(v)))el.value=v;else if(el.type==="text"&&typeof v==="string")el.value=v}}}if(localStorage.getItem("petmatch-theme")==="dark")document.body.classList.add("dark")}catch{}}
function toast(msg){$("toast").textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$("toast").textContent="",2800)}
function go(tab){if(!["perfil","afinidad","razas","comparar","inferir"].includes(tab))return;if(tab==="afinidad"&&!hasHousing(profile())){toast("Completa el espacio interior y exterior de tu vivienda.");if(active!=="perfil")go("perfil");form.reportValidity();return;}if(tab==="afinidad"&&!hasLocation(profile())){toast("Completa país, estado, municipio y clima habitual.");form.reportValidity();return;}active=tab;document.body.dataset.activeTab=tab;document.querySelectorAll(".view").forEach(v=>v.hidden=v.id!==tab);document.querySelectorAll(".nav").forEach(n=>{n.classList.toggle("active",n.dataset.tab===tab);if(n.dataset.tab===tab)n.setAttribute("aria-current","page");else n.removeAttribute("aria-current")});render();scheduleCarousel();$(tab).scrollIntoView({block:"start",behavior:"instant"});guide?.setTab(tab)}
function image(b){const i=b.images.find(i=>safeUrl(i?.medium||i?.url||i?.thumb)),url=safeUrl(i?.medium||i?.url||i?.thumb);const a=i?.attribution;const credit=a?esc(a.author||"Autor no indicado")+" · "+esc(a.license||"Licencia no indicada"):"Crédito no disponible";const link=safeUrl(a?.source_url),lic=safeUrl(a?.license_url);return '<div class="photo"><span class="fallback" aria-hidden="true">🐾</span>'+(url?'<img loading="lazy" alt="'+esc(b.name)+'" src="'+esc(url)+'">':"")+'</div>'+(url?'<div class="photo-credit">'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener">'+credit+'</a>':credit)+(lic?' · <a href="'+esc(lic)+'" target="_blank" rel="noopener">Licencia</a>':"")+'</div>':"")}
const heroDog=$("heroDog"),heroCredit=$("heroPhotoCredit"),heroFallback=$("heroPhotoFallback");
let heroAttempt=0;
const heroTried=new Set([heroDog.src,"https://upload.wikimedia.org/wikipedia/commons/1/12/Golden_Retriever_lying_on_the_grass.jpg"]);
function tryCatalogHero(){
 if(heroAttempt<2||heroAttempt>=5)return false;
 for(const name of ["Golden Retriever","Labrador Retriever","Beagle","Pug"]){
  const dog=breeds.find(b=>plain(b.name)===plain(name));
  const image=dog?.images.find(i=>{const url=safeUrl(i?.medium||i?.url||i?.thumb);return url&&!heroTried.has(url)&&i?.attribution?.author&&i?.attribution?.license;});
  if(!image)continue;
  const url=safeUrl(image.medium||image.url||image.thumb),credit=image.attribution;
  heroTried.add(url);heroAttempt++;heroCredit.replaceChildren();
  const link=document.createElement("a");link.textContent=credit.author;link.href=safeUrl(credit.source_url)||url;link.target="_blank";link.rel="noopener";heroCredit.append(link,document.createTextNode(" · "+credit.license));
  const license=safeUrl(credit.license_url);if(license){const a=document.createElement("a");a.textContent=" · Licencia";a.href=license;a.target="_blank";a.rel="noopener";heroCredit.append(a);}
  heroDog.alt="Fotografía de "+dog.name;heroDog.src=url;return true;
 }
 return false;
}
function heroError(){
 if(heroAttempt===0){heroAttempt=1;heroDog.hidden=false;heroDog.src="https://upload.wikimedia.org/wikipedia/commons/1/12/Golden_Retriever_lying_on_the_grass.jpg";return;}
 heroAttempt=Math.max(2,heroAttempt);
 heroDog.hidden=true;heroCredit.hidden=true;heroFallback.hidden=false;
 tryCatalogHero();
}
heroDog.addEventListener("error",heroError);heroDog.addEventListener("load",()=>{heroDog.hidden=false;heroCredit.hidden=false;heroFallback.hidden=true;});
if(heroDog.complete&&!heroDog.naturalWidth)heroError();
document.addEventListener("error",e=>{if(e.target instanceof HTMLImageElement&&e.target!==heroDog)e.target.hidden=true},true);
const traitIcons={activity:'<path d="M2 12h5l3-7 4 14 3-7h5"/>',book:'<path d="M12 7v14M3 4c4-1 7 0 9 3 2-3 5-4 9-3v14c-4-1-7 0-9 3-2-3-5-4-9-3z"/>',home:'<path d="m3 10 9-7 9 7v11H3zM9 21v-7h6v7"/>',family:'<circle cx="8" cy="7" r="3"/><circle cx="17" cy="10" r="2.5"/><path d="M2 21v-3a6 6 0 0 1 12 0v3m1-6a5 5 0 0 1 7 5v1"/>',paw:'<ellipse cx="6" cy="7" rx="2.3" ry="3"/><ellipse cx="12" cy="5" rx="2.3" ry="3"/><ellipse cx="18" cy="7" rx="2.3" ry="3"/><path d="M12 12c-3 0-7 4-7 7 0 4 4 2 7 1 3 1 7 3 7-1 0-3-4-7-7-7z"/>',sound:'<path d="M3 9h4l5-4v14l-5-4H3zm13-1a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',brush:'<path d="m7 14 9-10 4 4-10 9m-3-3c-3 0-4 2-4 4v3h3c3 0 5-2 4-5"/>',wind:'<path d="M3 8h12a3 3 0 1 0-3-3M3 12h17a2 2 0 1 1-2 2M3 16h10a3 3 0 1 1-3 3"/>',drop:'<path d="M12 3c-2 4-7 9-7 13a7 7 0 0 0 14 0c0-4-5-9-7-13zM8 16a4 4 0 0 0 4 4"/>',people:'<circle cx="12" cy="7" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3M3 11a2 2 0 1 0 0-4m18 4a2 2 0 1 1 0-4"/>',heart:'<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/>'};
function traitIcon(key){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(traitIcons[key]||traitIcons.paw)+'</svg>';}
function levelVisual(key,value,compact=false){const v=traitLevel(key,value);return '<div class="trait-level'+(compact?' trait-level-compact':'')+'"><div class="trait-level-label"><strong>'+esc(v.label)+'</strong>'+(v.level===null?'':'<small>'+v.level+' de 5</small>')+'</div><div class="trait-dots" aria-hidden="true">'+Array.from({length:5},(_,i)=>'<span class="'+(v.level!==null&&i<v.level?'is-filled':'')+'"></span>').join("")+'</div></div>';}
function affinityMark(score,result){const value=typeof score==="number"&&Number.isFinite(score)?Math.max(0,Math.min(100,Math.round(score))):null;return '<div class="affinity-mark'+(result?.criticalNeeds?.length?' affinity-needs':'')+'" aria-label="'+(value===null?'Afinidad sin dato':'Afinidad '+value+' por ciento')+'"><span class="affinity-symbol">'+traitIcon("heart")+'</span><div><strong>'+(value===null?'—':value+'<small>%</small>')+'</strong><span class="affinity-caption">'+(result?.coverage<1?'PROVISIONAL':'AFINIDAD FINAL')+'</span></div></div>';}

function life(b){return rangeLabel(b.life,"años")}
function evidenceLine(r){const e=evidence(r);return (r.criticalNeeds?.length?"Necesidades esenciales pendientes: "+r.criticalNeeds.join(", ")+". "+(r.adjustment?"Afinidad base "+r.baseScore+"%, ajuste −"+r.adjustment+" puntos. ":""):"")+(r.coverage<1?"Evaluación provisional · ":"")+e.known+"/"+e.total+" criterios evaluados";}
function factList(b){return '<dl class="breed-facts">'+breedRows(b).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join("")+'</dl>'}
function card(b,r){return '<article class="breed">'+image(b)+'<div class="breedbody"><span class="tag">'+esc(breedSizeLabel(b))+'</span><h3>'+breedNameHTML(b.name)+'</h3><span class="muted">'+esc(life(b))+'</span>'+(r?'<p class="breed-brief">'+esc(breedBrief(b))+'</p>':"")+ (r?'<div class="scoreline">'+affinityMark(r.score,r)+'<div><b>'+esc(r.status)+'</b><div class="muted">'+(evidenceLine(r))+'</div></div></div>'+(r.warnings.length?'<small class="warning">'+esc(r.warnings[0])+'</small>':"")+(r.coverage<1?'<p class="muted">Por confirmar: '+esc(r.facts.filter(f=>f.value===null).map(f=>f.label).join(", "))+'</p>':""):"")+'<div class="actions"><button class="secondary" data-detail="'+esc(b.id)+'">Ver ficha</button><button class="secondary" data-add="'+esc(b.id)+'">+ Comparar</button>'+(r?'<button class="secondary" data-reason="'+esc(b.id)+'">¿Por qué?</button>':"")+'<button class="secondary" data-find="'+esc(b.id)+'">Dónde conseguirlo</button><button class="secondary" data-budget="'+esc(b.id)+'">Ver alimentos</button>'+'</div></div></article>'}
function empty(){return loading?'<div class="notice" role="status">Estamos preparando el catálogo de razas…</div>':'<div class="notice">No pudimos cargar las razas. Comprueba tu conexión. <button type="button" class="secondary" data-retry-catalog>Reintentar</button></div>'}
let carouselPaused=false,carouselVisible=true,carouselTimer=null;
const reduceMotion=matchMedia("(prefers-reduced-motion: reduce)");
const forceMotion=true;
const featuredRows=()=>{const filter=$("matchFilter").value;return ranked.filter(r=>filter==="all"||r.status===filter).slice(0,8);};
function scheduleCarousel(){
 clearTimeout(carouselTimer);
 const stage=$("matchStage");
 const focused=document.activeElement;
 const interacting=stage.contains(focused)&&focused.matches(":focus-visible");
 if(active!=="afinidad"||carouselPaused||!carouselVisible||document.hidden||stage.hidden||interacting||!$("budgetPanel").hidden||!$("listingPanel").hidden||$("detail").open||featuredRows().length<2)return;
 carouselTimer=setTimeout(()=>{
  featuredIndex++;featured("forward");
  scheduleCarousel();
 },3000);
}
function featured(direction=""){
 const stage=$("matchStage"),top=featuredRows();finishCarousel(stage);const before=direction&&(!reduceMotion.matches||forceMotion)?captureCarousel(stage):[];stage.hidden=!top.length;
 if(!top.length){stage.innerHTML="";return}
 featuredIndex=((featuredIndex%top.length)+top.length)%top.length;
 const r=top[featuredIndex],b=r.breed;
 const side=(offset)=>{if(top.length<2)return "";const i=(featuredIndex+offset+top.length)%top.length,v=top[i],dog=v.breed;
 const photo=dog.images.find(x=>safeUrl(x?.medium||x?.url||x?.thumb)),url=safeUrl(photo?.medium||photo?.url||photo?.thumb),a=photo?.attribution,link=safeUrl(a?.source_url),lic=safeUrl(a?.license_url);
 const credit=esc(a?.author||"Autor no indicado")+" · "+esc(a?.license||"Licencia no indicada");
 return '<div class="stage-side '+(offset<0?"previous":"next")+'" data-breed="'+esc(dog.id)+'" data-slot="'+offset+'"><button type="button" class="stage-side-select" data-feature="'+i+'" aria-label="Ver '+esc(dog.name)+'"><span class="stage-side-photo"><span aria-hidden="true">🐾</span>'+(url?'<img alt="" src="'+esc(url)+'">':"")+'</span><strong>'+breedNameHTML(dog.name)+'</strong></button>'+(url?'<small class="stage-side-credit">'+(link?'<a href="'+esc(link)+'" target="_blank" rel="noopener">'+credit+'</a>':credit)+(lic?' · <a href="'+esc(lic)+'" target="_blank" rel="noopener">Licencia</a>':'')+'</small>':'')+'</div>'};
 const count=top.length;
 stage.innerHTML='<div class="stage-title"><span class="eyebrow">DESCUBRE TUS AFINIDADES</span><span class="stage-position">'+(featuredIndex+1)+' / '+count+'</span></div><div class="stage-deck" data-direction="'+esc(direction)+'">'+side(-1)+'<article class="stage-center" data-breed="'+esc(b.id)+'" data-slot="0"><div class="stage-photo">'+image(b)+'</div><div class="stage-content"><span class="eyebrow">'+(r.status==="Compatible"?"UNA RAZA QUE PODRÍA ENCAJAR CONTIGO":r.status==="Compatibilidad moderada"?"UNA ALTERNATIVA A CONSIDERAR":"ALTERNATIVA · REVISA SUS NECESIDADES")+'</span><h3>'+breedNameHTML(b.name)+'</h3><p class="stage-brief">'+esc(breedBrief(b))+'</p><div class="stage-quick-facts"><span>'+esc(breedSizeLabel(b))+'</span><span>'+esc(life(b))+'</span><button type="button" class="stage-detail-link" data-detail="'+esc(b.id)+'">Ver ficha completa</button></div><div class="scoreline">'+affinityMark(r.score,r)+'<div><b>'+esc(r.status)+'</b><div class="muted">'+(evidenceLine(r))+'</div></div></div>'+(r.warnings.length?'<p class="warning">'+esc(r.warnings[0])+'</p>':'')+'<div class="stage-actions"><button class="primary" data-reason="'+esc(b.id)+'">Descubrir nuestra afinidad →</button><button class="secondary" data-find="'+esc(b.id)+'">Dónde conseguirlo</button><button class="primary" data-budget="'+esc(b.id)+'">Ver alimentos</button><button class="secondary" data-add="'+esc(b.id)+'">+ Comparar</button></div></div></article>'+side(1)+'</div>';
 if(before.length)animateCarousel(stage,before,direction);
}
function renderChosen(){const chosen=lookup($("budgetBreed").value);if(!chosen)return;$("chosenBreedSummary").innerHTML='<div><span class="eyebrow">ALIMENTOS PARA</span><h3>'+breedNameHTML(chosen.name)+'</h3><p>Productos según su tamaño y etapa de vida.</p></div>';}
function recommendations(){
 const p=profile(),all=rank(p,breeds),{eligible,pending,provisional}=selectRecommendations(p,all);
 ranked=eligible;listings.options(all,eligible);
 if(!$("budgetPanel").hidden&&!eligible.some(r=>r.breed.id===$("budgetBreed").value))$("budgetPanel").hidden=true;
 updateCoverage();
 const good=ranked.filter(r=>r.status==="Compatible").length;
 const sizeLabel={mini:"mini",small:"pequeñas",medium:"medianas",large:"grandes y gigantes",giant:"gigantes"}[p.size];
 const scope=sizeLabel?"razas "+sizeLabel:"razas";
 $("matchSummary").textContent=breeds.length?ranked.length?ranked.length+" "+scope+" ordenadas por compatibilidad y afinidad · "+good+" compatibles. "+(!good?"Revisa las alternativas y sus ajustes.":""):"No hay razas evaluables de este tamaño. Consulta Universo canino.":"Preparando el catálogo…";
 $("coveragePending").textContent=[provisional.length?provisional.length+" opciones de compatibilidad moderada con información parcial; confirma los datos faltantes.":"",pending.length?pending.length+" "+scope+" pendientes de información; no se incluyen en las recomendaciones.":""].filter(Boolean).join(" ");
 featured();renderChosen();
 const highlighted=new Set(featuredRows().map(r=>r.breed.id)),filter=$("matchFilter").value,remaining=ranked.filter(r=>!highlighted.has(r.breed.id)&&(filter==="all"||r.status===filter));
 $("matches").innerHTML=remaining.length?remaining.slice(0,matchLimit).map(r=>card(r.breed,r)).join(""):breeds.length?'<p class="muted">'+(ranked.length?"No hay más razas para este filtro.":"Prueba ajustar tu perfil o completar los datos disponibles. No se mostrarán otros tamaños automáticamente.")+'</p>':empty();
 $("moreMatches").hidden=remaining.length<=matchLimit;$("moreMatchesHeading").hidden=!ranked.length;scheduleCarousel();
}

const matchStage=$("matchStage");
matchStage.tabIndex=0;matchStage.setAttribute("aria-label","Carrusel de razas. Flechas del teclado para cambiar; espacio para pausar o reanudar.");
$("closeFoodCatalog").addEventListener("click",()=>{$("budgetPanel").hidden=true;matchStage.scrollIntoView({block:"center",behavior:reduceMotion.matches?"instant":"smooth"});scheduleCarousel()});
function advanceFeatured(step,target){
 const count=featuredRows().length;
 if(count<2||matchStage.classList.contains("carousel-moving"))return;
 featuredIndex=target===undefined?featuredIndex+step:target;
 featured(step<0?"backward":"forward");scheduleCarousel();
}
matchStage.addEventListener("click",e=>{
 const b=e.target.closest("button[data-feature]");if(!b)return;
 const count=featuredRows().length,index=Number(b.dataset.feature);
 if(!count||index===featuredIndex)return;
 const step=index===(featuredIndex-1+count)%count?-1:1;
 advanceFeatured(step,index);
 if(b.matches(":focus-visible"))matchStage.focus({preventScroll:true});
});
matchStage.addEventListener("keydown",e=>{
 if(e.target!==matchStage)return;
 if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();advanceFeatured(e.key==="ArrowLeft"?-1:1);matchStage.focus({preventScroll:true})}
 if(e.key===" "){e.preventDefault();carouselPaused=!carouselPaused;if(!carouselPaused)matchStage.blur();scheduleCarousel()}
});
let swipeStart=null;
matchStage.addEventListener("touchstart",e=>{const t=e.changedTouches[0];swipeStart={x:t.clientX,y:t.clientY}},{passive:true});
matchStage.addEventListener("touchend",e=>{if(!swipeStart)return;const t=e.changedTouches[0],dx=t.clientX-swipeStart.x,dy=t.clientY-swipeStart.y;swipeStart=null;if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(dy)*1.5)advanceFeatured(dx<0?1:-1)},{passive:true});
matchStage.addEventListener("touchcancel",()=>{swipeStart=null},{passive:true});
matchStage.addEventListener("focusin",scheduleCarousel);
matchStage.addEventListener("focusout",()=>setTimeout(scheduleCarousel,0));
document.addEventListener("visibilitychange",scheduleCarousel);
$("detail").addEventListener("close",scheduleCarousel);
reduceMotion.addEventListener?.("change",scheduleCarousel);
if(typeof IntersectionObserver!=="undefined")new IntersectionObserver(entries=>{carouselVisible=entries[0].isIntersecting;scheduleCarousel()},{threshold:.15}).observe(matchStage);

function catalogCard(b){
 const history=catalogHistory(b),localized=descriptionES(b),origin=originES(b.origin);
 const original=localized.original&&localized.kind!=="translation"?'<details class="catalog-original"><summary>Descripción original de la fuente (inglés)</summary><p lang="en">'+esc(localized.original)+'</p></details>':"";
 const facts=breedRows(b).filter(([k])=>!["Tamaño","Esperanza de vida"].includes(k)).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join("");
 const references=(b.sources||[]).filter(s=>safeUrl(s?.url)).slice(0,6).map(s=>'<li><a href="'+esc(safeUrl(s.url))+'" target="_blank" rel="noopener noreferrer">'+esc(s.title||"Referencia del registro")+'</a></li>').join("");
 const historyLink=history&&safeUrl(history.url)?'<a href="'+esc(safeUrl(history.url))+'" target="_blank" rel="noopener noreferrer">Consultar referencia del registro: '+esc(history.label)+'</a>':"";
 return '<article class="breed catalog-breed">'+image(b)+'<div class="breedbody"><span class="tag">'+esc(breedSizeLabel(b))+'</span><h3>'+breedNameHTML(b.name)+'</h3><div class="catalog-facts"><span><b>Origen:</b> '+esc(origin)+'</span><span><b>Esperanza de vida:</b> '+esc(life(b))+'</span></div><h4 class="catalog-subtitle">Personalidad y características</h4><p class="breed-brief">'+esc(localized.kind==="translation"?localized.text:breedBrief(b))+'</p><section class="catalog-history"><h4>Historia de la raza</h4>'+(history?history.paragraphs.map(p=>'<p>'+esc(p)+'</p>').join(""):'<p>Aún no contamos con una reseña histórica de esta raza.</p>')+(history?'<small class="muted">Reseña editorial en español.</small>':"")+historyLink+'</section><details class="catalog-original"><summary>Medidas y actividad</summary><dl class="breed-facts">'+facts+'</dl></details>'+original+(references?'<details class="catalog-original"><summary>Referencias de esta raza</summary><ul>'+references+'</ul></details>':"")+'<a class="catalog-source" href="https://dogapi.dog/api/v2/breeds/'+encodeURIComponent(b.id)+'" target="_blank" rel="noopener noreferrer">Registro de características: Dog API</a></div></article>';
}
function catalog(){const q=plain($("search").value),s=$("sizeFilter").value;const found=breeds.filter(b=>plain([b.name,breedNameES(b.name),...b.aliases].join(" ")).includes(q)&&sizeMatches(s,b));$("catalogSummary").textContent=found.length+" razas encontradas";$("catalog").innerHTML=found.length?found.slice(0,catalogLimit).map(catalogCard).join(""):breeds.length?'<div class="notice">No hay coincidencias. Cambia los filtros.</div>':empty();$("moreCatalog").hidden=found.length<=catalogLimit}
function options(chosen,blank=true){return (blank?'<option value="">Selecciona una raza</option>':"")+breeds.map(b=>'<option value="'+esc(b.id)+'" '+(chosen===b.id?"selected":"")+'>'+esc(breedNameLabel(b.name))+'</option>').join("")}
function traitProfile(b){return '<section class="trait-section"><div class="trait-section-head"><div><span class="eyebrow">CONOCE SU PERSONALIDAD</span><h3>Características de la raza</h3></div><p>Las tendencias se expresan en cinco niveles. Más puntos no significa que sea mejor para ti.</p></div><div class="trait-grid">'+traitCards.map(([k,n,icon,labels,desc])=>'<article class="trait-card"><div class="trait-card-heading"><span class="trait-icon">'+traitIcon(icon)+'</span><div><h4>'+esc(n)+'</h4><p>'+esc(desc)+'</p></div></div>'+levelVisual(k,b.traits?.[k])+'</article>').join("")+'</div></section>';}
function compare(){
 const arr=selected.map(lookup).filter(Boolean),p=profile();
 $("selectors").innerHTML=selected.map((id,i)=>'<select aria-label="Raza '+(i+1)+'" data-slot="'+i+'">'+options(id)+'</select>').join("");
 if(!arr.length){$("comparison").innerHTML='<div class="notice">Selecciona hasta tres razas para comparar sus necesidades.</div>';return}
 const results=arr.map(b=>evaluate(p,b)),rows=[["Afinidad final",...results.map(r=>r.score===null?"No disponible":r.score+"%"+(r.coverage<1?" (provisional)":""))],["Resultado",...results.map(r=>r.status)],["Motivo de la evaluación",...results.map(evidenceLine)],["Origen",...arr.map(b=>originES(b.origin))],...breedRows(arr[0]).map(([label],i)=>[label,...arr.map(b=>breedRows(b)[i][1])])];
 $("comparison").innerHTML='<div class="comparison-grid" style="--n:'+arr.length+'">'+arr.map(b=>'<article class="compare-item">'+image(b)+'<h3>'+breedNameHTML(b.name)+'</h3><button class="secondary" data-reason="'+esc(b.id)+'">Ver coincidencias y ajustes</button></article>').join("")+'</div><div class="comparison-scroll"><table class="comparison-table"><thead><tr><th scope="col">Característica</th>'+arr.map(b=>'<th scope="col">'+breedNameHTML(b.name)+'</th>').join("")+'</tr></thead><tbody>'+rows.map(row=>'<tr><th scope="row">'+esc(row[0])+'</th>'+row.slice(1).map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>').join("")+traitCards.map(([k,label,icon])=>'<tr class="trait-compare-row"><th scope="row"><span class="trait-compare-label"><span class="trait-icon">'+traitIcon(icon)+'</span>'+esc(label)+'</span></th>'+arr.map(b=>'<td>'+levelVisual(k,b.traits?.[k],true)+'</td>').join("")+'</tr>').join("")+'</tbody></table></div><p class="muted">Los cinco niveles describen tendencias de la raza; no representan una calificación de calidad ni sustituyen la afinidad personal.</p>';
}
function friendlyFact(f,p,b){
 const labels={R01:"Tiempo para paseos",R02:"Ritmo de vida",R03:"Tu vivienda",R04:"Educación y aprendizaje",R05:"Convivencia familiar",R06:"Otros perros",R07:"Tamaño",R08:"Ruido en casa",R09:"Cuidado del pelaje",R13:"Tipo de compañero",R17:"Caída de pelo",R18:"Babeo",R19:"Convivencia con visitas"};
 const names={match:"Encaja contigo",partial:"Conviene considerar",mismatch:"Necesita atención",unknown:"Información no disponible"};
 const icons={match:"✓",partial:"~",mismatch:"!",unknown:"?"};
 const [mine,dog]=criterionValues(f,p,b),action=adjustment(f,p,b),key=({R02:"energy",R03:"apartment_friendly",R04:"trainability",R05:"good_with_children",R06:"good_with_dogs",R08:"barking",R09:"grooming",R17:"shedding",R18:"drooling",R19:"good_with_strangers"})[f.id];
 return '<article class="fit-tile '+esc(f.status)+'"><span class="fit-icon" aria-hidden="true">'+icons[f.status]+'</span><div><small>'+names[f.status]+'</small><h4>'+esc(labels[f.id]||f.label)+'</h4><dl class="criterion-values"><div><dt>Tu perfil</dt><dd>'+esc(mine)+'</dd></div><div><dt>La raza</dt><dd>'+(key?levelVisual(key,b.traits?.[key],true):esc(dog))+'</dd></div></dl><p>'+esc(f.detail)+'</p>'+(f.source?'<small>Fuente: <a href="'+esc(f.source.url)+'" target="_blank" rel="noopener">'+esc(f.source.provider)+'</a></small>':"")+(action?'<p class="criterion-action"><b>Qué hacer:</b> '+esc(action)+'</p>':"")+'</div></article>';
}
function appendReasonCare(chosen){
 const container=$("reasoning"),section=document.createElement("details");section.className="affinity-care";
 const summary=document.createElement("summary");summary.textContent="Consejos prácticos para cuidar a tu "+chosen.name;section.append(summary);
 const label=document.createElement("label");label.className="field";label.textContent="Etapa de vida";
 const select=document.createElement("select");for(const [id,name] of [["puppy","Cachorro"],["adult","Adulto"],["senior","Sénior"]])select.add(new Option(name,id));select.value=detailCareStage;label.append(select);section.append(label);
 const box=document.createElement("div");box.className="care-plan";box.setAttribute("aria-live","polite");section.append(box);
 const text=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
 function render(){
  detailCareStage=select.value;box.replaceChildren();
  const intro=text(box,"p","Consejos para "+chosen.name+" según su etapa de vida y los datos disponibles de la raza. Ajusta los cuidados al perro individual.");intro.className="care-intro";
  const grid=document.createElement("div");grid.className="care-grid";box.append(grid);
  for(const note of carePlan(chosen,detailCareStage)){const item=document.createElement("article");item.className="care-tip";grid.append(item);text(item,"h4",note.title);text(item,"p",note.advice);const basis=text(item,"small",note.basis);basis.className="muted";for(const key of note.refs){const src=careSources[key];if(src){const link=text(item,"a",src.label);link.href=src.url;link.target="_blank";link.rel="noopener noreferrer";}}}
  text(box,"small","Orientación educativa, no diagnóstico ni sustituto de la consulta veterinaria. Las recomendaciones se adaptan a rasgos conocidos; los datos ausentes no se inventan.");
 }
 select.addEventListener("change",render);render();
 const edit=container.querySelector('button[data-go="perfil"]');if(edit)container.insertBefore(section,edit);else container.append(section);
}
function reasoning(){
 const current=$("reasonBreed").value,chosen=lookup(current)||rank(profile(),breeds)[0]?.breed;
 $("reasonBreed").innerHTML=options(chosen?.id,false);
 if(!chosen){$("reasoning").innerHTML=empty();return}
 const r=evaluate(profile(),chosen),p=profile(),positive=r.facts.filter(f=>f.status==="match"),other=r.facts.filter(f=>f.status!=="match"&&f.status!=="unknown"),unknown=r.facts.filter(f=>f.status==="unknown");
 $("reasoning").innerHTML='<div class="fit-hero">'+image(chosen)+'<div class="fit-copy"><span class="eyebrow">TU CONEXIÓN PERSONAL</span><h3>'+breedNameHTML(chosen.name)+'</h3><div class="scoreline">'+affinityMark(r.score,r)+'<div><b>'+esc(r.status)+'</b><div class="muted">'+esc(evidenceLine(r))+'</div></div></div>'+(r.coverage<1?'<p class="muted">Hay características sin información suficiente.</p>':'')+r.warnings.map(w=>'<p class="warning">'+esc(w.replace("Hay necesidades importantes sin cubrir:","Necesidades que conviene atender:").replace("Información insuficiente para una recomendación firme.","Aún no contamos con información suficiente para recomendar esta raza con confianza."))+'</p>').join("")+'</div></div><h3>Coincidencias confirmadas ('+positive.length+')</h3><div class="fit-grid">'+(positive.length?positive.map(f=>friendlyFact(f,p,chosen)).join(""):'<p class="muted">No encontramos coincidencias claras con la información disponible.</p>')+'</div><h3>Diferencias y ajustes ('+other.length+')</h3><div class="fit-grid">'+(other.length?other.map(f=>friendlyFact(f,p,chosen)).join(""):'<p class="muted">No se detectaron otros ajustes en los aspectos evaluados. Conoce siempre al perro individualmente.</p>')+'</div>'+(unknown.length?'<h3>Datos por confirmar ('+unknown.length+')</h3><div class="fit-grid">'+unknown.map(f=>friendlyFact(f,p,chosen)).join("")+'</div>':"")+'<p class="muted">Primero se consideran las necesidades esenciales. Si alguna no está cubierta, la afinidad final no puede superar el 79% ni el grado de cumplimiento de la necesidad más afectada. Las ponderaciones y límites son reglas de PetMatch, no probabilidades ni escalas veterinarias validadas.</p><p class="muted">Datos de la raza: <a href="https://dogapi.dog/api/v2/breeds/'+encodeURIComponent(chosen.id)+'" target="_blank" rel="noopener noreferrer">registro de Dog API</a>. <a href="https://avma.org/resources/pet-owners/petcare/selecting-pet-dog" target="_blank" rel="noopener noreferrer">Orientación AVMA</a>.</p><button class="secondary" data-go="perfil">Editar mis preferencias</button>';
 appendReasonCare(chosen);
}
const sourceSessions=new Map(),primaryBreeds=new Map();
let stopEnrichment=false;
const aliasesFor=b=>safeAliases(b,[...primaryBreeds.values()]);
let sourceBusy=false;
function applySources(b,providers){const base=primaryBreeds.get(b.id)||b,combined=combineResponses(sourceSessions.get(b.id),providers);sourceSessions.set(b.id,combined);const updated=mergeEvidence(base,combined,aliasesFor(base));breeds=breeds.map(v=>v.id===b.id?updated:v);return updated;}
function updateCoverage(){
 const p=profile(),evaluated=breeds.map(b=>evaluate(p,b)),{complete,pending}=partitionCoverage(evaluated),rows=breeds.map(b=>assessEvidence(primaryBreeds.get(b.id)||b,b,evaluate,p)),n=rows.length;
 const known=rows.reduce((a,b)=>a+b.knownAfter-b.knownBefore,0),avg=k=>n?(100*rows.reduce((a,b)=>a+b[k],0)/n).toFixed(1):"0";
 $("sourceAudit").textContent="Razas consultadas: "+sourceSessions.size+"/"+n+" · Cobertura media: "+avg("before")+"% → "+avg("after")+"% · Criterios recuperados: "+known+" · Completas para este perfil: "+complete.length+"/"+n+" · Razas con aporte de Open Dog Registry: "+breeds.filter(b=>Object.values(b.evidenceSources||{}).some(e=>e.quality==="secondary")).length;
 const gaps=coverageGaps(pending);$("sourceGaps").textContent=gaps.length?"Datos por confirmar: "+gaps.map(g=>g.label+" ("+g.count+")").join(" · "):n?"Todos los criterios de este perfil tienen información.":"";
 $("coverageRows").innerHTML=pending.sort((a,b)=>a.breed.name.localeCompare(b.breed.name)).map(r=>'<tr><td>'+breedNameHTML(r.breed.name)+'</td><td>'+esc(r.facts.filter(f=>f.value===null).map(f=>f.label).join(", "))+'</td><td><button class="secondary" data-detail="'+esc(r.breed.id)+'">Ver fuentes</button></td></tr>').join("");
 $("coverageDetails").hidden=!pending.length;
 const rich=breeds.map(auditBreed),activeIds=new Set(complete.map(r=>r.breed.id));$("richAudit").textContent=rich.filter(r=>r.coreComplete).length+"/"+n+" con 12 campos base del motor · "+rich.filter(r=>r.richComplete).length+"/"+n+" con los 23 campos de ficha · "+rich.filter((r,i)=>r.richComplete&&activeIds.has(breeds[i].id)).length+" también completas para tu perfil. Presencia y formato de datos; no certificación veterinaria de cada valor.";
 $("richRows").innerHTML=rich.slice().sort((a,b)=>b.known-a.known||a.name.localeCompare(b.name)).map(r=>'<tr><td>'+breedNameHTML(r.name)+'</td><td>'+r.known+'/'+r.total+'</td><td>'+esc(r.missing.join(", ")||"Sin campos faltantes en esta auditoría")+'</td></tr>').join("");
}


const sourceStatus={ok:"Consultada",no_key:"Falta clave",not_found:"Sin coincidencia exacta",ambiguous:"Coincidencia ambigua",denied:"Acceso no habilitado",quota:"Cuota agotada",unavailable:"No disponible"};
function sourcePanel(b){
 const checks=b.sourceChecks||[], entries=Object.entries(b.evidenceSources||{}),diff=b.sourceDifferences||[],care=b.sourceCare||[];
 const value=v=>typeof v==="object"?JSON.stringify(v):String(v);
 return '<section class="source-panel"><h3>Fuentes complementarias</h3><p class="muted">Consulta opcional: se completan datos ausentes y se conservan los valores originales en caso de discrepancia.</p><button class="secondary" data-enrich="'+esc(b.id)+'">Consultar ambas APIs</button><div role="status" class="source-message"></div>'+(checks.length?'<div class="source-checks">'+checks.map(c=>'<p><a href="'+esc(c.url)+'" target="_blank" rel="noopener">'+esc(c.provider)+'</a> · '+esc(sourceStatus[c.status]||"Sin respuesta")+(c.matchedName?" · "+esc(c.matchedName):"")+'</p>').join("")+'</div>':'')+(entries.length?'<h4>Datos complementados</h4><ul>'+entries.map(([k,v])=>'<li>'+esc(k.replace("traits.",""))+' · '+esc(v.provider)+'</li>').join("")+'</ul>':'')+(diff.length?'<details><summary>Discrepancias entre fuentes ('+diff.length+')</summary><ul>'+diff.map(d=>'<li>'+esc(d.field)+': '+esc(value(d.primary))+' conservado; '+esc(d.provider)+' indica '+esc(value(d.alternate))+'</li>').join("")+'</ul></details>':'')+(care.length?'<details><summary>Cuidados adicionales de The Dog API (texto original)</summary>'+care.map(c=>'<p><b>'+esc(c.label)+'</b> · '+esc(c.text)+'</p>').join("")+'</details>':'')+'</section>';
}
async function enrichBreed(id,button){
 const b=lookup(id);if(!b||button.disabled||sourceBusy)return;
 const msg=button.parentElement.querySelector(".source-message");button.disabled=true;sourceBusy=true;if(msg)msg.textContent="Consultando fuentes…";
 try{const enabled=await sourcesHealth(),selected=["dog","ninjas"].filter(p=>enabled[p]);if(!selected.length){if(msg)msg.textContent="Configura las claves en el servidor.";return}const providers=await consultSources(b.name,fetch,selected,aliasesFor(primaryBreeds.get(b.id)||b));const updated=applySources(b,providers);setBudgetBreeds(breeds);render();updateCoverage();if($("detail").open&&button.isConnected){$("detail").close();detail(updated)}toast("Fuentes consultadas; resultados actualizados.")}
 catch(e){if(msg)msg.textContent=e.message+" Inicia el servidor local y verifica las claves."}finally{button.disabled=false;sourceBusy=false}
}
async function enrichBatch(button,all=false){
 if(button.disabled||sourceBusy||loading)return;
 sourceBusy=true;stopEnrichment=false;
 const controls=[$("enrichBatch"),$("enrichAll")],stop=$("enrichStop"),status=$("enrichStatus");
 controls.forEach(x=>x.disabled=true);stop.hidden=false;stop.disabled=false;
 let done=0,filled=0,blocked={},total=0;
 try{
 const enabled=await sourcesHealth();if(!enabled.dog&&!enabled.ninjas){status.textContent="Configura al menos una clave en el servidor local.";return}
 const p=profile(),pool=partitionCoverage(rank(p,breeds)).pending.filter(r=>needsLookup(sourceSessions.get(r.breed.id),enabled));
 const batch=all?pool:pool.slice(0,5);total=batch.length;if(!total){status.textContent="No quedan razas pendientes para los proveedores configurados en esta sesión.";return}
 for(const {breed:b} of batch){
 if(stopEnrichment)break;
 const previous=sourceSessions.get(b.id)||{},selected=["dog","ninjas"].filter(k=>enabled[k]&&!blocked[k]&&!terminalResponse(previous[k]));
 if(!selected.length){if(!["dog","ninjas"].some(k=>enabled[k]&&!blocked[k]))break;continue;}
 status.textContent="Consultando "+b.name+" · "+done+" completadas de "+total+" · "+filled+" mejoradas";
 const base=primaryBreeds.get(b.id)||b,providers=await consultSources(b.name,fetch,selected,aliasesFor(base)),updated=applySources(b,providers);done++;
 if(assessEvidence(base,updated,evaluate,p).knownAfter>assessEvidence(base,b,evaluate,p).knownAfter)filled++;
 for(const [k,v] of Object.entries(providers))if(selected.includes(k)&&["quota","denied","unavailable","no_key"].includes(v.status))blocked[k]=v.status;
 if(done%5===0)updateCoverage();
 }
 const details=Object.entries(blocked).map(([k,v])=>(k==="dog"?"The Dog API":"API Ninjas")+": "+(sourceStatus[v]||v)).join(" · ");
 status.textContent=(stopEnrichment?"Pausado. ":"")+done+" razas consultadas; "+filled+" con criterios recuperados."+(details?" Proveedores pausados: "+details+".":"")+" Puedes continuar con las pendientes en esta sesión.";
 }catch(e){status.textContent=done+" consultas completadas. "+e.message}finally{controls.forEach(x=>x.disabled=false);stop.hidden=true;sourceBusy=false;setBudgetBreeds(breeds);render();updateCoverage()}
}
function detail(b){const r=evaluate(profile(),b),localized=descriptionES(b);const sources=b.sources.map(s=>{const url=safeUrl(s?.url);return url?'<li><a href="'+esc(url)+'" target="_blank" rel="noopener">'+esc(s.title||url)+'</a></li>':""}).join("");$("detailContent").innerHTML=image(b)+'<h2>'+breedNameHTML(b.name)+'</h2><div class="scoreline">'+affinityMark(r.score,r)+'<div><b>'+esc(r.status)+'</b><div class="muted">'+esc(evidenceLine(r))+'</div></div></div><p>Origen: '+esc(originES(b.origin))+'</p>'+factList(b)+'<p class="muted">'+(localized.kind==="translation"?"Acerca de esta raza (traducción al español)":"Características de la raza (resumen en español)")+'</p><p>'+esc(localized.text)+'</p>'+(localized.original?'<details class="original-description"><summary>Consultar descripción original de la fuente (inglés)</summary><p lang="en">'+esc(localized.original)+'</p></details>':"")+traitProfile(b)+sourcePanel(b)+(sources?'<h3>Fuentes de la raza</h3><ul>'+sources+'</ul>':"")+'<div class="actions"><button class="secondary" data-add="'+esc(b.id)+'">+ Comparar</button><button class="secondary" data-reason="'+esc(b.id)+'">Conocer mi afinidad</button><button class="secondary" data-find="'+esc(b.id)+'">Dónde conseguirlo</button><button class="secondary" data-budget="'+esc(b.id)+'">Ver alimentos</button></div>';$("detail").showModal()}
function render(){if(active==="afinidad")recommendations();else if(active==="razas")catalog();else if(active==="comparar")compare();else if(active==="inferir")reasoning()}
function applyCatalog(data,live){primaryBreeds.clear();for(const b of data.breeds)primaryBreeds.set(b.id,b);breeds=data.breeds.map(b=>sourceSessions.has(b.id)?mergeEvidence(b,sourceSessions.get(b.id),aliasesFor(b)):b).sort((a,b)=>a.name.localeCompare(b.name));setBudgetBreeds(breeds);if(heroFallback.hidden===false)tryCatalogHero();$("status").textContent=(data.local?"Base local · ":live?"Catálogo disponible · ":"Catálogo guardado · ")+breeds.length+" razas"+(live?"":" · "+new Date(data.date).toLocaleDateString("es-MX"));selected=selected.map(id=>lookup(id)?id:"");render();updateCoverage()}
async function connect(){if(loading||sourceBusy)return;loading=true;$("refresh").disabled=true;render();$("status").textContent="Preparando las razas…";try{applyCatalog(await loadCatalog(),true);toast("Catálogo actualizado")}catch(e){const cached=readCache();if(cached){applyCatalog(cached,false);toast("No se pudo actualizar; usando copia local.")}else{$("status").textContent="Catálogo no disponible";render();toast("No pudimos cargar las razas. Comprueba tu conexión e intenta actualizar.")}}finally{loading=false;$("refresh").disabled=false;render()}}
document.addEventListener("petmatch:breed-selected",renderChosen);
document.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;if(b.hasAttribute("data-retry-catalog"))connect();else if(d.tab||d.go)go(d.tab||d.go);else if(d.find&&lookup(d.find)){if($("detail").open)$("detail").close();const origin=active;go("afinidad");if(active!=="afinidad")return;listingReturnTab=origin==="razas"?"razas":"afinidad";$("listingClose").textContent=listingReturnTab==="razas"?"← Volver a Universo canino":"← Volver a las recomendaciones";$("budgetPanel").hidden=true;listings.choose(d.find);scheduleCarousel()}else if(d.budget&&lookup(d.budget)){if($("detail").open)$("detail").close();go("afinidad");listings.close(false);$("budgetPanel").hidden=false;openBudgetFor(d.budget,true);scheduleCarousel()}else if(d.enrich&&lookup(d.enrich))enrichBreed(d.enrich,b);else if(d.detail&&lookup(d.detail))detail(lookup(d.detail));else if(d.add&&lookup(d.add)){if(selected.includes(d.add))return toast("Esta raza ya está en el comparador.");const slot=selected.indexOf("");if(slot===-1)return toast("El comparador admite tres razas. Quita una primero.");selected[slot]=d.add;toast("Raza añadida al comparador");if(active==="comparar")compare()}else if(d.reason&&lookup(d.reason)){if($("detail").open)$("detail").close();go("inferir");$("reasonBreed").value=d.reason;reasoning()}});
function syncRange(input,output){const min=Number(input.min),max=Number(input.max),value=Number(input.value);input.style.setProperty("--range-fill",((value-min)/(max-min)*100)+"%");output.textContent=value+" min";}
function profileChanged(){clearTimeout(carouselTimer);listings.close(false);$("budgetPanel").hidden=true;ranked=[];matchLimit=12;featuredIndex=0;$("matchFilter").value="all";syncRange($("minutesRange"),$("minutesOut"));saveProfile();if(active==="afinidad")recommendations();}
form.addEventListener("input",profileChanged);form.addEventListener("change",profileChanged);form.addEventListener("submit",e=>{e.preventDefault();try{validateProfile(profile())}catch{toast("Revisa tus preferencias antes de continuar.");return}if(!hasHousing(profile())){toast("Completa el espacio interior y exterior de tu vivienda.");form.reportValidity();return}if(!hasLocation(profile())){toast("Completa país, estado, municipio y clima habitual.");return}profileChanged();go("afinidad");climateContext.refresh()});$("start").onclick=()=>go("perfil");$("newProfile").onclick=()=>{if(!window.confirm("¿Iniciar un perfil nuevo? Se restablecerán tus respuestas y comparaciones."))return;active="perfil";form.reset();profileLocation.reset();climateContext.reset();selected=["","",""];$("reasonBreed").value="";profileChanged();try{localStorage.removeItem("petmatch-profile")}catch{}world?.update();go("perfil");toast("Perfil nuevo listo")};$("refresh").onclick=connect;$("enrichBatch").onclick=()=>enrichBatch($("enrichBatch"));$("enrichAll").onclick=()=>enrichBatch($("enrichAll"),true);$("enrichStop").onclick=()=>{stopEnrichment=true;$("enrichStop").disabled=true;$("enrichStatus").textContent="Pausando después de la consulta actual…";};$("theme").onclick=()=>{document.body.classList.toggle("dark");try{localStorage.setItem("petmatch-theme",document.body.classList.contains("dark")?"dark":"light")}catch{}};$("search").oninput=$("sizeFilter").onchange=()=>{catalogLimit=12;catalog()};$("matchFilter").onchange=()=>{matchLimit=12;featuredIndex=0;recommendations()};$("moreMatches").onclick=()=>{matchLimit+=12;recommendations()};$("moreCatalog").onclick=()=>{catalogLimit+=12;catalog()};$("selectors").onchange=e=>{const i=Number(e.target.dataset.slot),v=e.target.value;if(!Number.isInteger(i)||i<0||i>=selected.length)return;if(v&&!lookup(v))return;if(v&&selected.includes(v)&&selected[i]!==v){toast("Selecciona una raza diferente");compare();return}selected[i]=v;compare()};$("reasonBreed").onchange=reasoning;$("closeDetail").onclick=()=>$("detail").close();
climateContext=mountClimate({getProfile:profile,onChange:()=>{featuredIndex=0;if(active!=="perfil")render();}});
let listingReturnTab="afinidad";
const listings=mountListings({getProfile:profile,breedImage:image,breedDescription:breedBrief,getAliases:aliasesFor,onClose:()=>{if(listingReturnTab==="razas"){go("razas");return;}matchStage.scrollIntoView({block:"center",behavior:"instant"});scheduleCarousel();}});
restore();guide=mountGuide({art:$("guideArt"),message:$("guideMessage"),petButton:$("petGuide")});world=mountWorld({form,profile,preview:$("worldPreview")});syncRange($("minutesRange"),$("minutesOut"));const cache=readCache();if(cache)applyCatalog(cache,false);connect();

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
