import {MX_STATES,US_STATES,assessListing,adoptionAssessment} from "./listing-filters.mjs?v=3";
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
 const sizes={small:"chico",medium:"mediano",large:"grande"};
 if(sizes[p.size])notes.push({label:"Tamaño",status:!d.tamano?"No informado":d.tamano===sizes[p.size]||p.size==="large"&&d.tamano==="gigante"?"Coincide":"Diferente"});
 return notes;
}
export function adoptionParams({breed,city,state,page,kids,dogs,filter}){
 const p=new URLSearchParams({especie:"perro",por_pagina:"12",pagina:String(page)});
 if(breed)p.set("q",breed.slice(0,80));if(city)p.set("ciudad",city);if(state)p.set("estado",state);
 if(filter&&kids)p.set("apto_ninos","true");if(filter&&dogs)p.set("apto_perros","true");return p;
}
export function breedEvidence(breed,reported){
 if(!breed)return "Raza declarada: "+(reported||"no informada");
 return norm(breed)===norm(reported)?"Coincidencia del nombre de raza declarado":"Coincidencia textual de búsqueda; raza declarada: "+(reported||"no informada");
}
export function mountListings({getProfile,breedImage,breedDescription,getAliases,onClose}){
 const form=$("listingForm"),select=$("listingBreed"),country=$("listingCountry"),mode=$("listingMode"),state=$("listingState"),region=$("listingRegion"),city=$("listingCity"),status=$("listingStatus"),results=$("listingResults"),next=$("listingNext"),submit=$("listingSearch");
 const panel=$("listingPanel"),summary=$("listingChosen"),coexist=$("listingCoexist");
 let rows=[],page=1,revision=0,controller=null,signature="",last=null,raw=[],hasMore=false,sourceTotal=null,nextStart=null;
 const selectedState=()=>state.disabled?(region.disabled?"":region.value.trim()):state.value.trim();
 const selectedRow=()=>rows.find(r=>String(r.breed.id)===select.value);
 function renderSummary(){const r=selectedRow();if(!r){summary.replaceChildren();return;}const b=r.breed;summary.innerHTML='<div class="listing-breed-image">'+breedImage(b)+'</div><div><span class="eyebrow">TU RAZA ELEGIDA</span><h3>'+esc(b.name)+'</h3><b>'+esc(r.status)+(r.score===null?"":" · "+esc(r.score)+"% sobre criterios conocidos")+'</b><p class="muted">Cobertura del perfil: '+Math.round(r.coverage*100)+'%. La afinidad no garantiza el comportamiento individual.</p><p>'+esc(breedDescription(b))+'</p></div>';}
 function invalidate(){revision++;controller?.abort();controller=null;submit.disabled=false;next.hidden=true;results.replaceChildren();results.classList.remove("is-empty");$("listingNotice").hidden=true;status.textContent="";last=null;page=1;raw=[];hasMore=false;sourceTotal=null;nextStart=null;}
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
  for(const option of mode.options)option.disabled=option.value==="catalog"&&country.value!=="mx";
  if(mode.selectedOptions[0]?.disabled)mode.value="adoption";
  const p=getProfile();$("listingCoexistField").hidden=mode.value!=="catalog"||!p.kids&&!p.dogs;coexist.disabled=$("listingCoexistField").hidden;
  city.required=false;submit.textContent=mode.value==="sale"?"Buscar perros en venta":"Buscar adopciones";
 }

 function photo(src,label){const u=safe(src);return u?'<div class="listing-media"><img loading="lazy" referrerpolicy="no-referrer" alt="'+esc(label)+'" src="'+esc(u)+'"><span class="listing-photo-label">'+esc(label)+'</span></div>':"";}
 function card(d,p,breed){
 const u=safe(d.url);if(!u||d.especie!=="perro")return "";
 const loc=[d.refugio?.ciudad,d.refugio?.estado].filter(Boolean).join(", "),facts=[d.raza,d.edad,d.sexo,d.tamano].filter(Boolean).join(" · ");
 const notes=individualNotes(p,d).filter(n=>n.status!=="No informada"&&n.status!=="No informado");
 return '<article class="listing-card">'+photo(d.foto_url,"Foto · Lomitos")+'<div class="listing-content"><span class="listing-source">Adopción · Lomitos</span><h4>'+esc(d.nombre||"Perro en adopción")+'</h4>'+(facts?'<p>'+esc(facts)+'</p>':"")+(loc?'<p>'+esc(loc)+'</p>':"")+(d.refugio?.nombre?'<p class="muted">'+esc(d.refugio.nombre)+'</p>':"")+'<b>Cuota: consultar</b>'+notes.map(n=>'<p class="muted">'+esc(n.label)+': '+esc(n.status)+'</p>').join("")+'<div class="listing-links">'+link(u,"Ver perro")+' '+link(d.solicitud_url,"Solicitar adopción")+'</div></div></article>';
 }
 function lead(d,zone){
 const u=safe(d.url);if(!u)return "";
 const prices=Array.isArray(d.price_mentions)?d.price_mentions.filter(x=>typeof x==="string").slice(0,3).join(" · "):"";
 return '<article class="listing-card">'+photo(d.thumbnail,"Miniatura · Google")+'<div class="listing-content"><span class="listing-source">'+esc(d.source)+(d.date?" · "+esc(d.date):"")+'</span><h4>'+esc(d.title)+'</h4>'+(zone?'<p class="muted">Zona de búsqueda: '+esc(zone)+'</p>':"")+(prices?'<b>Precio mencionado: '+esc(prices)+'</b>':"")+(d.snippet?'<p class="listing-snippet">'+esc(d.snippet.slice(0,180))+'</p>':"")+'<div class="listing-links">'+link(u,"Ver publicación")+'</div></div></article>';
 }
 function display(){
 if(!last)return;
 const local=last.mode==="catalog",known=[];
 const zone=[last.city,last.state,country.selectedOptions[0]?.textContent].filter(Boolean).join(", ");
 for(const d of raw){const assessment=local?adoptionAssessment(d,last):assessListing(d,last);
 if(assessment.level!=="match")continue;
 const body=local?card(d,last.profile,last.breed):lead(d,zone);
 if(body)known.push(body);
 }
 const noun={sale:"publicaciones de venta",adoption:"publicaciones de adopción",catalog:"perros en adopción",breeders:"criaderos",shelters:"refugios",fcm:"criadores"}[last.mode]||"resultados";
 results.classList.toggle("is-empty",!known.length);
 results.innerHTML=known.length?known.join(""):'<div class="listing-empty"><svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="20" cy="20" r="12"/><path d="m29 29 10 10M16 20h8"/></svg><h3>No se encontraron '+esc(noun)+'</h3><p>'+esc(last.breed)+(zone?" · "+esc(zone):"")+'</p><p class="muted">'+(hasMore?"Puedes consultar más resultados o ampliar la zona.":"Prueba otra ciudad o amplía la zona de búsqueda.")+'</p></div>';
 status.textContent=known.length?known.length+" "+noun+" · "+zone:"";
 $("listingNotice").hidden=!known.length;
 $("listingNotice").textContent=local?"Confirma las condiciones de adopción con el refugio.":"Confirma ubicación exacta, disponibilidad y precio en el anuncio original.";
 next.hidden=!hasMore;next.textContent=last.mode==="catalog"?"Ver más perros":"Ver más anuncios";
 }
 results.addEventListener("error",e=>{if(e.target.tagName==="IMG")e.target.closest(".listing-media")?.remove();},true);
 async function search(append=false){
  if(!append){invalidate();page=1;}
  if(append&&!last)return;
  const chosen=selectedRow();if(!chosen){status.textContent="Primero selecciona una raza de tus recomendaciones.";return;}
  const ticket=++revision,abort=new AbortController();controller=abort;submit.disabled=true;next.hidden=true;
  const p=getProfile(),breed=chosen.breed.name,aliases=getAliases(chosen.breed);
  const input=append?{...last,page,start:nextStart??0}:{breed,aliases,city:city.value.trim(),state:selectedState(),start:0,country:country.value,mode:mode.value,page,kids:p.kids,dogs:p.dogs,filter:mode.value==="catalog"&&!coexist.disabled&&coexist.checked,profile:p};
  const local=input.mode==="catalog";
  status.textContent="Buscando "+(local?"perros en adopción":"publicaciones")+"…";
  const timeout=setTimeout(()=>abort.abort(),28000);
  try{
   let response,data,incoming,more=false,newStart=null,newTotal=null;
   if(local){
    response=await fetch("https://lomitos.mx/api/publica/v1/mascotas?"+adoptionParams(input),{signal:abort.signal,headers:{Accept:"application/json"}});
    if(!response.ok)throw Error("Lomitos respondió "+response.status);
    data=await response.json();if(!Array.isArray(data.data))throw Error("Respuesta inesperada de Lomitos");
    incoming=data.data;more=data.paginacion?.hay_mas===true&&incoming.length>0;newTotal=Number.isInteger(data.paginacion?.total)?data.paginacion.total:null;
   }else{
    response=await fetch("/api/listings",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"listings"},body:JSON.stringify({breed,aliases:input.aliases,place:[input.city,input.state].filter(Boolean).join(", ").slice(0,100),city:input.city,state:input.state,country:input.country,mode:input.mode,start:input.start}),signal:abort.signal});
    data=await response.json();if(!response.ok)throw Error(data.error||"Error del proveedor");if(!Array.isArray(data.results))throw Error("Respuesta inesperada");
    incoming=data.results;newStart=Number.isInteger(data.next_start)&&data.next_start>input.start&&data.next_start<=200?data.next_start:null;more=newStart!==null;
   }
   if(ticket!==revision)return;
   hasMore=more;nextStart=newStart;sourceTotal=newTotal;
   const seen=new Set(raw.map(d=>d.uuid||d.url));for(const d of incoming)if(d&&typeof d==="object"&&!seen.has(d.uuid||d.url)){seen.add(d.uuid||d.url);raw.push(d);}
   last=input;display();
  }catch(e){if(ticket===revision){status.textContent=e.name==="AbortError"?"La consulta tardó demasiado. Intenta nuevamente.":String(e.message||"No se pudo consultar la fuente.");if(!append)results.replaceChildren();else{page=Math.max(1,page-1);next.hidden=!hasMore;}}}
  finally{clearTimeout(timeout);if(ticket===revision){submit.disabled=false;controller=null;}}
 }
 form.addEventListener("submit",e=>{e.preventDefault();search()});
 next.addEventListener("click",()=>{if(last&&!submit.disabled&&hasMore){page++;search(true)}});
 form.addEventListener("input",()=>{updateFields();invalidate()});

 function close(notify=true){panel.hidden=true;invalidate();if(notify)onClose?.();}
 $("listingClose").addEventListener("click",close);updateFields();
 return {options,invalidate,close,choose(id){if(rows.some(r=>String(r.breed.id)===String(id))){select.value=String(id);updateFields();invalidate();panel.hidden=false;renderSummary();panel.scrollIntoView({block:"start",behavior:"instant"});$("listingMode").focus({preventScroll:true});}}};

}
