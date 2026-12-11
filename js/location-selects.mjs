import geo_mx from "./geo/mx.mjs?v=1";
import geo_us from "./geo/us.mjs?v=1";
import geo_ca from "./geo/ca.mjs?v=1";
import geo_ar from "./geo/ar.mjs?v=1";
import geo_br from "./geo/br.mjs?v=1";
import geo_cl from "./geo/cl.mjs?v=1";
import geo_co from "./geo/co.mjs?v=1";
import geo_es from "./geo/es.mjs?v=1";
import geo_pe from "./geo/pe.mjs?v=1";
import geo_gb from "./geo/gb.mjs?v=1";
import geo_fr from "./geo/fr.mjs?v=1";
import geo_de from "./geo/de.mjs?v=1";
import geo_au from "./geo/au.mjs?v=1";
import geo_ag from "./geo/ag.mjs?v=1";
import geo_bs from "./geo/bs.mjs?v=1";
import geo_bb from "./geo/bb.mjs?v=1";
import geo_bz from "./geo/bz.mjs?v=1";
import geo_dm from "./geo/dm.mjs?v=1";
import geo_gd from "./geo/gd.mjs?v=1";
import geo_gy from "./geo/gy.mjs?v=1";
import geo_jm from "./geo/jm.mjs?v=1";
import geo_kn from "./geo/kn.mjs?v=1";
import geo_lc from "./geo/lc.mjs?v=1";
import geo_vc from "./geo/vc.mjs?v=1";
import geo_sr from "./geo/sr.mjs?v=1";
import geo_tt from "./geo/tt.mjs?v=1";
import geo_bo from "./geo/bo.mjs?v=1";
import geo_cr from "./geo/cr.mjs?v=1";
import geo_cu from "./geo/cu.mjs?v=1";
import geo_ec from "./geo/ec.mjs?v=1";
import geo_sv from "./geo/sv.mjs?v=1";
import geo_gt from "./geo/gt.mjs?v=1";
import geo_ht from "./geo/ht.mjs?v=1";
import geo_hn from "./geo/hn.mjs?v=1";
import geo_ni from "./geo/ni.mjs?v=1";
import geo_pa from "./geo/pa.mjs?v=1";
import geo_py from "./geo/py.mjs?v=1";
import geo_do from "./geo/do.mjs?v=1";
import geo_uy from "./geo/uy.mjs?v=1";
import geo_ve from "./geo/ve.mjs?v=1";
import {MX_STATES,US_STATES,MX_CITIES} from "./listing-filters.mjs?v=12";
export const GEOGRAPHY={mx:geo_mx,us:geo_us,ca:geo_ca,ar:geo_ar,br:geo_br,cl:geo_cl,co:geo_co,es:geo_es,pe:geo_pe,gb:geo_gb,fr:geo_fr,de:geo_de,au:geo_au,ag:geo_ag,bs:geo_bs,bb:geo_bb,bz:geo_bz,dm:geo_dm,gd:geo_gd,gy:geo_gy,jm:geo_jm,kn:geo_kn,lc:geo_lc,vc:geo_vc,sr:geo_sr,tt:geo_tt,bo:geo_bo,cr:geo_cr,cu:geo_cu,ec:geo_ec,sv:geo_sv,gt:geo_gt,ht:geo_ht,hn:geo_hn,ni:geo_ni,pa:geo_pa,py:geo_py,do:geo_do,uy:geo_uy,ve:geo_ve};
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const aliases={"coahuila de zaragoza":"Coahuila","michoacan de ocampo":"Michoacán","veracruz de ignacio de la llave":"Veracruz","mexico":"Estado de México","distrito federal":"Ciudad de México","cdmx":"Ciudad de México"};
const sort=values=>[...new Map(values.filter(Boolean).map(x=>[norm(x),x])).values()].sort((a,b)=>a.localeCompare(b,"es"));
export function regionsFor(country){
 const d=GEOGRAPHY[country];if(!d)return [];
 return country==="mx"?MX_STATES.slice():country==="us"?US_STATES.slice():sort(Object.keys(d));
}
export function matchRegion(country,value){
 const key=norm(value);if(!key)return "";
 const alias=country==="mx"?aliases[key]:null;
 return regionsFor(country).find(x=>norm(x)===norm(alias||key))||"";
}
export function citiesFor(country,state){
 const region=matchRegion(country,state);if(!region)return [];
 const data=GEOGRAPHY[country]||{},key=Object.keys(data).find(x=>norm(x)===norm(region));
 const existing=country==="mx"?MX_CITIES.filter(c=>c.state===region).map(c=>c.name):[];
 return sort([...(key?data[key]:[]),...existing]);
}
export function matchCity(country,state,value){return citiesFor(country,state).find(x=>norm(x)===norm(value))||"";}
function fill(select,values,placeholder,desired=""){
 select.replaceChildren(new Option(placeholder,""),...values.map(x=>new Option(x,x)));
 select.value=values.includes(desired)?desired:"";select.disabled=!values.length;
}
export function populateStates(country,state,{optional=false,value=""}={}){
 fill(state,regionsFor(country),optional?"Todo el país":"Selecciona un estado o región",matchRegion(country,value));
}
export function populateCities(country,state,city,{optional=false,value=""}={}){
 const values=citiesFor(country,state);
 fill(city,values,!state?"Primero selecciona un estado":!values.length?"Sin ciudades en el catálogo":optional?"Todas las ciudades del estado":"Selecciona una ciudad o municipio",matchCity(country,state,value));
 city.disabled=!state||!values.length;
}
export function mountLocation({country,state,city,optionalCity=false,onChange=()=>{}}){
 function set(region="",town=""){populateStates(country.value,state,{value:region});populateCities(country.value,state.value,city,{optional:optionalCity,value:town});}
 function changeCountry(){set();onChange();}
 function changeState(){populateCities(country.value,state.value,city,{optional:optionalCity});onChange();}
 country.addEventListener("input",changeCountry);
 state.addEventListener("input",changeState);
 city.addEventListener("input",onChange);
 set();return {set,reset:()=>set(),changeCountry,changeState};
}
