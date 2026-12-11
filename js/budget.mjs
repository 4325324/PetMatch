import {classifyOffer,carePlan,careSources} from "./care.mjs?v=6";
import {mountStores} from "./stores.mjs?v=7";
const MARKETS={"mx":"MXN","ar":"ARS","br":"BRL","cl":"CLP","co":"COP","us":"USD","ca":"CAD"};
let catalog=[],refreshContext=()=>{},chooseBreed=()=>{};
export function setBudgetBreeds(breeds){catalog=breeds.slice();refreshContext()}
export function openBudgetFor(id,search=false){chooseBreed(id,search)}
// Presupuesto separado del dictamen de afinidad: no estima raciones veterinarias.
export function budget({limit,grams,kg,price,vet,groom,other}){
 const values=[limit,grams,kg,price,vet,groom,other];
 if(values.some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0)||kg<=0||grams<=0||price<=0)throw Error("Completa los importes y la ración indicada; peso, ración y precio deben ser mayores a cero.");
 const monthlyKg=grams*30/1000,food=monthlyKg*price/kg,total=food+vet+groom+other;
 return {monthlyKg,food,total,year:total*12,daily:total/30,unitPrice:price/kg,daysPerPack:kg*1000/grams,balance:limit-total,status:limit>=total?"Dentro del presupuesto indicado":"Supera el presupuesto indicado"};
}
export function validOffers(x){
 if(!x||!Array.isArray(x.offers))return [];
 return x.offers.filter(o=>o&&typeof o.title==="string"&&typeof o.store==="string"&&Object.values(MARKETS).includes(o.currency)&&Number.isFinite(o.price)&&o.price>0&&Number.isFinite(Date.parse(o.checked_at))&&typeof o.source==="string");
}
export function compareOffers(offers,now=Date.now()){
 return validOffers({offers}).filter(o=>Number.isFinite(o.kg)&&o.kg>0).map(o=>({...o,unitPrice:o.price/o.kg,ageDays:Math.max(0,Math.floor((now-Date.parse(o.checked_at))/86400000)),stale:now-Date.parse(o.checked_at)>7*86400000})).sort((a,b)=>a.unitPrice-b.unitPrice);
}
const chainKey=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
export function chainMatch(o,c){
 const key=chainKey(c),seller=chainKey(o?.store);
 if(!key)return true;
 // Match known retailer labels; do not confuse Walmart US with Walmart México by claiming local stock.
 return seller===key||["mexico","mx","commx","com","online","tiendaenlinea"].some(s=>seller===key+s);
}
export function buildFoodQuery(b,stage,brand="",chain=""){
 if(!b?.id||!["puppy","adult","senior"].includes(stage))throw Error("Selecciona raza y etapa de vida.");
 const max=Math.max(0,...[b.weight?.max,b.weightFemale?.max].filter(Number.isFinite));
 return ["croquetas alimento para perros",({puppy:"cachorros",adult:"adultos",senior:"senior"})[stage],max>45?"razas gigantes":({small:"razas pequeñas",medium:"razas medianas",large:"razas grandes"})[b.size],String(b.name).toLowerCase()==="pug"?"Pug":"",String(brand).trim(),String(chain).trim()].filter(Boolean).join(" ").slice(0,180);
}
export function matchingOffers(data,b,stage,chain=""){
 return validOffers(data).filter(o=>chainMatch(o,chain)&&["candidate","unknown"].includes(classifyOffer(o,b,stage).status));
}
function mount(){
 const $=id=>document.getElementById(id);
 if(!$("offerCompare"))return;
 const market=$("foodCountry");const mxn={format(v){return new Intl.NumberFormat("es",{style:"currency",currency:MARKETS[market.value],currencyDisplay:"code"}).format(v)}};
 let offers=[],referenceOffers=[],loaded=false,contextId="",contextStage="",liveOfferContext=null,requestVersion=0;
 const stores=mountStores({onLocationChange:locationChanged});

 const breedSelect=$("budgetBreed"),stageSelect=$("budgetStage");const currentBreed=()=>catalog.find(b=>b.id===breedSelect.value);
 const cacheKey="petmatch-food-selection-v1";
 try{localStorage.removeItem("petmatch-budget-mx-v3");const stored=JSON.parse(localStorage.getItem(cacheKey));if(stored){contextId=typeof stored.breed==="string"?stored.breed:"";contextStage=["puppy","adult","senior"].includes(stored.stage)?stored.stage:"";stageSelect.value=contextStage;}}catch{}
 function save(){try{localStorage.setItem(cacheKey,JSON.stringify({breed:contextId,stage:contextStage}))}catch{}}
 const text=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
 function drawOffers(){
  const table=$("offerCompare");table.replaceChildren();
  const q=$("offerQuery").value.trim().toLowerCase();
  const filtered=currentBreed()&&stageSelect.value?offers.filter(o=>o.currency===MARKETS[market.value]&&(o.title+" "+o.store).toLowerCase().includes(q)):[];
  const sorted=matchingOffers({offers:filtered},currentBreed(),stageSelect.value).map(o=>({...o,unitPrice:Number.isFinite(o.kg)&&o.kg>0?o.price/o.kg:null,stale:Date.now()-Date.parse(o.checked_at)>7*86400000})).sort((a,b)=>Number(classifyOffer(b,currentBreed(),stageSelect.value).status==="candidate")-Number(classifyOffer(a,currentBreed(),stageSelect.value).status==="candidate")||(a.unitPrice??Infinity)-(b.unitPrice??Infinity)||a.price-b.price);
  if(!sorted.length){text(table,"p","No hay alimentos publicados para esta selección. Consulta ofertas de otras marcas o comercios; no se muestran productos inventados.");return}
  text(table,"p","Verde: coincide con tamaño y etapa anunciados. Amarillo: faltan datos. Verifica la etiqueta; no es una evaluación nutricional. Precios sin envío.");
  for(const o of sorted.slice(0,30)){
   const card=document.createElement("div");card.className="food-card";table.append(card);
   function picture(parent,url,cls,alt){
    try{const u=new URL(url);if(u.protocol!=="https:")return false;const img=document.createElement("img");img.src=u.href;img.alt=alt;img.loading="lazy";img.className=cls;img.referrerPolicy="no-referrer";img.addEventListener("error",()=>{img.remove()});parent.append(img);return true}catch{return false}
   }
   const photo=document.createElement("div");photo.className="food-photo";card.append(photo);if(!picture(photo,o.thumbnail,"food-product-img","Imagen de "+o.title))text(photo,"span","Imagen no disponible");
   const seller=document.createElement("div");seller.className="food-seller";card.append(seller);picture(seller,o.source_icon,"seller-icon","");text(seller,"strong",o.store);
   const verdict=classifyOffer(o,currentBreed(),stageSelect.value);const badge=text(card,"span",verdict.status==="candidate"?"Coincide con tamaño y etapa":"Por verificar");badge.className="food-fit "+(verdict.status==="candidate"?"food-fit-match":"food-fit-review");text(card,"h4",o.title);text(card,"p",typeof o.description==="string"&&o.description.trim()?o.description.slice(0,650):"Descripción del vendedor no disponible. Consulta la ficha original.");
   text(card,"small",verdict.reason);
   const price=text(card,"strong",mxn.format(o.price));price.className="food-price";
   const pack=text(card,"p",o.unitPrice===null?"Peso: no disponible":"Bolsa: "+o.kg+" kg · "+mxn.format(o.unitPrice)+"/kg");pack.className="food-pack";
   try{const u=new URL(o.url);if(u.protocol==="https:"){const a=text(card,"a","Ver producto en tienda");a.href=u.href;a.target="_blank";a.rel="noopener noreferrer"}}catch{}
   text(card,"small",o.source+(o.search_location?" · Búsqueda: "+o.search_location:" · Referencia nacional") +" · "+new Date(o.checked_at).toLocaleDateString("es-MX")+" · Verifica precio y existencias.");const mapButton=text(card,"button","Ver tiendas y ubicación");mapButton.type="button";mapButton.className="secondary";mapButton.addEventListener("click",()=>stores.openSeller(o.store));
  }
 }
 function apply(data){
  offers=validOffers(data);loaded=true;drawOffers();
 }
 function locationChanged(){
  requestVersion++;liveOfferContext=null;offers=referenceOffers.filter(o=>o.currency===MARKETS[market.value]);$("liveSearch").disabled=false;drawOffers();
  $("liveStatus").textContent="Ubicación modificada. Consulta ofertas para esta ciudad; los precios guardados son referencias nacionales.";
 }
 function contextChanged(){
  $("liveStatus").textContent="Consulta ofertas según raza, etapa y ubicación; las referencias guardadas no confirman stock local."
  const id=breedSelect.value,stage=stageSelect.value;
  if(liveOfferContext&&(liveOfferContext.id!==id||liveOfferContext.stage!==stage)){requestVersion++;offers=referenceOffers.filter(o=>o.currency===MARKETS[market.value]);liveOfferContext=null;$("liveSearch").disabled=false;}
  if(id!==contextId||stage!==contextStage){contextId=id;contextStage=stage;save()}
  if(currentBreed())document.dispatchEvent(new Event("petmatch:breed-selected"));else $("chosenBreedSummary").replaceChildren();const box=$("breedCare");box.replaceChildren();if(currentBreed()){
   const plan=carePlan(currentBreed(),stage);const intro=text(box,"p","Consejos para "+currentBreed().name+" según su etapa de vida y los datos disponibles de la raza. Ajusta los cuidados al perro individual.");intro.className="care-intro";
   const grid=document.createElement("div");grid.className="care-grid";box.append(grid);
   for(const note of plan){const item=document.createElement("article");item.className="care-tip";grid.append(item);text(item,"h4",note.title);text(item,"p",note.advice);const basis=text(item,"small",note.basis);basis.className="muted";for(const key of note.refs){const src=careSources[key];if(src){const link=text(item,"a",src.label);link.href=src.url;link.target="_blank";link.rel="noopener noreferrer";}}}
   text(box,"small","Orientación educativa, no diagnóstico ni sustituto de la consulta veterinaria. Las recomendaciones se adaptan a rasgos conocidos; los datos ausentes no se inventan.");
  }
  const wasLoaded=loaded;apply({offers});loaded=wasLoaded;
 }
 refreshContext=()=>{breedSelect.replaceChildren(new Option("Seleccionar raza",""));for(const b of catalog)breedSelect.add(new Option(b.name,b.id));breedSelect.value=contextId;if(catalog.length)contextChanged()};
 chooseBreed=(id,search=false)=>{if(!catalog.some(b=>b.id===id))return;breedSelect.value=id;stageSelect.value="adult";stores.fromProfile();contextChanged();$("budgetPanel").hidden=false;$("budgetPanel").scrollIntoView({block:"start"});if(search&&!$("liveSearch").disabled){$("liveChain").value="";$("liveQuery").value="";$("offerQuery").value="";drawOffers();$("liveSearch").click()}};
 breedSelect.addEventListener("change",contextChanged);stageSelect.addEventListener("change",()=>{contextChanged();if(currentBreed()&&stageSelect.value&&!$("liveSearch").disabled)$("liveSearch").click()});
 $("offerQuery").addEventListener("input",drawOffers);
 const originalChains=$("liveChain").innerHTML;market.addEventListener("change",()=>{requestVersion++;liveOfferContext=null;$("liveSearch").disabled=false;$("liveChain").innerHTML=market.value==="mx"?originalChains:["us","ca"].includes(market.value)?'<option value="">Todas las tiendas</option><option>Walmart</option><option>Costco</option><option>PetSmart</option>':'<option value="">Todas las tiendas</option>';offers=referenceOffers.filter(o=>o.currency===MARKETS[market.value]);stores.refreshCountry();contextChanged();});
 $("liveSearch").addEventListener("click",async()=>{
  const btn=$("liveSearch"),msg=$("liveStatus"),b=currentBreed(),stage=stageSelect.value;
  if(!b||!stage){msg.textContent="Primero selecciona raza y etapa de vida.";return}
  let loc;try{loc=stores.location()}catch(e){msg.textContent=e.message;return}
  const country=market.value,startId=b.id,startStage=stage,chain=$("liveChain").value,brand=$("liveQuery").value.trim();
  const query=country==="br"?["ração para cães",({puppy:"filhotes",adult:"adultos",senior:"idosos"})[stage],({small:"porte pequeno",medium:"porte médio",large:"porte grande"})[b.size],brand,chain].filter(Boolean).join(" "):["us","ca"].includes(country)?["dog food",({puppy:"puppy",adult:"adult",senior:"senior"})[stage],Math.max(0,...[b.weight?.max,b.weightFemale?.max].filter(Number.isFinite))>45?"giant breed":({small:"small breed",medium:"medium breed",large:"large breed"})[b.size],brand,chain].filter(Boolean).join(" "):buildFoodQuery(b,stage,brand,chain);
  const ticket=++requestVersion;btn.disabled=true;liveOfferContext={id:startId,stage:startStage};const fallback=()=>matchingOffers({offers:referenceOffers},b,stage,chain).filter(o=>o.currency===MARKETS[country]).filter(o=>!brand||(o.title+" "+o.store).toLowerCase().includes(brand.toLowerCase()));apply({offers:fallback()});const details=$("offerCompare").closest("details");if(details)details.open=true;msg.textContent="Consultando ofertas para "+loc.city+", "+loc.state+"; las referencias nacionales se muestran mientras tanto…";
  try{
   const r=await fetch("./api/prices",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"prices"},body:JSON.stringify({query,country,city:loc.city,state:loc.state}),signal:AbortSignal.timeout(35000)});
   let result;try{result=await r.json()}catch{throw Error("Para consultar precios, inicia PetMatch con python tools/serve.py y configura la clave SerpApi.") }
   if(!r.ok)throw Error(result.error||"Consulta no disponible.");
   if(ticket!==requestVersion)return;
   if(currentBreed()?.id!==startId||stageSelect.value!==startStage||$("liveChain").value!==chain||$("liveQuery").value.trim()!==brand){msg.textContent="Cambió la raza o etapa durante la consulta. Vuelve a buscar.";return}
   const rows=matchingOffers(result,b,stage,chain).filter(o=>o.currency===MARKETS[country]);
   if(!rows.length){const saved=fallback();apply({offers:saved});msg.textContent=saved.length?"Sin resultados nuevos para esta ubicación; se muestran precios de referencia nacionales.":"No se encontraron alimentos para esta ubicación. Prueba otra tienda o marca.";return}
   const merged=[...rows,...fallback().filter(o=>!rows.some(v=>v.title===o.title&&v.store===o.store))];apply({offers:merged});const compare=$("offerCompare").closest("details");if(compare)compare.open=true;msg.textContent=rows.length+" ofertas recibidas para "+loc.city+", "+loc.state+". No garantizan inventario local; verifica etiquetas y existencias.";
  }catch(e){if(ticket===requestVersion){const saved=fallback();apply({offers:saved});msg.textContent=(e.name==="TimeoutError"?"La consulta tardó demasiado.":e.message)+(saved.length?" Se conservan referencias nacionales guardadas; confirma precios.":"");}}
  finally{if(ticket===requestVersion)btn.disabled=false}
 });
 fetch("./data/prices.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{referenceOffers=validOffers(data);if(!liveOfferContext||!offers.length)apply({offers:referenceOffers})}).catch(()=>{if(!loaded)apply(null)});refreshContext();
}
if(typeof document!=="undefined")mount();
