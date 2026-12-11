// A chain's catalogue is not proof of stock in an individual branch.
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const clean=v=>typeof v==="string"?v.trim().replace(/\s+/g," ").slice(0,250):"";
export const verifiedBranches=[
 {store:"Petco",name:"Petco Mexicali",city:"Mexicali",state:"Baja California",address:"Calzada Manuel Gómez Morín 901, Rivera, 21259 Mexicali, Baja California, México",placeId:"ChIJQ0UiNuBx14AR4wa5D1dNY-k",source:"https://www.waze.com/live-map/directions/mx/b.c./mexicali/petco-mexicali?to=place.ChIJQ0UiNuBx14AR4wa5D1dNY-k"},
 {store:"Petco",name:"Petco Justo Sierra",city:"Mexicali",state:"Baja California",address:"Boulevard Benito Juárez 1400, Jardines del Valle, 21270 Mexicali, Baja California, México",source:"https://hospitalveterinariomg.com/contacto/"}
];
export function mapsSearch({city,state,store="",category="alimento para perros"}){if(!clean(city)||!clean(state))throw Error("Indica estado y ciudad.");return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([clean(store)||clean(category),clean(city),clean(state),"México"].join(", "));}
export function branchMap(branch,directions=false){if(!clean(branch?.name)||!clean(branch?.address))throw Error("Sucursal sin dirección.");const q=encodeURIComponent(branch.name+", "+branch.address),id=clean(branch.placeId);return directions?"https://www.google.com/maps/dir/?api=1&destination="+q+(id?"&destination_place_id="+encodeURIComponent(id):""):"https://www.google.com/maps/search/?api=1&query="+q+(id?"&query_place_id="+encodeURIComponent(id):"");}
export function localBranches(store,city,state){const seller=norm(store);return verifiedBranches.filter(v=>[norm(v.store),norm(v.store)+"mexico",norm(v.store)+"mx",norm(v.store)+"commx"].includes(seller)&&norm(v.city)===norm(city)&&norm(v.state)===norm(state));}
export function mountStores(){
 const $=id=>document.getElementById(id),city=$("storeCity"),state=$("storeState"),kind=$("storeKind"),link=$("storeMapLink"),selected=$("selectedStoreLink"),notice=$("storeLocationNotice"),results=$("storeBranches");
 if(!city||!state||!results)return ()=>{};
 let offer=null,version=0;const append=(parent,tag,value)=>{const el=document.createElement(tag);el.textContent=value;parent.append(el);return el;};
 const location=()=>({city:city.value.trim(),state:state.value});
 function fromProfile(){const p=document.getElementById("profile")?.elements;if(p?.country.value==="mx"&&p.city.value.trim()&&[...state.options].some(o=>norm(o.value)===norm(p.state.value))){state.value=[...state.options].find(o=>norm(o.value)===norm(p.state.value)).value;city.value=p.city.value.trim();}}
 function draw(branches){results.replaceChildren();for(const branch of branches){const card=append(results,"article","");card.className="store-branch";append(card,"strong",branch.name);append(card,"p",branch.address);const actions=append(card,"div","");actions.className="actions";for(const [label,dir] of [["Ver local en Maps",false],["Cómo llegar",true]]){const x=append(actions,"a",label);x.className="secondary";x.href=branchMap(branch,dir);x.target="_blank";x.rel="noopener noreferrer";}}}
 function refresh(){version++;const loc=location();try{link.href=mapsSearch({...loc,category:kind.value});link.hidden=false;notice.textContent=offer?"Sucursales del vendedor de "+offer.title+". Confirma existencias antes de acudir.":"Busca establecimientos de la ciudad.";}catch{link.hidden=true;notice.textContent="Indica estado y ciudad."; }
 selected.hidden=true;draw([]);if(offer?.store&&!link.hidden){selected.href=mapsSearch({...loc,store:offer.store});selected.textContent="Buscar más sucursales de "+offer.store;selected.hidden=false;draw(localBranches(offer.store,loc.city,loc.state));}}
 city.addEventListener("input",refresh);state.addEventListener("change",refresh);kind.addEventListener("change",refresh);refresh();
 return (o,open=false)=>{offer=o;if(open){fromProfile();const details=results.closest("details");if(details)details.open=true;}refresh();if(open)results.closest("details")?.scrollIntoView({block:"start",behavior:"smooth"});};
}
