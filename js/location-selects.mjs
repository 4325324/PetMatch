import geo_mx from "./geo/mx.mjs?v=2";
import {MX_STATES} from "./listing-filters.mjs?v=12";
export const GEOGRAPHY={mx:geo_mx};
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const aliases={"coahuila de zaragoza":"Coahuila","michoacan de ocampo":"Michoacán","veracruz de ignacio de la llave":"Veracruz","mexico":"Estado de México","distrito federal":"Ciudad de México","cdmx":"Ciudad de México"};
const sort=values=>[...new Map(values.filter(Boolean).map(x=>[norm(x),x])).values()].sort((a,b)=>a.localeCompare(b,"es"));
export function regionsFor(country){
 const d=GEOGRAPHY[country];if(!d)return [];
 return MX_STATES.slice();
}
export function matchRegion(country,value){
 const key=norm(value);if(!key)return "";
 const alias=country==="mx"?aliases[key]:null;
 return regionsFor(country).find(x=>norm(x)===norm(alias||key))||"";
}
export function citiesFor(country,state){
 const region=matchRegion(country,state);if(!region)return [];
 const data=GEOGRAPHY[country]||{},key=Object.keys(data).find(x=>norm(x)===norm(region));
 return sort(key?data[key]:[]);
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
 fill(city,values,!state?"Primero selecciona un estado":!values.length?"Sin opciones en el catálogo":country==="mx"?(optional?"Todos los municipios del estado":"Selecciona un municipio o alcaldía"):(optional?"Todas las ciudades del estado":"Selecciona una ciudad"),matchCity(country,state,value));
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
