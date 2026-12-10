// Presupuesto separado del dictamen de afinidad: no estima raciones veterinarias.
export function budget({limit,grams,kg,price,vet,groom,other}){
 const values=[limit,grams,kg,price,vet,groom,other];
 if(values.some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0)||kg<=0||grams<=0||price<=0)throw Error("Completa los importes y la ración indicada; peso, ración y precio deben ser mayores a cero.");
 const monthlyKg=grams*30/1000,food=monthlyKg*price/kg,total=food+vet+groom+other;
 return {monthlyKg,food,total,year:total*12,balance:limit-total,status:limit>=total?"Dentro del presupuesto indicado":"Supera el presupuesto indicado"};
}
export function validOffers(x){
 if(!x||!Array.isArray(x.offers))return [];
 return x.offers.filter(o=>o&&typeof o.title==="string"&&typeof o.store==="string"&&o.currency==="MXN"&&Number.isFinite(o.price)&&o.price>0&&Number.isFinite(Date.parse(o.checked_at))&&typeof o.source==="string");
}
function mount(){
 const $=id=>document.getElementById(id),form=$("budgetForm"),select=$("foodOffer"),status=$("priceStatus"),out=$("budgetResult");
 if(!form)return;
 const mxn=new Intl.NumberFormat("es-MX",{style:"currency",currency:"MXN"});
 let offers=[];
 const text=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el};
 function recalc(){
  out.replaceChildren();
  const data=new FormData(form),keys=["limit","grams","kg","price","vet","groom","other"];
  if(keys.some(k=>String(data.get(k)??"").trim()==="")){text(out,"p","Completa todos los campos; escribe 0 si no contemplas un gasto.");return}
  try{
   const r=budget(Object.fromEntries(keys.map(k=>[k,Number(data.get(k))])));
   text(out,"h3",r.status);
   for(const [label,v] of [["Alimento mensual",r.food],["Gasto mensual",r.total],["Proyección de 12 meses",r.year],[r.balance>=0?"Restante":"Déficit",Math.abs(r.balance)]])text(out,"p",label+": "+mxn.format(v));
   text(out,"small","Consumo mensual: "+r.monthlyKg.toFixed(2)+" kg. Promedio de meses de 30 días. No incluye emergencias no presupuestadas ni garantiza suficiencia económica.");
  }catch(e){text(out,"p",e.message)}
 }
 function apply(data){
  offers=validOffers(data);select.replaceChildren(new Option("Introducir precio manualmente",""));
  offers.forEach((o,i)=>select.add(new Option(o.title+" · "+o.store+" · "+mxn.format(o.price),String(i))));
  status.textContent=offers.length?offers.length+" ofertas de referencia disponibles. Comprueba fecha, presentación y envío.":"Sin precios importados. Puedes capturar un precio real de una tienda.";
 }
 select.addEventListener("change",()=>{
  const o=select.value===""?null:offers[Number(select.value)];const meta=$("offerMeta");meta.replaceChildren();
  if(o){form.elements.price.value=o.price;form.elements.kg.value=Number.isFinite(o.kg)&&o.kg>0?o.kg:"";text(meta,"p","Fuente: "+o.source+" · Consulta: "+new Date(o.checked_at).toLocaleDateString("es-MX")+". Confirma el peso y que sea alimento adecuado.");
   try{const u=new URL(o.url);if(u.protocol==="https:"||u.protocol==="http:"){const a=text(meta,"a","Consultar oferta original");a.href=u.href;a.target="_blank";a.rel="noopener noreferrer"}}catch{}
  }recalc();
 });
 form.addEventListener("input",recalc);form.addEventListener("submit",e=>{e.preventDefault();recalc()});
 $("offersFile").addEventListener("change",async e=>{try{const f=e.target.files[0];if(f.size>2000000)throw Error("Archivo demasiado grande");apply(JSON.parse(await f.text()));$("offerMeta").replaceChildren();recalc()}catch{status.textContent="Archivo de precios no válido."}});
 fetch("./data/prices.json",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(apply).catch(()=>apply(null));recalc();
}
if(typeof document!=="undefined")mount();
