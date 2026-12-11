import {MX_STATES,MX_CITIES,US_STATES,assessListing,adoptionAssessment} from "./listing-filters.mjs?v=5";
import {listingReferences} from "./listing-references.mjs?v=3";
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
export function listingAliases(breed,aliases=[]){const translated=norm(breed)==="great dane"?["Gran Danés","Dogo alemán"]:[];return [...new Set([...translated,...aliases])].slice(0,2);}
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
 const form=$("listingForm"),select=$("listingBreed"),country=$("listingCountry"),mode=$("listingMode"),state=$("listingState"),region=$("listingRegion"),city=$("listingCity"),status=$("listingStatus"),results=$("listingResults"),next=$("listingNext"),submit=$("listingSearch");
 const panel=$("listingPanel"),summary=$("listingChosen"),coexist=$("listingCoexist");
 let rows=[],page=1,revision=0,controller=null,signature="",last=null,raw=[],hasMore=false,sourceTotal=null,nextStart=null,catalogPage=1,catalogMore=false,nextOffsets=null;
 const selectedState=()=>state.disabled?(region.disabled?"":region.value.trim()):state.value.trim();
 const selectedRow=()=>rows.find(r=>String(r.breed.id)===select.value);
 function renderSummary(){const r=selectedRow();if(!r){summary.replaceChildren();return;}const b=r.breed;summary.innerHTML='<div class="listing-breed-image">'+breedImage(b)+'</div><div><span class="eyebrow">TU RAZA ELEGIDA</span><h3>'+esc(b.name)+'</h3><b>'+esc(r.status)+(r.score===null?"":" · "+esc(r.score)+"% sobre criterios conocidos")+'</b><p class="muted">Cobertura del perfil: '+Math.round(r.coverage*100)+'%. La afinidad no garantiza el comportamiento individual.</p><p>'+esc(breedDescription(b))+'</p></div>';}
 function invalidate(){revision++;controller?.abort();controller=null;submit.disabled=false;next.hidden=true;results.replaceChildren();results.classList.remove("is-empty");$("listingNotice").hidden=true;status.textContent="";last=null;page=1;raw=[];hasMore=false;sourceTotal=null;nextStart=null;catalogPage=1;catalogMore=false;nextOffsets=null;}
 function options(ranked){
  rows=ranked;
  const current=select.value,html='<option value="">Selecciona una raza</option>'+ranked.map(r=>'<option value="'+esc(r.breed.id)+'">'+esc(r.breed.name)+'</option>').join("");
  if(html!==signature){signature=html;select.innerHTML=html;select.value=ranked.some(r=>String(r.breed.id)===current)?current:"";if(!select.value&&!panel.hidden){panel.hidden=true;invalidate();}}
  if(!panel.hidden)renderSummary();
 }
 let previousCountry=null;
 function updateFields(){
  if(country.value!==previousCountry){state.innerHTML='<option value="">Todo el país</option>'+(country.value==="mx"?MX_STATES:country.value==="us"?US_STATES:[]).map(x=>'<option>'+esc(x)+'</option>').join("");state.value="";region.value="";city.value="";previousCountry=country.value;}
  $("listingStateField").hidden=!["mx","us"].includes(country.value);state.disabled=$("listingStateField").hidden;
  $("listingRegionField").hidden=!state.disabled||country.value==="world";region.disabled=$("listingRegionField").hidden;
  for(const option of mode.options)option.disabled=false;
  if(mode.selectedOptions[0]?.disabled)mode.value="adoption";
  const p=getProfile();$("listingCoexistField").hidden=mode.value==="sale"||country.value!=="mx"||!p.kids&&!p.dogs;coexist.disabled=$("listingCoexistField").hidden;
  const cityOptions=country.value==="mx"?MX_CITIES.filter(c=>!state.value||c.state===state.value).map(c=>c.name).sort((a,b)=>a.localeCompare(b,"es")):[];
  const cityList=$("listingCityOptions");if(cityList)cityList.innerHTML=cityOptions.map(name=>'<option value="'+esc(name)+'"></option>').join("");
  city.required=false;submit.textContent=mode.value==="sale"?"Buscar perros en venta":mode.value==="both"?"Buscar venta y adopción":"Buscar adopciones";
 }

 function photo(src,label){const u=safe(src);return u?'<div class="listing-media"><img loading="lazy" referrerpolicy="no-referrer" alt="'+esc(label)+'" src="'+esc(u)+'"><span class="listing-photo-label">'+esc(label)+'</span></div>':"";}
 function card(d,p,breed){
 const u=safe(d.url);if(!u||d.especie!=="perro")return "";
 const loc=[d.refugio?.ciudad,d.refugio?.estado].filter(Boolean).join(", "),facts=[d.raza,d.edad,d.sexo,d.tamano].filter(Boolean).join(" · ");
 const notes=individualNotes(p,d).filter(n=>n.status!=="No informada"&&n.status!=="No informado");
 return '<article class="listing-card">'+photo(d.foto_url,"Foto · Lomitos")+'<div class="listing-content"><span class="listing-source">Adopción · Lomitos</span><h4>'+esc(d.nombre||"Perro en adopción")+'</h4>'+(facts?'<p>'+esc(facts)+'</p>':"")+(loc?'<p>'+esc(loc)+'</p>':"")+(d.refugio?.nombre?'<p class="muted">'+esc(d.refugio.nombre)+'</p>':"")+'<b>Cuota: consultar</b>'+notes.map(n=>'<p class="muted">'+esc(n.label)+': '+esc(n.status)+'</p>').join("")+'<div class="listing-links">'+link(u,"Ver perro")+' '+link(d.solicitud_url,"Solicitar adopción")+'</div></div></article>';
 }
 function lead(d,zone,assessment,kind){
 const u=safe(d.url);if(!u)return "";
 const prices=Array.isArray(d.price_mentions)?d.price_mentions.filter(x=>typeof x==="string").slice(0,3).join(" · "):"";
 return '<article class="listing-card">'+photo(d.thumbnail,"Miniatura · Google")+'<div class="listing-content"><span class="listing-source">'+(kind==="sale"?"Venta":"Adopción")+(d._reference?" · Referencia guardada":"")+' · '+esc(d.source)+(d.date?" · "+esc(d.date):"")+'</span><h4>'+esc(d.title)+'</h4>'+(zone?'<p class="muted">'+esc(assessment.location?.match?(assessment.location.label||zone):"Ubicación por confirmar")+'</p>':"")+(assessment.reasons?.includes("Consultar disponibilidad")?'<p class="muted">Consultar disponibilidad</p>':"")+(prices?'<b>Precio mencionado: '+esc(prices)+'</b>':"")+(d.snippet?'<p class="listing-snippet">'+esc(d.snippet.slice(0,180))+'</p>':"")+'<div class="listing-links">'+link(u,"Ver publicación")+'</div></div></article>';
 }
 function display(){
 if(!last)return;
 const known=[],possible=[];
 const zone=[last.city,last.state,country.selectedOptions[0]?.textContent].filter(Boolean).join(", ");
 for(const d of raw){
 const local=d._catalog===true;
 const kind=local?"adoption":d._mode||last.mode;
 if(!["sale","adoption"].includes(kind))continue;
 const filters={...last,mode:kind};
 const assessment=local?adoptionAssessment(d,filters):assessListing(d,filters);
 if(assessment.level==="exclude"||!assessment.breedMatch)continue;
 if(local&&assessment.level!=="match")continue;
 const body=local?card(d,last.profile,last.breed):lead(d,zone,assessment,kind);
 if(body)(assessment.level==="match"?known:possible).push({body,key:d.url||d.uuid,kind});
 }
 const noun=last.mode==="sale"?"publicaciones de venta":last.mode==="adoption"?"publicaciones de adopción":"publicaciones de venta o adopción";
 const seen=new Set();known.push(...possible);const unique=known.filter(x=>{if(seen.has(x.key))return false;seen.add(x.key);return true;});

 results.classList.toggle("is-empty",!unique.length);
 results.innerHTML=unique.length?unique.map(x=>x.body).join(""):'<div class="listing-empty"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="20" cy="20" r="12"/><path d="m29 29 10 10M16 20h8"/></svg><h3>No se encontraron '+esc(noun)+'</h3><p>'+esc(last.breed)+(zone?" · "+esc(zone):"")+'</p><p class="muted">'+(hasMore?"Puedes consultar más resultados o ampliar la zona.":"Prueba otra ciudad o amplía la zona de búsqueda.")+'</p></div>';
 const sales=unique.filter(x=>x.kind==="sale").length,adoptions=unique.length-sales;
 status.textContent=unique.length?(last.mode==="both"?sales+" de venta · "+adoptions+" de adopción":unique.length+" "+noun)+" · "+zone:"";
 $("listingNotice").hidden=!unique.length;
 $("listingNotice").textContent="Confirma ubicación, fecha, disponibilidad y condiciones de bienestar en la publicación original. Las referencias guardadas no son inventario en tiempo real ni aval del vendedor.";
 next.hidden=!hasMore;next.textContent="Ver más anuncios";
 }
 results.addEventListener("error",e=>{if(e.target.tagName==="IMG")e.target.closest(".listing-media")?.remove();},true);
 async function search(append=false){
  if(!append){invalidate();page=1;}
  if(append&&!last)return;
  const chosen=selectedRow();if(!chosen){status.textContent="Primero selecciona una raza de tus recomendaciones.";return;}
  const ticket=++revision,abort=new AbortController();controller=abort;submit.disabled=true;next.hidden=true;
  const p=getProfile(),breed=chosen.breed.name,aliases=listingAliases(breed,getAliases(chosen.breed));
  const input=append?{...last,page,start:nextStart??0}:{breed,aliases,city:city.value.trim(),state:selectedState(),start:0,country:country.value,mode:mode.value,page,kids:p.kids,dogs:p.dogs,filter:mode.value!=="sale"&&!coexist.disabled&&coexist.checked,profile:p};
  const useCatalog=input.mode!=="sale"&&input.country==="mx";
  const combined=input.mode==="both";
  if(!append&&input.country==="mx"){last=input;raw=listingReferences.filter(d=>(combined||d._mode===input.mode)&&(!input.filter||d._mode!=="adoption")&&assessListing(d,{...input,mode:d._mode}).breedMatch&&assessListing(d,{...input,mode:d._mode}).level!=="exclude");if(raw.length)display();}
  const nationwide=input.country==="mx"&&!input.state&&!input.city;
  const expanded=nationwide&&!append;
  status.textContent=expanded?"Buscando publicaciones en todo México…":"Buscando publicaciones…";
  const timeout=setTimeout(()=>abort.abort(),expanded?75000:combined?55000:35000);
  try{
   const jobs=[];
   if(!append||(combined?!!nextOffsets&&Object.keys(nextOffsets).length>0:nextStart!==null))jobs.push({kind:"web",promise:(async()=>{
    const response=await fetch("/api/listings",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"listings"},body:JSON.stringify({breed:input.breed,aliases:input.aliases,place:[input.city,input.state].filter(Boolean).join(", ").slice(0,100),city:input.city,state:input.state,country:input.country,mode:input.mode,start:input.start,...(combined?{offsets:append?nextOffsets:{sale:0,adoption:0}}:{})}),signal:abort.signal});
    const data=await response.json();if(!response.ok)throw Error(data.error||"Error del proveedor");if(!Array.isArray(data.results))throw Error("Respuesta inesperada");
    return data;
   })()});
   if(useCatalog&&(!append||catalogMore))jobs.push({kind:"catalog",promise:(async()=>{
    const response=await fetch("https://lomitos.mx/api/publica/v1/mascotas?"+adoptionParams({...input,page:catalogPage}),{signal:abort.signal,headers:{Accept:"application/json"}});
    if(!response.ok)throw Error("Lomitos no disponible");const data=await response.json();if(!Array.isArray(data.data))throw Error("Respuesta inesperada de Lomitos");return data;
   })()});
   const settled=await Promise.allSettled(jobs.map(j=>j.promise));
   if(ticket!==revision)return;
   let incoming=[],newStart=null,newOffsets=null,newTotal=sourceTotal,success=0,errors=[];
   for(let k=0;k<jobs.length;k++){
    const item=settled[k],kind=jobs[k].kind;
    if(item.status!=="fulfilled"){errors.push(item.reason?.message||"Fuente no disponible");if(kind==="catalog")catalogMore=false;continue;}
    success++;const data=item.value;
    if(kind==="web"){incoming.push(...data.results.filter(d=>!combined||["sale","adoption"].includes(d?._mode)));if(combined){newOffsets=Object.fromEntries(Object.entries(data.next_offsets||{}).filter(([k,v])=>["sale","adoption"].includes(k)&&Number.isInteger(v)&&v>(append?nextOffsets?.[k]??0:0)&&v<=200));}else newStart=Number.isInteger(data.next_start)&&data.next_start>input.start&&data.next_start<=200?data.next_start:null;if(Array.isArray(data.errors)&&data.errors.length)errors.push("Una búsqueda web no respondió");}
    else{incoming.push(...data.data.map(d=>({...d,_catalog:true})));catalogMore=data.paginacion?.hay_mas===true&&data.data.length>0;catalogPage++;newTotal=data.paginacion?.total??null;}
   }
   if(!success)throw Error(errors[0]||"No se pudieron consultar las fuentes.");
   const more=(combined?!!newOffsets&&Object.keys(newOffsets).length>0:newStart!==null)||catalogMore;
   if(ticket!==revision)return;
   hasMore=more;nextStart=newStart;nextOffsets=newOffsets;sourceTotal=newTotal;
   const key=d=>(d._catalog?"catalog":d._mode||input.mode)+":"+(d.uuid||d.url||"");
   const liveKeys=new Set(incoming.filter(d=>d&&typeof d==="object").map(key));raw=raw.filter(d=>!d._reference||!liveKeys.has(key(d)));const seen=new Set(raw.map(key));for(const d of incoming)if(d&&typeof d==="object"&&(d.uuid||d.url)&&!seen.has(key(d))){seen.add(key(d));raw.push(d);}
   last=input;display();if(errors.length)status.textContent+=(status.textContent?" · ":"")+"Alguna búsqueda no respondió; se muestran los resultados disponibles.";
  }catch(e){if(ticket===revision){status.textContent=e.name==="AbortError"?"La consulta tardó demasiado. Intenta nuevamente.":String(e.message||"No se pudo consultar la fuente.");if(!append){if(raw.length){display();status.textContent+=" · Sin consulta nueva; referencias guardadas, confirma disponibilidad.";}else results.replaceChildren();}else{page=Math.max(1,page-1);next.hidden=!hasMore;}}}
  finally{clearTimeout(timeout);if(ticket===revision){submit.disabled=false;controller=null;}}
 }
 form.addEventListener("submit",e=>{e.preventDefault();search()});
 next.addEventListener("click",()=>{if(last&&!submit.disabled&&hasMore){page++;search(true)}});
 form.addEventListener("input",()=>{updateFields();invalidate()});

 function close(notify=true){panel.hidden=true;invalidate();if(notify)onClose?.();}
 $("listingClose").addEventListener("click",close);updateFields();
 return {options,invalidate,close,choose(id){if(rows.some(r=>String(r.breed.id)===String(id))){select.value=String(id);const p=getProfile();if([...country.options].some(o=>o.value===p.country)){country.value=p.country;updateFields();if(!state.disabled){const target=[...state.options].find(o=>norm(o.value)===norm(p.state));state.value=target?.value||"";}else if(!region.disabled)region.value=p.state||"";city.value=p.city||"";}updateFields();invalidate();panel.hidden=false;renderSummary();panel.scrollIntoView({block:"start",behavior:"instant"});$("listingMode").focus({preventScroll:true});}}};

}
