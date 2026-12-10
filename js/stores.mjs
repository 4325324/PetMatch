// Búsquedas públicas de establecimientos, sin clave y sin afirmar existencias.
export function mapsSearch({city,state,store="",product="",category="alimento para perros"}){
 const clean=v=>typeof v==="string"?v.trim().replace(/\s+/g," ").slice(0,180):"";
 city=clean(city);state=clean(state);store=clean(store);product=clean(product);category=clean(category);
 if(!city||!state)throw Error("Selecciona estado y ciudad de México.");
 const query=[store||category,city,state,"México"].filter(Boolean).join(", ");
 return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(query);
}
export function mountStores(){
 const city=document.getElementById("storeCity"),state=document.getElementById("storeState"),kind=document.getElementById("storeKind"),link=document.getElementById("storeMapLink"),selected=document.getElementById("selectedStoreLink"),notice=document.getElementById("storeLocationNotice");
 if(!city||!state||!kind||!link||!selected||!notice)return ()=>{};
 let offer=null;
 try{const p=JSON.parse(localStorage.getItem("petmatch-store-mx"));if(p){city.value=typeof p.city==="string"?p.city:"";if([...state.options].some(o=>o.value===p.state))state.value=p.state}}catch{}
 function refresh(){
  const location={city:city.value,state:state.value};
  try{link.href=mapsSearch({...location,category:kind.value});link.hidden=false;notice.textContent="Se abrirá Google Maps con establecimientos de la ciudad indicada. Confirma que vendan el producto y que tengan existencias."}catch{link.hidden=true;link.removeAttribute("href");notice.textContent="Indica estado y ciudad para buscar tiendas."}
  selected.hidden=true;selected.removeAttribute("href");
  if(offer?.store&&!link.hidden){selected.href=mapsSearch({...location,store:offer.store});selected.textContent="Buscar sucursales de "+offer.store+" en Google Maps";selected.hidden=false}
  try{localStorage.setItem("petmatch-store-mx",JSON.stringify(location))}catch{}
 }
 city.addEventListener("input",refresh);state.addEventListener("change",refresh);kind.addEventListener("change",refresh);refresh();
 return o=>{offer=o;refresh()};
}
