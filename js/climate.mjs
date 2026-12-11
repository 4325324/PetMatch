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
const normalized=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/\b(estado de|state of|province of)\b/g,"").replace(/[^a-z0-9]+/g," ").trim();
export function selectLocality(data,p){const candidates=(Array.isArray(data?.results)?data.results:[]).filter(x=>normalized(x.name)===normalized(p.city)&&normalized(x.admin1)===normalized(p.state)&&String(x.country_code||"").toLowerCase()===p.country&&number(x.latitude)&&number(x.longitude));return candidates.sort((a,b)=>(b.population||0)-(a.population||0))[0]||null;}
export function mountClimate({onChange,getProfile}){
 const status=$("climateStatus"),out=$("climateResults"),details=$("climateDetails"),form=$("profile");
 let history=null,selectedKey="",controller=null,version=0;
 const key=p=>[p.country,p.state,p.city].map(normalized).join("|");
 function reset(){version++;controller?.abort();controller=null;history=null;selectedKey="";details.hidden=true;out.replaceChildren();status.textContent="";onChange?.();}
 for(const name of ["country","state","city"])form.elements[name].addEventListener("input",reset);
 async function refresh(){
  const p=getProfile(),k=key(p);if(!p.country||!p.state||!p.city||k===selectedKey&&history)return;
  reset();selectedKey=k;const ticket=version,abort=new AbortController();controller=abort;status.textContent="Comprobando el historial climático del municipio…";const timer=setTimeout(()=>abort.abort(),30000);
  try{const data=await getJSON("https://geocoding-api.open-meteo.com/v1/search",{name:p.city,count:"100",language:"es",format:"json",countryCode:p.country.toUpperCase()},abort.signal),loc=selectLocality(data,p);if(!loc)throw Error("Municipio no identificado");
   const period=historyRange(),raw=await getJSON("https://archive-api.open-meteo.com/v1/archive",{latitude:String(loc.latitude),longitude:String(loc.longitude),timezone:"auto",temperature_unit:"celsius",start_date:period.start,end_date:period.end,daily:"temperature_2m_max,temperature_2m_min"},abort.signal);
   if(ticket!==version||key(getProfile())!==k)return;history=summarizeHistory(raw,period);
   for(const [name,value] of [["Municipio",p.city+", "+p.state],["Periodo",period.start.slice(0,4)+"–"+period.end.slice(0,4)],["Máxima y mínima",history.max.toFixed(1)+" / "+history.min.toFixed(1)+" °C"],["Días ≥ 35 °C",history.hotDays],["Días ≤ 0 °C",history.freezeDays]]){const el=document.createElement("div"),aa=document.createElement("small"),bb=document.createElement("strong");aa.textContent=name;bb.textContent=String(value);el.append(aa,bb);out.append(el);}
   details.hidden=false;status.textContent="Historial incorporado al cálculo de afinidad.";onChange?.();
  }catch(e){if(ticket===version){status.textContent="No se verificó el historial; se utiliza el clima habitual declarado.";onChange?.();}}finally{clearTimeout(timer);if(ticket===version)controller=null;}
 }
 return {refresh,reset,flags:()=>climateFlags(history,null)};
}
