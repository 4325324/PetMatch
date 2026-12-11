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
export function mountStores(){
 const $=id=>document.getElementById(id),state=$("storeState"),region=$("storeRegion"),market=$("foodCountry"),link=$("storeMapLink"),notice=$("storeLocationNotice");
 let pendingSeller="";
 const regions=()=>market.value==="mx"?MX_STATES:market.value==="us"?US_STATES:market.value==="ca"?CA_REGIONS:[];
 const location=()=>({city:"",state:regions().length?state.value:region.value.trim(),country:market.selectedOptions[0]?.textContent||"México"});
 function refreshCountry(){const list=regions();state.replaceChildren(new Option("Todo el país",""),...list.map(v=>new Option(v,v)));state.hidden=!list.length;region.hidden=!!list.length;region.value="";state.value="";refresh();}
 function fromProfile(){const p=$("profile")?.elements;if(market.value==="mx"&&p?.country?.value==="mx"&&[...state.options].some(o=>norm(o.value)===norm(p.state.value))){state.value=[...state.options].find(o=>norm(o.value)===norm(p.state.value)).value;}refresh();}
 function refresh(){try{link.href=mapsSearch({...location(),category:"tiendas de alimento para perros"});link.hidden=false;notice.textContent="Busca tiendas y sucursales que venden alimento para perros en todo el estado o región seleccionados.";if(pendingSeller)notice.textContent="Ubicación lista. Pulsa el botón del producto nuevamente para abrir solo "+pendingSeller+".";}catch{link.hidden=true;notice.textContent=pendingSeller?"Indica el estado o región para buscar las sucursales de "+pendingSeller+".":"Indica el estado o región."}}
 function openSeller(store){pendingSeller=clean(store);try{const url=sellerMap(store,location());pendingSeller="";refresh();window.open(url,"_blank","noopener,noreferrer");}catch{const details=state.closest("details");if(details)details.open=true;refresh();details?.scrollIntoView({block:"start",behavior:"smooth"});(state.hidden?region:state).focus();}}
 state.addEventListener("change",refresh);region.addEventListener("input",refresh);refresh();
 return {fromProfile,openSeller,refreshCountry};
}
