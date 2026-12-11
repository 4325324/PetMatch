import {breedNameLabel,breedNameHTML} from "./breed-names.mjs?v=1";
import {MX_STATES,MX_CITIES,US_STATES,assessListing,adoptionAssessment,assessContact,locationEvidence} from "./listing-filters.mjs?v=12";
import {listingReferences} from "./listing-references.mjs?v=5";
import {listingFreshness,titleMatchesDirectory} from "./listing-freshness.mjs?v=2";
import {populateStates,populateCities} from "./location-selects.mjs?v=3";
import {acquisitionLinks,acquisitionName} from "./acquisition-links.mjs?v=2";
import {facebookSearchLinks} from "./facebook-links.mjs?v=3";
// Read-only adoption catalog and optional search-index leads. Never claim availability of a web result.
const $=id=>document.getElementById(id);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm=x=>String(x??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
const safe=x=>{try{const u=new URL(x);return u.protocol==="https:"&&!u.username&&!u.password?u.href:null}catch{return null}};
const link=(u,label)=>safe(u)?'<a href="'+esc(safe(u))+'" target="_blank" rel="noopener noreferrer">'+esc(label)+'</a>':"";
export function individualNotes(p,d){
 const notes=[];
 for(const [active,key,label] of [[p.kids,"ninos","niños"],[p.dogs,"perros","otros perros"]]){
  if(active){const v=d.convivencia?.[key];notes.push({label:"Convivencia con "+label,status:v===true?"Declarada favorable":v===false?"No recomendada":"No informada"});}
 }
 const sizes={mini:"chico",small:"chico",medium:"mediano",large:"grande",giant:"gigante"};
 if(sizes[p.size])notes.push({label:"Tamaño",status:!d.tamano?"No informado":d.tamano===sizes[p.size]||p.size==="large"&&d.tamano==="gigante"?"Coincide":"Diferente"});
 return notes;
}
export function listingAliases(breed,aliases=[]){const translated=norm(breed)==="great dane"?["Gran Danés","Dogo alemán"]:acquisitionName(breed)!==breed?[acquisitionName(breed)]:[];return [...new Set([...translated,...aliases])].slice(0,2);}
export function adoptionParams({breed,city,state,page,kids,dogs,filter}){
 const p=new URLSearchParams({especie:"perro",por_pagina:"12",pagina:String(page)});
 if(breed)p.set("q",(norm(breed)==="great dane"?"Gran Danés":breed).slice(0,80));if(city)p.set("ciudad",city);if(state)p.set("estado",state);
 if(filter&&kids)p.set("apto_ninos","true");if(filter&&dogs)p.set("apto_perros","true");return p;
}
export function breedEvidence(breed,reported){
 if(!breed)return "Raza declarada: "+(reported||"no informada");
 return norm(breed)===norm(reported)?"Coincidencia del nombre de raza declarado":"Coincidencia textual de búsqueda; raza declarada: "+(reported||"no informada");
}
export function mountListings({getProfile,breedImage,breedDescription,getAliases,onClose}){
 const form=$("listingForm"),select=$("listingBreed"),country=$("listingCountry"),mode=$("listingMode"),state=$("listingState"),status=$("listingStatus"),results=$("listingResults"),next=$("listingNext"),submit=$("listingSearch");
 const panel=$("listingPanel"),summary=$("listingChosen"),contacts=$("listingContacts"),contactResults=$("listingContactResults"),outside=$("listingOutside"),outsideResults=$("listingOutsideResults"),manual=$("listingManual");
 let rows=[],recommendedIds=new Set(),page=1,revision=0,controller=null,signature="",last=null,raw=[],hasMore=false,sourceTotal=null,nextStart=null,catalogPage=1,catalogMore=false,nextOffsets=null;
 const selectedState=()=>state.value.trim();
 const selectedRow=()=>rows.find(r=>String(r.breed.id)===select.value);
 function renderSummary(){const r=selectedRow();if(!r){summary.replaceChildren();return;}const b=r.breed;summary.innerHTML='<div class="listing-breed-image">'+breedImage(b)+'</div><div><span class="eyebrow">TU RAZA ELEGIDA</span><h3>'+breedNameHTML(b.name)+'</h3><b>'+esc(r.status)+(r.score===null?"":" · "+esc(r.score)+"% de afinidad final"+(r.coverage<1?" (provisional)":""))+'</b><p class="muted">'+(r.criticalNeeds?.length?esc("Necesidades esenciales pendientes: "+r.criticalNeeds.join(", ")+". "+(r.adjustment?"Afinidad base "+r.baseScore+"%, ajuste −"+r.adjustment+" puntos. ":"")):"")+'La afinidad no garantiza el comportamiento individual.</p>'+(!recommendedIds.has(String(b.id))?'<p class="warning">Esta raza está fuera de tus recomendaciones actuales por tamaño o información insuficiente. Puedes buscarla, pero revisa su afinidad y necesidades antes de elegirla.</p>':'')+'<p>'+esc(breedDescription(b))+'</p></div>';}
 function invalidate(){$("listingReview").hidden=true;$("listingReviewResults").replaceChildren();$("facebookStatus").hidden=true;$("facebookStatus").textContent="";delete $("facebookStatus").dataset.base;revision++;controller?.abort();controller=null;submit.disabled=false;next.hidden=true;results.replaceChildren();contactResults.replaceChildren();outsideResults.replaceChildren();contacts.hidden=true;outside.hidden=true;manual.hidden=true;results.classList.remove("is-empty");$("listingNotice").hidden=true;status.textContent="";last=null;page=1;raw=[];hasMore=false;sourceTotal=null;nextStart=null;catalogPage=1;catalogMore=false;nextOffsets=null;}
 function options(all,eligible=all){
  rows=all;recommendedIds=new Set(eligible.map(r=>String(r.breed.id)));
  const current=select.value,html='<option value="">Selecciona una raza</option>'+all.map(r=>'<option value="'+esc(r.breed.id)+'">'+esc(breedNameLabel(r.breed.name))+'</option>').join("");
  if(html!==signature){signature=html;select.innerHTML=html;select.value=all.some(r=>String(r.breed.id)===current)?current:"";if(!select.value&&!panel.hidden){panel.hidden=true;invalidate();}}
  if(!panel.hidden){renderSummary();renderFacebook();}
 }
 const fbCity=$("facebookCity"),fbDirect=$("facebookDirect"),fbState=$("facebookState");
 const facebookState=()=>fbState.value.trim();
 function renderDirect(){const r=selectedRow(),box=$("acquisitionDirect");box.hidden=!r;if(!r)return;const items=acquisitionLinks({breed:r.breed.name,country:country.selectedOptions[0]?.textContent,countryCode:country.value,state:selectedState(),mode:mode.value,aliases:getAliases(r.breed)});$("acquisitionLinks").innerHTML=items.map(d=>'<article class="acquisition-card"><span class="listing-source">'+(d.kind==="sale"?"Venta · consulta":"Adopción · consulta")+'</span><h4>'+esc(d.title)+'</h4><p class="muted">'+esc(d.description)+'</p><div class="listing-links">'+link(d.url,"Buscar esta raza")+(d.home?" · "+link(d.home,"Abrir directorio"):"")+"</div></article>").join("");}
 function renderFacebook(){
  renderDirect();
  const r=selectedRow();fbDirect.hidden=!r;if(!r)return;
  const loc={breed:acquisitionName(r.breed.name),country:country.selectedOptions[0]?.textContent,countryCode:country.value,state:facebookState(),city:fbCity.value,mode:mode.value};
  $("facebookDirectContext").textContent=[loc.breed,loc.city.trim(),loc.state,loc.country].filter(Boolean).join(" · ");
  const links=facebookSearchLinks(loc);
  $("facebookLocationNotice").textContent=loc.state?"":"Selecciona un estado, provincia o región para buscar en Facebook.";
  if(!links.length){const b=document.createElement("button");b.type="button";b.className="primary";b.disabled=true;b.textContent=mode.value==="both"?"Buscar venta y adopción en Facebook":mode.value==="sale"?"Buscar venta en Facebook":"Buscar adopciones en Facebook";$("facebookDirectLinks").replaceChildren(b);return;}
  $("facebookDirectLinks").replaceChildren(...links.map(item=>{const a=document.createElement("a");a.className="facebook-direct-link";a.href=item.url;a.target="_blank";a.rel="noopener noreferrer";a.textContent=item.kind==="both"?"Buscar venta y adopción en Facebook":item.kind==="sale"?"Buscar publicaciones de venta en Facebook":"Buscar adopciones en Facebook";return a;}));
 }
 fbCity.addEventListener("input",renderFacebook);
 fbState.addEventListener("input",()=>{populateCities(country.value,fbState.value,fbCity,{optional:true});renderFacebook()});
 let previousCountry=null;
 function updateFields(){
  if(country.value!==previousCountry){
   populateStates(country.value,state,{optional:true});
   populateStates(country.value,fbState);
   populateCities(country.value,"",fbCity,{optional:true});
   previousCountry=country.value;
  }
  for(const option of mode.options)option.disabled=false;
  if(mode.selectedOptions[0]?.disabled)mode.value="adoption";

  submit.textContent=mode.value==="sale"?"Buscar perros en venta":mode.value==="both"?"Buscar venta y adopción":"Buscar adopciones";
 }

 function fallbackPhoto(){return '<div class="listing-no-photo"><span aria-hidden="true">🐾</span><small>Fotografía original no disponible</small></div>';}
 function photo(src,label){const u=safe(src);return u?'<div class="listing-media"><img loading="lazy" referrerpolicy="no-referrer" alt="'+esc(label)+'" src="'+esc(u)+'"><span class="listing-photo-label">'+esc(label)+'</span></div>':fallbackPhoto();}
 function card(d,p,breed){
 const u=safe(d.url);if(!u||d.especie!=="perro")return "";
 const loc=[d.refugio?.ciudad,d.refugio?.estado].filter(Boolean).join(", "),facts=[d.raza,d.edad,d.sexo,d.tamano].filter(Boolean).join(" · ");
 const notes=individualNotes(p,d).filter(n=>n.status!=="No informada"&&n.status!=="No informado");
 return '<article class="listing-card">'+photo(d.foto_url,"Foto · Lomitos")+'<div class="listing-content"><span class="listing-source">Adopción · Lomitos</span><h4>'+esc(d.nombre||"Perro en adopción")+'</h4>'+(facts?'<p>'+esc(facts)+'</p>':"")+(loc?'<p>'+esc(loc)+'</p>':"")+(d.refugio?.nombre?'<p class="muted">'+esc(d.refugio.nombre)+'</p>':"")+'<b>Cuota: consultar</b>'+notes.map(n=>'<p class="muted">'+esc(n.label)+': '+esc(n.status)+'</p>').join("")+'<div class="listing-links">'+link(u,"Ver perro")+' '+link(d.solicitud_url,"Solicitar adopción")+'</div></div></article>';
 }
 function sourceName(d){if(d._social||/facebook\.com|fb\.watch/i.test(d.url||""))return "Facebook"+(d._social?" · Apify":" · Google");return d._catalog||d._shelter?"Lomitos":d._place?"Google Maps":String(d.source||"Sitio web");}
 function lead(d,zone,assessment,kind,fresh={kind:"recent"}){
 const u=safe(d.url);if(!u)return "";
 const prices=Array.isArray(d.price_mentions)?d.price_mentions.filter(x=>typeof x==="string").slice(0,3).join(" · "):"";
 return '<article class="listing-card">'+photo(d.thumbnail,d._social?"Foto de la publicación · Facebook":"Miniatura · Google")+'<div class="listing-content"><strong class="listing-platform">'+esc(sourceName(d))+'</strong><span class="listing-source">'+(fresh.kind==="breeder"?"Criadero · contacto":fresh.kind==="directory"?"Directorio · consultar anuncios":kind==="sale"?"Venta":"Adopción")+(d._reference?" · Referencia guardada; vigencia por confirmar":"")+' · '+esc(d.source||"Sitio web")+(d.date?" · "+esc(d.date):"")+'</span><h4>'+esc(d.title)+'</h4>'+(zone?'<p class="muted">'+esc(assessment.location?.match?(assessment.location.label||zone):"Ubicación por confirmar")+'</p>':"")+(assessment.reasons?.includes("Consultar disponibilidad")?'<p class="muted">Consultar disponibilidad</p>':"")+(prices&&["recent","undated"].includes(fresh.kind)?'<b>Precio mencionado: '+esc(prices)+'</b>':"")+(fresh.kind==="breeder"||fresh.kind==="directory"?'<p class="muted">No confirma disponibilidad de un perro. Consulta el sitio original.</p>':"")+(d.snippet?'<p class="listing-snippet">'+esc(d.snippet.slice(0,d._social?650:180))+'</p>':"")+'<div class="listing-links">'+link(u,fresh.kind==="recent"||fresh.kind==="undated"?"Ver publicación en "+(sourceName(d).split(" · ")[0]):"Consultar sitio")+'</div></div></article>';
 }
 function contactCard(d,kind){const map=safe(d.url);return '<article class="listing-card">'+photo(d.thumbnail,"Foto del establecimiento · fuente original")+'<div class="listing-content"><span class="listing-source">'+(kind==="sale"?"Criadero · contacto":"Adopción · contacto")+' · '+esc(d.source||"Lomitos")+'</span><h4>'+esc(d.title)+'</h4><p>'+esc(d.address||"")+'</p>'+(d.phone?'<p>Tel. '+esc(d.phone)+'</p>':"")+'<p class="muted">Pregunta por esta raza; disponibilidad no confirmada.</p><div class="listing-links">'+(map?link(map,d._shelter?"Ver refugio y sus perros":"Ver ubicación en Maps"):"")+' '+link(d.website,"Sitio web")+'</div></div></article>';}
 function display(){
 if(!last)return;
 const known=[],possible=[],places=[],unverified=[],national=[],review=[];const fbCounts={old:new Set(),undated:new Set(),filtered:new Set(),shown:new Set()};let expired=0,undated=0;
 const zone=[last.city,last.state,country.selectedOptions[0]?.textContent].filter(Boolean).join(", ");
 for(const d of [...raw].sort((a,b)=>(b.date||"").localeCompare(a.date||""))){
 if(d._place||d._shelter){const kind=d._mode||"adoption";if(d._shelter?locationEvidence(d.address,{...last}).match:assessContact(d,{...last,mode:kind}))places.push({key:d.url,body:contactCard(d,kind)});continue;}
 const local=d._catalog===true;
 const kind=local?"adoption":d._mode||last.mode;
 if(!["sale","adoption"].includes(kind))continue;
 const filters={...last,mode:kind};
 const fresh=listingFreshness(d);if(fresh.kind==="expired"){expired++;if(d._social)fbCounts.old.add(d.url);continue;}if(fresh.kind==="undated")undated++;if(fresh.kind==="directory"&&!titleMatchesDirectory(d,last.breed,last.aliases))continue;
 const assessment=local?adoptionAssessment(d,filters):assessListing(d,filters);
 if(assessment.level==="exclude"||!assessment.breedMatch){if(d._social)fbCounts.filtered.add(d.url);if(!local&&(last.city||last.state)){const alt=assessListing(d,{...filters,city:"",state:""});if(alt.level!=="exclude"&&alt.breedMatch&&alt.location?.match){const body=lead(d,country.selectedOptions[0]?.textContent||"",alt,kind,fresh);if(body){const row={body,key:d.url,kind,time:fresh.time??0,social:!!d._social};if(["breeder","directory"].includes(fresh.kind))places.push(row);else if(fresh.kind==="undated"){review.push(row);if(d._social)fbCounts.undated.add(d.url);}else{national.push(row);if(d._social)fbCounts.shown.add(d.url);}}}}continue;}
 if(local&&assessment.level!=="match")continue;
 const body=local?card(d,last.profile,last.breed):lead(d,zone,assessment,kind,fresh);
 if(body){const row={body,key:d.url||d.uuid,kind,time:fresh.time??0,social:!!d._social};if(["breeder","directory"].includes(fresh.kind)){places.push(row);continue;}if(fresh.kind==="undated"){review.push(row);if(d._social)fbCounts.undated.add(d.url);continue;}if(d._social)fbCounts.shown.add(d.url);if(!assessment.location?.match)unverified.push(row);else (assessment.level==="match"?known:possible).push(row);}
 }
 const noun=last.mode==="sale"?"publicaciones de venta":last.mode==="adoption"?"publicaciones de adopción":"publicaciones de venta o adopción";
 const seen=new Set();known.push(...possible);known.sort((a,b)=>(b.time||0)-(a.time||0));const unique=known.filter(x=>{if(seen.has(x.key))return false;seen.add(x.key);return true;});

 results.classList.toggle("is-empty",!unique.length&&!controller);
 results.innerHTML=unique.length?unique.map(x=>x.body).join(""):controller?'<p class="muted" role="status">Buscando publicaciones en las fuentes disponibles…</p>':'<div class="listing-empty"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="20" cy="20" r="12"/><path d="m29 29 10 10M16 20h8"/></svg><h3>No hay anuncios individuales recientes verificados</h3><p>'+esc(last.breed)+(zone?" · "+esc(zone):"")+'</p><p class="muted">'+(hasMore?"Puedes consultar más resultados o ampliar la zona.":"Consulta los criaderos, directorios y referencias por verificar que aparecen abajo.")+'</p></div>';
 const sales=unique.filter(x=>x.kind==="sale").length,adoptions=unique.length-sales;
 const distinct=arr=>{const s=new Set();arr.sort((a,b)=>(b.time||0)-(a.time||0));return arr.filter(x=>x.key&&!s.has(x.key)&&s.add(x.key));};
 const verifiedPlaces=distinct(places),other=distinct(unverified),elsewhere=distinct(national),pending=distinct(review);$("listingReview").hidden=!pending.length;$("listingReview").open=unique.length<5&&pending.length>0;$("listingReviewResults").innerHTML=pending.map(x=>x.body).join("");contacts.hidden=!verifiedPlaces.length;contactResults.innerHTML=verifiedPlaces.map(x=>x.body).join("");outside.hidden=!other.length&&!elsewhere.length;outside.open=(!unique.length||other.some(x=>x.social)||elsewhere.some(x=>x.social))&&(other.length+elsewhere.length>0);outsideResults.innerHTML=(elsewhere.length?'<h4 style="grid-column:1/-1">Publicaciones en otras regiones del país</h4>'+elsewhere.map(x=>x.body).join(""):"")+(other.length?'<h4 style="grid-column:1/-1">Ubicación pendiente de confirmar</h4>'+other.map(x=>x.body).join(""):"");
 const placeQuery=[last.city,last.state,country.selectedOptions[0]?.textContent].filter(Boolean).join(", ");const q=[last.breed,last.mode==="adoption"?"en adopción":last.mode==="both"?"(venta OR adopción)":"en venta",placeQuery].join(" ");manual.hidden=false;manual.innerHTML=link("https://www.google.com/search?q="+encodeURIComponent(q),"Buscar más en Google")+" · "+link("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent((last.mode==="sale"?"Criaderos de perros "+last.breed:"Refugios y adopción de perros")+", "+placeQuery),"Explorar en Maps");
 status.textContent=sales+" de venta · "+adoptions+" de adopción · "+verifiedPlaces.length+" contactos/directorios · "+pending.length+" referencias sin fecha verificable · "+zone+(expired?" · "+expired+" anuncios antiguos descartados":"");const fb=$("facebookStatus");if(fb.dataset.base)fb.textContent=fb.dataset.base+" · "+fbCounts.shown.size+" recientes mostradas · "+fbCounts.undated.size+" sin fecha para revisar · "+fbCounts.old.size+" antiguas · "+[...fbCounts.filtered].filter(x=>!fbCounts.shown.has(x)&&!fbCounts.undated.has(x)).length+" sin coincidencia de raza, tipo o zona.";
 $("listingNotice").hidden=!unique.length&&!verifiedPlaces.length&&!other.length;
 $("listingNotice").textContent="Confirma ubicación, fecha, disponibilidad y condiciones de bienestar en la publicación original. Las referencias guardadas no son inventario en tiempo real ni aval del vendedor.";
 next.hidden=!hasMore;next.textContent="Ver más anuncios";
 }
 for(const container of [results,contactResults,outsideResults,$("listingReviewResults")])container.addEventListener("error",e=>{if(e.target.tagName==="IMG"){const media=e.target.closest(".listing-media");if(media)media.outerHTML=fallbackPhoto();}},true);
 async function search(append=false){
  if(!append){invalidate();page=1;}
  if(append&&!last)return;
  const chosen=selectedRow();if(!chosen){status.textContent="Primero selecciona una raza del catálogo.";return;}
  const ticket=++revision,abort=new AbortController();controller=abort;submit.disabled=true;next.hidden=true;
  const p=getProfile(),breed=chosen.breed.name,aliases=listingAliases(breed,getAliases(chosen.breed));
  const input=append?{...last,page,start:nextStart??0}:{breed,aliases,city:"",state:selectedState(),start:0,country:country.value,mode:mode.value,page,kids:p.kids,dogs:p.dogs,filter:false,profile:p};
  const useCatalog=input.mode!=="sale"&&input.country==="mx";
  const combined=input.mode==="both";
  if(!append&&input.country==="mx"){last=input;raw=listingReferences.filter(d=>(combined||d._mode===input.mode)&&(!input.filter||d._mode!=="adoption")&&assessListing(d,{...input,city:"",state:"",mode:d._mode}).breedMatch&&assessListing(d,{...input,city:"",state:"",mode:d._mode}).level!=="exclude");}last=input;display();
  const nationwide=input.country==="mx"&&!input.state&&!input.city;
  const expanded=nationwide&&!append;
  status.textContent=(raw.length?raw.length+" referencias encontradas · ":"")+(expanded?"Buscando publicaciones nacionales y por regiones de México…":"Buscando publicaciones…");
  const timeout=setTimeout(()=>abort.abort(),150000);
  const fb=$("facebookStatus");if(!append){fb.hidden=false;fb.textContent="Facebook · consultando publicaciones de los últimos 90 días…";}
  try{
   const jobs=[];
   if(!append)jobs.push({kind:"social",promise:(async()=>{
    const health=await fetch("/api/health",{signal:abort.signal}).then(r=>r.json());
    if(!health.apify_configured)return {results:[],received:0,disabled:true};
    const r=await fetch("/api/social",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"listings"},body:JSON.stringify({breed:input.breed,aliases:input.aliases,place:[input.city,input.state].filter(Boolean).join(", ").slice(0,100),city:input.city,state:input.state,country:input.country,mode:input.mode}),signal:abort.signal});
    const data=await r.json();if(!r.ok)throw Error(data.error||"Apify no disponible");if(!Array.isArray(data.results))throw Error("Apify: respuesta inesperada");return data;
   })()});
   if(!append||(combined?!!nextOffsets&&Object.keys(nextOffsets).length>0:nextStart!==null))jobs.push({kind:"web",promise:(async()=>{
    const response=await fetch("/api/listings",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"listings"},body:JSON.stringify({breed:input.breed,aliases:input.aliases,place:[input.city,input.state].filter(Boolean).join(", ").slice(0,100),city:input.city,state:input.state,country:input.country,mode:input.mode,start:input.start,...(combined?{offsets:append?nextOffsets:{sale:0,adoption:0}}:{})}),signal:abort.signal});
    const data=await response.json();if(!response.ok)throw Error(data.error||"Error del proveedor");if(!Array.isArray(data.results))throw Error("Respuesta inesperada");
    return data;
   })()});
   if(useCatalog&&(!append||catalogMore))jobs.push({kind:"catalog",promise:(async()=>{
    const response=await fetch("https://lomitos.mx/api/publica/v1/mascotas?"+adoptionParams({...input,page:catalogPage}),{signal:abort.signal,headers:{Accept:"application/json"}});
    if(!response.ok)throw Error("Lomitos no disponible");const data=await response.json();if(!Array.isArray(data.data))throw Error("Respuesta inesperada de Lomitos");return data;
   })()});
   if(useCatalog&&!append)jobs.push({kind:"shelters",promise:(async()=>{const q=new URLSearchParams({por_pagina:"30"});if(input.state)q.set("estado",input.state);if(input.city)q.set("ciudad",input.city);const r=await fetch("https://lomitos.mx/api/publica/v1/refugios?"+q,{signal:abort.signal});if(!r.ok)throw Error("Directorio de refugios no disponible");const d=await r.json();if(!Array.isArray(d.data))throw Error("Respuesta inesperada de refugios");return d;})()});
   let newStart=null,newOffsets=null,newTotal=sourceTotal,success=0,errors=[],socialStatus="";
   const key=d=>(d._catalog?"catalog":d._mode||input.mode)+":"+(d.uuid||d.url||"");
   function merge(incoming){const liveKeys=new Set(incoming.filter(d=>d&&typeof d==="object").map(key));raw=raw.filter(d=>!d._reference||!liveKeys.has(key(d)));const preferred=new Map(incoming.filter(d=>d?._social).map(d=>[key(d),d]));raw=raw.map(d=>preferred.get(key(d))||d);const seen=new Set(raw.map(key));for(const d of incoming)if(d&&typeof d==="object"&&(d.uuid||d.url)&&!seen.has(key(d))){seen.add(key(d));raw.push(d);}}
   await Promise.all(jobs.map(async ({kind,promise})=>{
    let data;
    try{data=await promise;}catch(e){if(ticket===revision){errors.push(e?.message||"Fuente no disponible");if(kind==="catalog")catalogMore=false;if(kind==="social")fb.textContent="Facebook · "+(e?.message||"No disponible");}return;}
    if(ticket!==revision)return;
    if(kind==="social"&&data.disabled){fb.textContent="Facebook · APIFY_TOKEN no configurado en el servidor.";return;}
    success++;const incoming=[];
    if(kind==="social"){incoming.push(...data.results);socialStatus="Facebook: "+data.received+" publicaciones recibidas, "+(data.normalized??data.results.length)+" con enlace y texto";fb.dataset.base=socialStatus+(data.coverage?.length?" · Estado de búsqueda: "+data.coverage.map(x=>x==="rate_limited"?"Facebook limitó temporalmente las consultas":x).join(", "):"")+" · Últimos 90 días; se filtran por raza, ubicación y modalidad.";fb.textContent=fb.dataset.base;}
    else if(kind==="web"){incoming.push(...data.results.filter(d=>!combined||["sale","adoption"].includes(d?._mode)));if(combined){newOffsets=Object.fromEntries(Object.entries(data.next_offsets||{}).filter(([k,v])=>["sale","adoption"].includes(k)&&Number.isInteger(v)&&v>(append?nextOffsets?.[k]??0:0)&&v<=200));}else newStart=Number.isInteger(data.next_start)&&data.next_start>input.start&&data.next_start<=200?data.next_start:null;if(Array.isArray(data.errors)&&data.errors.length)errors.push(...data.errors.map(String));}
    else if(kind==="shelters"){incoming.push(...data.data.filter(d=>d.nombre&&d.url).map(d=>({_shelter:true,_mode:"adoption",title:d.nombre,address:[d.ciudad,d.estado,"México"].filter(Boolean).join(", "),url:d.url,source:"Lomitos"})));}
    else{incoming.push(...data.data.map(d=>({...d,_catalog:true})));catalogMore=data.paginacion?.hay_mas===true&&data.data.length>0;catalogPage++;newTotal=data.paginacion?.total??null;}
    merge(incoming);display();status.textContent+=(socialStatus?" · "+socialStatus:"")+" · Consultando fuentes restantes…";
   }));
   if(ticket!==revision)return;
   controller=null;
   if(!success)throw Error(errors.join("; ")||"No se pudieron consultar las fuentes.");
   const more=(combined?!!newOffsets&&Object.keys(newOffsets).length>0:newStart!==null)||catalogMore;
   if(ticket!==revision)return;
   hasMore=more;nextStart=newStart;nextOffsets=newOffsets;sourceTotal=newTotal;
   last=input;display();if(socialStatus)status.textContent+=" · "+socialStatus;if(!append&&expanded)status.textContent+=" · Búsqueda nacional y regional; no equivale a inventario completo del país.";if(errors.length)status.textContent+=(status.textContent?" · ":"")+"Consultas no disponibles: "+[...new Set(errors)].join("; ");
  }catch(e){if(ticket===revision){controller=null;status.textContent=e.name==="AbortError"?"La consulta tardó demasiado. Intenta nuevamente.":String(e.message||"No se pudo consultar la fuente.");if(!append){const cause=status.textContent;last=input;display();status.textContent+=" · "+cause;}else{page=Math.max(1,page-1);next.hidden=!hasMore;}}}
  finally{clearTimeout(timeout);if(ticket===revision){submit.disabled=false;controller=null;}}
 }
 form.addEventListener("submit",e=>{e.preventDefault();search()});
 next.addEventListener("click",()=>{if(last&&!submit.disabled&&hasMore){page++;search(true)}});
 form.addEventListener("input",()=>{updateFields();invalidate();renderFacebook()});
 form.addEventListener("change",renderFacebook);

 function close(notify=true){panel.hidden=true;invalidate();if(notify)onClose?.();}
 $("listingClose").addEventListener("click",close);updateFields();
 return {options,invalidate,close,choose(id){if(rows.some(r=>String(r.breed.id)===String(id))){select.value=String(id);country.value="mx";mode.value="both";updateFields();state.value="";updateFields();invalidate();fbState.value="";populateCities(country.value,"",fbCity,{optional:true});panel.hidden=false;renderSummary();renderFacebook();panel.scrollIntoView({block:"start",behavior:"instant"});status.textContent="Selecciona país y estado, o busca en todo el país. Facebook tiene su propia ubicación.";}}};
}
