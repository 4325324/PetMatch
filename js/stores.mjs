// A chain's catalogue is not proof of stock in an individual branch.
import {US_STATES,MX_STATES} from "./listing-filters.mjs?v=10";
export const CA_REGIONS=["Alberta","British Columbia","Manitoba","New Brunswick","Newfoundland and Labrador","Nova Scotia","Ontario","Prince Edward Island","Quebec","Saskatchewan","Northwest Territories","Nunavut","Yukon"];
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const clean=v=>typeof v==="string"?v.trim().replace(/\s+/g," ").slice(0,250):"";
export const verifiedBranches=[
 {store:"Petco",name:"Petco Mexicali",city:"Mexicali",state:"Baja California",address:"Calzada Manuel Gómez Morín 901, Rivera, 21259 Mexicali, Baja California, México",placeId:"ChIJQ0UiNuBx14AR4wa5D1dNY-k",source:"https://www.waze.com/live-map/directions/mx/b.c./mexicali/petco-mexicali?to=place.ChIJQ0UiNuBx14AR4wa5D1dNY-k"},
 {store:"Petco",name:"Petco Justo Sierra",city:"Mexicali",state:"Baja California",address:"Boulevard Benito Juárez 1400, Jardines del Valle, 21270 Mexicali, Baja California, México",source:"https://hospitalveterinariomg.com/contacto/"}
];
export function mapsSearch({city,state,store="",category="alimento para perros",country="México"}){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([clean(store)||clean(category),clean(city),clean(state),clean(country)].filter(Boolean).join(", "));}
export function branchMap(branch,directions=false){if(!clean(branch?.name)||!clean(branch?.address))throw Error("Sucursal sin dirección.");const q=encodeURIComponent(branch.name+", "+branch.address),id=clean(branch.placeId);return directions?"https://www.google.com/maps/dir/?api=1&destination="+q+(id?"&destination_place_id="+encodeURIComponent(id):""):"https://www.google.com/maps/search/?api=1&query="+q+(id?"&query_place_id="+encodeURIComponent(id):"");}
export function localBranches(store,city,state){const seller=norm(store);return verifiedBranches.filter(v=>[norm(v.store),norm(v.store)+"mexico",norm(v.store)+"mx",norm(v.store)+"commx"].includes(seller)&&norm(v.city)===norm(city)&&norm(v.state)===norm(state));}
export function sellerMap(store,loc){
 const seller=clean(store);if(!seller)throw Error("Comercio no identificado.");
 return mapsSearch({...loc,store:seller});
}
export function foodLocation({country,city,state,countryCode}){
 const loc={country:clean(country),city:clean(city),state:clean(state),countryCode:clean(countryCode)};
 if(!loc.country||!loc.city||!loc.state||!loc.countryCode)throw Error("Selecciona país e indica estado y ciudad.");
 return loc;
}
export function mountStores({onLocationChange=()=>{}}={}){
 const $=id=>document.getElementById(id),state=$("storeState"),city=$("storeCity"),regionsList=$("storeRegions"),market=$("foodCountry"),link=$("storeMapLink"),notice=$("storeLocationNotice");
 let lastProfile=null;
 const regions=()=>market.value==="mx"?MX_STATES:market.value==="us"?US_STATES:market.value==="ca"?CA_REGIONS:[];
 const location=()=>foodLocation({city:city.value,state:state.value,country:market.selectedOptions[0]?.textContent,countryCode:market.value});
 function refresh(){try{const loc=location();link.href=mapsSearch({...loc,category:"tiendas de alimento para perros"});link.hidden=false;notice.textContent="Tiendas y sucursales en "+[loc.city,loc.state,loc.country].join(", ")+". Confirma horarios y existencias en la tienda.";}catch{link.hidden=true;link.removeAttribute("href");notice.textContent="Indica país, estado y ciudad para buscar tiendas cercanas.";}}
 function refreshCountry(){regionsList.replaceChildren(...regions().map(v=>new Option(v,v)));state.value="";city.value="";refresh();}
 function fromProfile(){
  const p=$("profile")?.elements;if(!p)return;
  const values=[p.country?.value,p.state?.value?.trim(),p.city?.value?.trim()],key=JSON.stringify(values);
  if(key===lastProfile)return;lastProfile=key;
  const [country,region,town]=values;
  if([...market.options].some(o=>o.value===country)){
   if(market.value!==country){market.value=country;market.dispatchEvent(new Event("change"));}
   state.value=region||"";city.value=town||"";
  }else{state.value="";city.value="";}
  refresh();onLocationChange();
 }
 function openSeller(store){try{window.open(sellerMap(store,location()),"_blank","noopener,noreferrer");}catch{refresh();const field=state.value.trim()?city:state;field.scrollIntoView({block:"center",behavior:"smooth"});field.focus();}}
 for(const field of [state,city])field.addEventListener("input",()=>{refresh();onLocationChange()});
 regionsList.replaceChildren(...regions().map(v=>new Option(v,v)));refresh();
 return {fromProfile,openSeller,refreshCountry,location};
}
