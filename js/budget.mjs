import {classifyOffer,careNotes} from "./care.mjs?v=4";
import {mountStores} from "./stores.mjs?v=2";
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
 return x.offers.filter(o=>o&&typeof o.title==="string"&&typeof o.store==="string"&&o.currency==="MXN"&&Number.isFinite(o.price)&&o.price>0&&Number.isFinite(Date.parse(o.checked_at))&&typeof o.source==="string");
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
 const $=id=>document.getElementById(id),form=$("budgetForm"),select=$("foodOffer"),status=$("priceStatus"),out=$("budgetResult");
 if(!form)return;
 const mxn=new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"});
 let offers=[],referenceOffers=[],loaded=false,contextId="",contextStage="",liveOfferContext=null,requestVersion=0;
 const updateStore=mountStores();

 const breedSelect=$("budgetBreed"),stageSelect=$("budgetStage");const currentBreed=()=>catalog.find(b=>b.id===breedSelect.value);
 const keys=["limit","grams","kg","price","vet","groom","other"],cacheKey="petmatch-budget-mx-v3";
 try{const stored=JSON.parse(localStorage.getItem(cacheKey));if(stored){contextId=typeof stored.breed==="string"?stored.breed:"";contextStage=["puppy","adult","senior"].includes(stored.stage)?stored.stage:"";stageSelect.value=contextStage;}if(stored)for(const k of keys){if(typeof stored[k]==="string"&&stored[k].length<32&&Number.isFinite(Number(stored[k]))&&Number(stored[k])>=0)form.elements[k].value=stored[k]}}catch{}
 function save(){try{localStorage.setItem(cacheKey,JSON.stringify({...Object.fromEntries(keys.map(k=>[k,form.elements[k].value])),breed:contextId,stage:contextStage}))}catch{}}
 const text=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
 function recalc(){
  out.replaceChildren();
  const data=new FormData(form);
  if(!currentBreed()||!stageSelect.value){text(out,"p","Selecciona una raza y su etapa de vida para calcular su presupuesto.");return}
  if(keys.some(k=>String(data.get(k)??"").trim()==="")){text(out,"p","Completa todos los campos; escribe 0 si no contemplas un gasto.");return}
  try{
   const r=budget(Object.fromEntries(keys.map(k=>[k,Number(data.get(k))])));
   text(out,"h3",currentBreed().name+" · "+r.status);
   for(const [label,v] of [["Precio por kg",r.unitPrice],["Alimento mensual",r.food],["Gasto diario promedio",r.daily],["Gasto mensual",r.total],["Proyección de 12 meses",r.year],[r.balance>=0?"Restante":"Déficit",Math.abs(r.balance)]])text(out,"p",label+": "+mxn.format(v));
   text(out,"small","Consumo mensual: "+r.monthlyKg.toFixed(2)+" kg. La presentación dura aproximadamente "+r.daysPerPack.toFixed(1)+" días. Promedio de meses de 30 días. No incluye emergencias no presupuestadas ni garantiza suficiencia económica.");
  }catch(e){text(out,"p",e.message)}
 }
 function drawOffers(){
  const table=$("offerCompare");table.replaceChildren();
  const q=$("offerQuery").value.trim().toLowerCase();
  const filtered=currentBreed()&&stageSelect.value?offers.filter(o=>(o.title+" "+o.store).toLowerCase().includes(q)):[];
  const sorted=matchingOffers({offers:filtered},currentBreed(),stageSelect.value).map(o=>({...o,unitPrice:Number.isFinite(o.kg)&&o.kg>0?o.price/o.kg:null,stale:Date.now()-Date.parse(o.checked_at)>7*86400000})).sort((a,b)=>Number(classifyOffer(b,currentBreed(),stageSelect.value).status==="candidate")-Number(classifyOffer(a,currentBreed(),stageSelect.value).status==="candidate")||(a.unitPrice??Infinity)-(b.unitPrice??Infinity)||a.price-b.price);
  if(!sorted.length){text(table,"p","No hay alimentos publicados para esta selección. Consulta ofertas o importa un catálogo; no se muestran productos inventados.");return}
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
   text(card,"small",o.source+" · "+new Date(o.checked_at).toLocaleDateString("es-MX")+" · Verifica precio y existencias.");const mapButton=text(card,"button","Ver tiendas y ubicación");mapButton.type="button";mapButton.className="secondary";mapButton.addEventListener("click",()=>updateStore(o,true));
   const button=text(card,"button","Usar en mi presupuesto");button.type="button";button.className="secondary";button.addEventListener("click",()=>{select.value=String(offers.findIndex(v=>v.title===o.title&&v.store===o.store&&v.price===o.price&&v.checked_at===o.checked_at));select.dispatchEvent(new Event("change"));const details=form.closest("details");if(details)details.open=true;form.scrollIntoView({block:"start",behavior:"smooth"})});
  }
 }
 function apply(data){
  updateStore(null);$("offerMeta").replaceChildren();
  offers=validOffers(data);loaded=true;select.replaceChildren(new Option("Introducir precio manualmente",""));
  offers.forEach((o,i)=>{const c=classifyOffer(o,currentBreed(),stageSelect.value);if(c.status==="candidate"||c.status==="unknown")select.add(new Option((c.status==="unknown"?"Por verificar · ":"")+o.title+" · "+o.store+" · "+mxn.format(o.price),String(i)))});
  status.textContent=offers.length?offers.length+" ofertas de referencia disponibles. Comprueba fecha, presentación y envío.":"Sin precios importados. Puedes capturar un precio real de una tienda.";drawOffers();
 }
 select.addEventListener("change",()=>{
  const o=select.value===""?null:offers[Number(select.value)];updateStore(o);const meta=$("offerMeta");meta.replaceChildren();
  if(o){form.elements.grams.value="";form.elements.price.value=o.price;form.elements.kg.value=Number.isFinite(o.kg)&&o.kg>0?o.kg:"";text(meta,"p",classifyOffer(o,currentBreed(),stageSelect.value).reason);text(meta,"p","Fuente: "+o.source+" · Consulta: "+new Date(o.checked_at).toLocaleDateString("es-MX")+". Confirma el peso y que sea alimento adecuado.");
   try{const u=new URL(o.url);if(u.protocol==="https:"||u.protocol==="http:"){const a=text(meta,"a","Consultar oferta original");a.href=u.href;a.target="_blank";a.rel="noopener noreferrer"}}catch{}
  }save();recalc();
 });
 function contextChanged(){
  $("liveStatus").textContent="Consulta ofertas según la raza y etapa seleccionadas; los precios se muestran al recibir resultados."
  const id=breedSelect.value,stage=stageSelect.value;
  if(liveOfferContext&&(liveOfferContext.id!==id||liveOfferContext.stage!==stage)){requestVersion++;offers=referenceOffers.slice();liveOfferContext=null;$("liveSearch").disabled=false;}
  if(id!==contextId||stage!==contextStage){for(const k of keys.filter(k=>k!=="limit"))form.elements[k].value="";contextId=id;contextStage=stage;$("offerMeta").replaceChildren();save()}
  if(currentBreed())document.dispatchEvent(new Event("petmatch:breed-selected"));else $("chosenBreedSummary").replaceChildren();const box=$("breedCare");box.replaceChildren();if(currentBreed())for(const note of careNotes(currentBreed(),stage))text(box,"p",note);
  const wasLoaded=loaded;apply({offers});loaded=wasLoaded;recalc();
 }
 refreshContext=()=>{breedSelect.replaceChildren(new Option("Seleccionar raza",""));for(const b of catalog)breedSelect.add(new Option(b.name,b.id));breedSelect.value=contextId;if(catalog.length)contextChanged()};
 chooseBreed=(id,search=false)=>{if(!catalog.some(b=>b.id===id))return;breedSelect.value=id;stageSelect.value="adult";contextChanged();$("budgetPanel").hidden=false;$("budgetPanel").scrollIntoView({block:"start"});if(search&&!$("liveSearch").disabled){$("liveChain").value="";$("liveQuery").value="";$("offerQuery").value="";drawOffers();$("liveSearch").click()}};
 breedSelect.addEventListener("change",contextChanged);stageSelect.addEventListener("change",()=>{contextChanged();if(currentBreed()&&stageSelect.value&&!$("liveSearch").disabled)$("liveSearch").click()});
 form.addEventListener("input",e=>{if(e.target.name==="price"||e.target.name==="kg"){select.value="";updateStore(null);$("offerMeta").replaceChildren()}save();recalc()});$("offerQuery").addEventListener("input",drawOffers);$("clearBudget").addEventListener("click",()=>{form.reset();select.value="";updateStore(null);$("offerMeta").replaceChildren();try{localStorage.removeItem(cacheKey)}catch{}recalc()});form.addEventListener("submit",e=>{e.preventDefault();recalc()});
 $("offersFile").addEventListener("change",async e=>{try{const f=e.target.files[0];if(f.size>2000000)throw Error("Archivo demasiado grande");liveOfferContext=null;requestVersion++;$("liveSearch").disabled=false;referenceOffers=validOffers(JSON.parse(await f.text()));apply({offers:referenceOffers});$("offerMeta").replaceChildren();recalc()}catch{status.textContent="Archivo de precios no válido."}});
 $("liveSearch").addEventListener("click",async()=>{
  const btn=$("liveSearch"),msg=$("liveStatus"),b=currentBreed(),stage=stageSelect.value;
  if(!b||!stage){msg.textContent="Primero selecciona raza y etapa de vida.";return}
  const startId=b.id,startStage=stage,chain=$("liveChain").value,brand=$("liveQuery").value.trim();
  const query=buildFoodQuery(b,stage,brand,chain);
  const ticket=++requestVersion;btn.disabled=true;liveOfferContext={id:startId,stage:startStage};const fallback=()=>matchingOffers({offers:referenceOffers},b,stage,chain).filter(o=>!brand||(o.title+" "+o.store).toLowerCase().includes(brand.toLowerCase()));apply({offers:fallback()});const details=$("offerCompare").closest("details");if(details)details.open=true;msg.textContent="Consultando ofertas publicadas en México; las referencias guardadas se muestran mientras tanto…";
  try{
   const r=await fetch("./api/prices",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"prices"},body:JSON.stringify({query}),signal:AbortSignal.timeout(35000)});
   let result;try{result=await r.json()}catch{throw Error("Para consultar precios, inicia PetMatch con python tools/serve.py y configura la clave SerpApi.") }
   if(!r.ok)throw Error(result.error||"Consulta no disponible.");
   if(ticket!==requestVersion)return;
   if(currentBreed()?.id!==startId||stageSelect.value!==startStage||$("liveChain").value!==chain||$("liveQuery").value.trim()!==brand){msg.textContent="Cambió la raza o etapa durante la consulta. Vuelve a buscar.";return}
   const rows=matchingOffers(result,b,stage,chain);
   if(!rows.length){const saved=fallback();apply({offers:saved});msg.textContent=saved.length?"Sin resultados nuevos; se muestran precios de referencia guardados.":"No se encontraron alimentos para esta búsqueda. Prueba otra tienda o marca.";return}
   const merged=[...rows,...fallback().filter(o=>!rows.some(v=>v.title===o.title&&v.store===o.store))];apply({offers:merged});const compare=$("offerCompare").closest("details");if(compare)compare.open=true;msg.textContent=rows.length+" ofertas utilizables recibidas ahora. Verifica las etiquetas y existencias.";
  }catch(e){if(ticket===requestVersion){const saved=fallback();apply({offers:saved});msg.textContent=(e.name==="TimeoutError"?"La consulta tardó demasiado.":e.message)+(saved.length?" Se conservan referencias guardadas; confirma precios.":"");}}
  finally{if(ticket===requestVersion)btn.disabled=false}
 });
 fetch("./data/prices.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{referenceOffers=validOffers(data);if(!liveOfferContext||!offers.length)apply({offers:referenceOffers})}).catch(()=>{if(!loaded)apply(null)});refreshContext();recalc();
}
if(typeof document!=="undefined")mount();
