import {classifyOffer,careNotes} from "./care.mjs?v=1";
let catalog=[],refreshContext=()=>{},chooseBreed=()=>{};
export function setBudgetBreeds(breeds){catalog=breeds.slice();refreshContext()}
export function openBudgetFor(id){chooseBreed(id)}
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
function mount(){
 const $=id=>document.getElementById(id),form=$("budgetForm"),select=$("foodOffer"),status=$("priceStatus"),out=$("budgetResult");
 if(!form)return;
 const mxn=new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"});
 let offers=[],loaded=false,contextId="",contextStage="";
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
  const filtered=offers.filter(o=>(o.title+" "+o.store).toLowerCase().includes(q));
  const sorted=compareOffers(filtered).filter(o=>["candidate","unknown"].includes(classifyOffer(o,currentBreed(),stageSelect.value).status)).sort((a,b)=>Number(classifyOffer(b,currentBreed(),stageSelect.value).status==="candidate")-Number(classifyOffer(a,currentBreed(),stageSelect.value).status==="candidate")||a.unitPrice-b.unitPrice);
  if(!sorted.length){text(table,"p","No hay ofertas con peso confirmado para comparar. Registra un precio manual o importa un catálogo.");return}
  text(table,"p","Primero se muestran coincidencias de tamaño y etapa anunciados; después, opciones por verificar. Dentro de cada grupo se ordena por precio/kg. No equivale a calidad nutricional. Envío no incluido.");
  for(const o of sorted.slice(0,30)){
   const card=document.createElement("div");card.className="notice";table.append(card);
   text(card,"strong",o.title);text(card,"p",classifyOffer(o,currentBreed(),stageSelect.value).reason);text(card,"p",o.store+" · "+mxn.format(o.price)+" / "+o.kg+" kg · "+mxn.format(o.unitPrice)+"/kg");
   text(card,"small",o.source+" · "+new Date(o.checked_at).toLocaleDateString("es-MX")+(o.stale?" · Precio de hace más de 7 días: verificar":" · Verificar disponibilidad"));
   const button=text(card,"button","Usar en mi presupuesto");button.type="button";button.className="secondary";button.addEventListener("click",()=>{select.value=String(offers.findIndex(v=>v.title===o.title&&v.store===o.store&&v.price===o.price&&v.checked_at===o.checked_at));select.dispatchEvent(new Event("change"))});
  }
 }
 function apply(data){
  offers=validOffers(data);loaded=true;select.replaceChildren(new Option("Introducir precio manualmente",""));
  offers.forEach((o,i)=>{const c=classifyOffer(o,currentBreed(),stageSelect.value);if(c.status==="candidate"||c.status==="unknown")select.add(new Option((c.status==="unknown"?"Por verificar · ":"")+o.title+" · "+o.store+" · "+mxn.format(o.price),String(i)))});
  status.textContent=offers.length?offers.length+" ofertas de referencia disponibles. Comprueba fecha, presentación y envío.":"Sin precios importados. Puedes capturar un precio real de una tienda.";drawOffers();
 }
 select.addEventListener("change",()=>{
  const o=select.value===""?null:offers[Number(select.value)];const meta=$("offerMeta");meta.replaceChildren();
  if(o){form.elements.grams.value="";form.elements.price.value=o.price;form.elements.kg.value=Number.isFinite(o.kg)&&o.kg>0?o.kg:"";text(meta,"p",classifyOffer(o,currentBreed(),stageSelect.value).reason);text(meta,"p","Fuente: "+o.source+" · Consulta: "+new Date(o.checked_at).toLocaleDateString("es-MX")+". Confirma el peso y que sea alimento adecuado.");
   try{const u=new URL(o.url);if(u.protocol==="https:"||u.protocol==="http:"){const a=text(meta,"a","Consultar oferta original");a.href=u.href;a.target="_blank";a.rel="noopener noreferrer"}}catch{}
  }save();recalc();
 });
 function contextChanged(){
  const id=breedSelect.value,stage=stageSelect.value;
  if(id!==contextId||stage!==contextStage){for(const k of keys.filter(k=>k!=="limit"))form.elements[k].value="";contextId=id;contextStage=stage;$("offerMeta").replaceChildren();save()}
  const box=$("breedCare");box.replaceChildren();if(currentBreed())for(const note of careNotes(currentBreed(),stage))text(box,"p",note);
  const wasLoaded=loaded;apply({offers});loaded=wasLoaded;recalc();
 }
 refreshContext=()=>{breedSelect.replaceChildren(new Option("Seleccionar raza",""));for(const b of catalog)breedSelect.add(new Option(b.name,b.id));breedSelect.value=contextId;if(catalog.length)contextChanged()};
 chooseBreed=id=>{if(!catalog.some(b=>b.id===id))return;breedSelect.value=id;contextChanged();$("budgetPanel").scrollIntoView({block:"start"})};
 breedSelect.addEventListener("change",contextChanged);stageSelect.addEventListener("change",contextChanged);
 form.addEventListener("input",e=>{if(e.target.name==="price"||e.target.name==="kg"){select.value="";$("offerMeta").replaceChildren()}save();recalc()});$("offerQuery").addEventListener("input",drawOffers);$("clearBudget").addEventListener("click",()=>{form.reset();select.value="";$("offerMeta").replaceChildren();try{localStorage.removeItem(cacheKey)}catch{}recalc()});form.addEventListener("submit",e=>{e.preventDefault();recalc()});
 $("offersFile").addEventListener("change",async e=>{try{const f=e.target.files[0];if(f.size>2000000)throw Error("Archivo demasiado grande");apply(JSON.parse(await f.text()));$("offerMeta").replaceChildren();recalc()}catch{status.textContent="Archivo de precios no válido."}});
 fetch("./data/prices.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(data=>{if(!loaded)apply(data)}).catch(()=>{if(!loaded)apply(null)});refreshContext();recalc();
}
if(typeof document!=="undefined")mount();
