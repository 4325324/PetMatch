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
export function mountListings({getProfile}){
 const form=$("listingForm"),select=$("listingBreed"),country=$("listingCountry"),mode=$("listingMode"),state=$("listingState"),city=$("listingCity"),status=$("listingStatus"),results=$("listingResults"),next=$("listingNext"),submit=$("listingSearch");
 let rows=[],page=1,revision=0,controller=null,signature="",last=null;
 function invalidate(){revision++;controller?.abort();controller=null;submit.disabled=false;next.hidden=true;results.replaceChildren();status.textContent="Ajusta los filtros y consulta las fuentes.";last=null;page=1;}
 function options(ranked){
  rows=ranked;
  const current=select.value, html='<option value="">Cualquier raza (incluye mestizos)</option>'+ranked.map(r=>'<option value="'+esc(r.breed.id)+'">'+esc(r.breed.name+' · '+r.status)+'</option>').join("");
  if(html===signature)return;signature=html;select.innerHTML=html;
  if(ranked.some(r=>String(r.breed.id)===current))select.value=current;
  else {const best=ranked.find(r=>r.status==="Compatible");select.value=best?String(best.breed.id):"";}
  invalidate();
 }
 function updateFields(){
 state.disabled=country.value!=="mx";for(const option of mode.options)option.disabled=(["catalog","fcm"].includes(option.value)&&country.value!=="mx")||(["breeders","shelters"].includes(option.value)&&country.value==="world");
 if(mode.selectedOptions[0]?.disabled)mode.value="adoption";
 $("listingCoexist").disabled=mode.value!=="catalog";
 }
 function placeCard(d){
 const u=safe(d.url);if(!u||!d.address)return "";
 const phone=typeof d.phone==="string"?d.phone:"",tel=phone.replace(/[^+0-9]/g,"");
 const rating=typeof d.rating==="number"?d.rating.toFixed(1)+"/5"+(Number.isInteger(d.reviews)?" · "+d.reviews+" reseñas":""):"Sin valoración informada";
 return '<article class="listing-card listing-lead"><div><span class="eyebrow">Lugar de contacto · Google Maps</span><h4>'+esc(d.title)+'</h4><p>'+esc(d.category||"Categoría no informada")+' · '+esc(rating)+'</p><p><b>Dirección:</b> '+esc(d.address)+'</p><p><b>Teléfono:</b> '+esc(phone||"No publicado")+'</p><p>'+esc(d.description)+'</p><b>Precio y disponibilidad: consultar</b><p class="muted">La raza buscada no implica que el lugar tenga ejemplares disponibles.</p><div class="listing-links">'+link(u,"Ver ubicación en mapa")+' '+link(d.website,"Sitio del lugar")+(tel.length>=7? ' <a href="tel:'+esc(tel)+'">Llamar</a>':"")+'</div></div></article>';
 }
 function card(d,p,breed){
  const u=safe(d.url);if(!u||d.especie!=="perro")return "";
  const photo=safe(d.foto_url),loc=[d.refugio?.ciudad,d.refugio?.estado].filter(Boolean).join(", ");
  const facts=[d.edad,d.sexo,d.tamano,d.energia?"Energía "+d.energia:null].filter(Boolean).join(" · ");
  const notes=individualNotes(p,d);
  return '<article class="listing-card">'+(photo?'<img loading="lazy" referrerpolicy="no-referrer" alt="Fotografía de '+esc(d.nombre)+' publicada en Lomitos" src="'+esc(photo)+'">':'')+'<div><span class="eyebrow">Adopción · Lomitos</span><h4>'+esc(d.nombre||"Perro en adopción")+'</h4><p>'+esc(breedEvidence(breed,d.raza))+'</p><p>'+esc(facts||"Características no informadas")+'</p><p>'+esc(loc||"Ubicación no informada")+' · '+esc(d.refugio?.nombre||"Refugio no informado")+'</p><b>Cuota: consultar con el refugio</b><p>'+esc((d.descripcion||"").slice(0,220))+'</p>'+notes.map(n=>'<p class="muted">'+esc(n.label)+': '+esc(n.status)+'</p>').join("")+'<div class="listing-links">'+link(u,"Ver ficha original")+' '+link(d.solicitud_url,"Solicitar adopción")+'</div></div></article>';
 }
 function lead(d){
  const u=safe(d.url);if(!u)return "";
  const prices=Array.isArray(d.price_mentions)?d.price_mentions.filter(x=>typeof x==="string").join(" · "):"";
  return '<article class="listing-card listing-lead"><div><span class="eyebrow">Resultado web · Sin verificar</span><h4>'+esc(d.title)+'</h4><p>'+esc(d.source)+'</p><p>'+esc(d.snippet)+'</p><b>'+esc(prices?"Menciones de precio: "+prices:"Precio no publicado en el resultado")+'</b><p class="muted">Verifica que sea el precio del animal, moneda, ubicación, condiciones y disponibilidad.</p>'+link(u,"Abrir publicación original")+'</div></article>';
 }
 async function search(append=false){
  if(!append){invalidate();page=1;}
  if(append&&!last)return;
  const ticket=++revision,abort=new AbortController();controller=abort;submit.disabled=true;next.hidden=true;
  const selected=rows.find(r=>String(r.breed.id)===select.value),breed=selected?.breed.name||"",p=getProfile();
  const input={breed,city:city.value.trim(),state:state.value.trim(),page,kids:p.kids,dogs:p.dogs,filter:$("listingCoexist").checked};
  const local=mode.value==="catalog"&&country.value==="mx",places=["breeders","shelters"].includes(mode.value);if(places&&!input.city&&!input.state){status.textContent="Indica una ciudad o estado para localizar lugares.";submit.disabled=false;controller=null;return;}
  status.textContent=local?"Consultando perros disponibles en Lomitos…":places?"Localizando lugares en Google Maps (1 consulta de SerpApi)…":"Buscando publicaciones en la web (1 consulta de SerpApi)…";
  const timeout=setTimeout(()=>abort.abort(),28000);
  try{
   let response,data,markup,more=false;
   if(local){
    response=await fetch("https://lomitos.mx/api/publica/v1/mascotas?"+adoptionParams(input),{signal:abort.signal,headers:{Accept:"application/json"}});
    if(!response.ok)throw Error("Lomitos respondió "+response.status);
    data=await response.json();if(!Array.isArray(data.data))throw Error("Respuesta inesperada de Lomitos");
    markup=data.data.map(d=>card(d,p,breed)).join("");more=data.paginacion?.hay_mas===true&&data.data.length>0;
    if(ticket!==revision)return;
    status.textContent="Lomitos · "+(Number.isInteger(data.paginacion?.total)?data.paginacion.total+" resultados de búsqueda":"Página "+page)+". Datos declarados por refugios; no garantizan compatibilidad. "+(selected?"Afinidad de la raza: "+selected.status+".":"");
   }else{
    response=await fetch("/api/listings",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"listings"},body:JSON.stringify({breed,place:[input.city,input.state].filter(Boolean).join(", ").slice(0,100),country:country.value,mode:mode.value}),signal:abort.signal});
    data=await response.json();if(!response.ok)throw Error(data.error||"Error del proveedor");if(!Array.isArray(data.results))throw Error("Respuesta inesperada");
    markup=data.results.map(places?placeCard:lead).join("");
    if(ticket!==revision)return;
    status.textContent="SerpApi · "+data.results.length+(places?" lugares de contacto; confirma raza y disponibilidad. ":" resultados web, no anuncios verificados. ")+(selected?"Afinidad de la raza: "+selected.status+".":"");
   }
   if(!markup&&!append)results.innerHTML='<p class="muted">No hay resultados para estos filtros. Prueba otra raza, una ciudad diferente o cualquier raza.</p>';
   else if(append)results.insertAdjacentHTML("beforeend",markup);else results.innerHTML=markup;
   last=input;next.hidden=!more;
  }catch(e){if(ticket===revision){status.textContent=e.name==="AbortError"?"La consulta tardó demasiado. Intenta nuevamente.":String(e.message||"No se pudo consultar la fuente.");if(!append)results.replaceChildren();}}
  finally{clearTimeout(timeout);if(ticket===revision){submit.disabled=false;controller=null;}}
 }
 form.addEventListener("submit",e=>{e.preventDefault();search()});
 next.addEventListener("click",()=>{if(last){page++;search(true)}});
 form.addEventListener("input",()=>{updateFields();invalidate()});updateFields();
 return {options,invalidate,choose(id){if(rows.some(r=>String(r.breed.id)===String(id))){select.value=String(id);invalidate();$("listingPanel").scrollIntoView({block:"start",behavior:"instant"});select.focus({preventScroll:true});}}};
}
