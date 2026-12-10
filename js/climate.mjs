// City-level weather, not device location. No API keys or stored weather responses.
const $=id=>document.getElementById(id);
const number=v=>typeof v==="number"&&Number.isFinite(v);
const text=v=>typeof v==="string"?v:"";
export function historyRange(now=new Date()){const end=now.getUTCFullYear()-1;return {start:(end-4)+"-01-01",end:end+"-12-31"};}
export function summarizeHistory(data,period){
 const d=data?.daily,days=d?.time,hi=d?.temperature_2m_max,lo=d?.temperature_2m_min;
 if(!Array.isArray(days)||!Array.isArray(hi)||!Array.isArray(lo)||days.length!==hi.length||days.length!==lo.length)throw Error("Historial sin formato esperado.");
 const expected=Math.round((Date.parse(period.end)-Date.parse(period.start))/86400000)+1;
 const valid=[];for(let i=0;i<days.length;i++)if(number(hi[i])&&number(lo[i])&&hi[i]>=lo[i])valid.push([hi[i],lo[i]]);
 if(days[0]!==period.start||days.at(-1)!==period.end||new Set(days).size!==days.length||days.length!==expected||valid.length<expected*.95)throw Error("Historial incompleto; no se puede resumir con confianza.");
 return {period,days:valid.length,expected,hotDays:valid.filter(x=>x[0]>=35).length,freezeDays:valid.filter(x=>x[1]<=0).length,max:Math.max(...valid.map(x=>x[0])),min:Math.min(...valid.map(x=>x[1]))};
}
export function climateFlags(history,current){
 return {localHeat:!!(history?.hotDays>0||(number(current?.temperature)&&current.temperature>=35)),localFreeze:!!(history?.freezeDays>0||(number(current?.temperature)&&current.temperature<=0))};
}
export function normalizePlaces(data){
 return (Array.isArray(data?.results)?data.results:[]).filter(x=>x&&number(x.latitude)&&Math.abs(x.latitude)<=90&&number(x.longitude)&&Math.abs(x.longitude)<=180&&text(x.name)).slice(0,10).map(x=>({name:x.name,region:text(x.admin1),country:text(x.country),countryCode:text(x.country_code).toLowerCase(),latitude:x.latitude,longitude:x.longitude}));
}
const label=p=>[p.name,p.region,p.country].filter(Boolean).join(", ");
async function getJSON(base,params,signal){const response=await fetch(base+"?"+new URLSearchParams(params),{signal,headers:{Accept:"application/json"}});if(!response.ok)throw Error("HTTP "+response.status);const d=await response.json();if(d?.error)throw Error("Proveedor no disponible.");return d;}
export function mountClimate({onChange}){
 const query=$("climateCity"),find=$("climateFind"),select=$("climatePlace"),load=$("climateLoad"),status=$("climateStatus"),out=$("climateResults"),clear=$("climateClear");
 let places=[],chosen=null,history=null,current=null,controller=null,version=0;
 function cancel(){version++;controller?.abort();controller=null;find.disabled=false;load.disabled=!select.value;}
 function reset(){cancel();chosen=null;history=null;current=null;out.replaceChildren();onChange?.();}
 function render(){
  out.replaceChildren();if(!chosen)return;
  const add=(name,value)=>{const el=document.createElement("div"),a=document.createElement("small"),b=document.createElement("strong");a.textContent=name;b.textContent=value;el.append(a,b);out.append(el);};
  add("Ubicación consultada",label(chosen));
  if(current){if(number(current.temperature))add("Temperatura actual",current.temperature.toFixed(1)+" °C");if(number(current.humidity))add("Humedad actual",current.humidity+"%");if(current.time)add("Hora local del dato",current.time.replace("T"," "));}
  if(history){add("Periodo histórico",history.period.start.slice(0,4)+"–"+history.period.end.slice(0,4)+" ("+history.days+" días válidos)");add("Máxima / mínima registradas por el modelo",history.max.toFixed(1)+" / "+history.min.toFixed(1)+" °C");add("Días con máxima de 35 °C o más",String(history.hotDays));add("Días con mínima de 0 °C o menos",String(history.freezeDays));}
  const note=document.createElement("p");note.className="muted";note.textContent="Datos meteorológicos modelados de Open-Meteo. Los umbrales describen el clima, no temperaturas seguras para pasear perros. El riesgo individual depende de salud, edad, humedad, actividad y otros factores.";out.append(note);
 }
 async function search(){
  const name=query.value.trim();reset();places=[];select.replaceChildren(new Option("Selecciona una ciudad",""));select.disabled=true;load.disabled=true;
  if(name.length<2){status.textContent="Escribe el nombre de tu ciudad.";return;}
  const ticket=version,abort=new AbortController();controller=abort;find.disabled=true;status.textContent="Buscando ciudades…";const timer=setTimeout(()=>abort.abort(),20000);
  try{places=normalizePlaces(await getJSON("https://geocoding-api.open-meteo.com/v1/search",{name,count:"10",language:"es",format:"json"},abort.signal));if(ticket!==version)return;
   places.forEach((p,i)=>select.append(new Option(label(p),String(i))));select.disabled=!places.length;status.textContent=places.length?"Selecciona la ciudad correcta y consulta sus condiciones.":"No encontramos esa ciudad. Intenta con otro nombre.";
  }catch(e){if(ticket===version)status.textContent="No se pudo buscar la ciudad. Puedes usar el clima manual.";}
  finally{clearTimeout(timer);if(ticket===version){find.disabled=false;controller=null;}}
 }
 async function weather(){
  const p=select.value!==""?places[Number(select.value)]:null;if(!p)return;
  reset();chosen=p;const ticket=version,abort=new AbortController();controller=abort;load.disabled=true;status.textContent="Consultando tiempo actual e historial de cinco años…";
  const coord={latitude:String(p.latitude),longitude:String(p.longitude),timezone:"auto",temperature_unit:"celsius"},period=historyRange(),timer=setTimeout(()=>abort.abort(),35000);
  try{
   const [a,b]=await Promise.allSettled([getJSON("https://api.open-meteo.com/v1/forecast",{...coord,current:"temperature_2m,relative_humidity_2m"},abort.signal),getJSON("https://archive-api.open-meteo.com/v1/archive",{...coord,start_date:period.start,end_date:period.end,daily:"temperature_2m_max,temperature_2m_min"},abort.signal).then(d=>summarizeHistory(d,period))]);
   if(ticket!==version)return;
   if(a.status==="fulfilled"){const x=a.value.current;if(x&&number(x.temperature_2m))current={temperature:x.temperature_2m,humidity:x.relative_humidity_2m,time:text(x.time)};}
   if(b.status==="fulfilled")history=b.value;
   render();status.textContent=current&&history?"Clima local consultado. Se incorporará como orientación de cuidados.":current||history?"Consulta parcial. Los datos no disponibles no se inventan.":"No se obtuvieron datos meteorológicos. Usa el clima manual.";onChange?.();
  }finally{clearTimeout(timer);if(ticket===version){controller=null;load.disabled=false;}}
 }
 query.addEventListener("input",()=>{reset();places=[];select.replaceChildren(new Option("Selecciona una ciudad",""));select.disabled=true;load.disabled=true;status.textContent="Busca tu ciudad."});
 select.addEventListener("change",()=>{reset();load.disabled=select.value==="";status.textContent="Consulta las condiciones de la ciudad seleccionada.";});
 find.addEventListener("click",search);load.addEventListener("click",weather);
 clear.addEventListener("click",()=>{query.value="";reset();places=[];select.replaceChildren(new Option("Selecciona una ciudad",""));select.disabled=true;load.disabled=true;status.textContent="Ubicación eliminada. Puedes usar el clima manual.";});
 return {flags:()=>climateFlags(history,current),location:()=>chosen&&(history||current)?chosen:null};
}
