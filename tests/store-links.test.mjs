import assert from "node:assert/strict";
import {localBranches,branchMap,mapsSearch,sellerMap} from "../js/stores.mjs";
const rows=localBranches("Petco México","Mexicali","Baja California");
assert.equal(rows.length,2);
assert.ok(branchMap(rows[0]).includes("query_place_id=ChIJQ0UiNuBx14AR4wa5D1dNY-k"));
assert.ok(branchMap(rows[1],true).includes("1400"));
assert.equal(localBranches("Walmart","Mexicali","Baja California").length,0);
assert.equal(localBranches("Petco","Tijuana","Baja California").length,0);
console.log("Sucursales y enlaces: OK");

for(const store of ["Chedraui","Petco México","AniMALL","Perro Gato y Más","Walmart"]){
 const url=sellerMap(store,{city:"Mexicali",state:"Baja California"});
 assert.equal(decodeURIComponent(url),"https://www.google.com/maps/search/?api=1&query="+store+", Mexicali, Baja California, México");
}
assert.equal(decodeURIComponent(mapsSearch({city:"Mexicali",state:"Baja California",category:"tiendas de alimento para perros"})),"https://www.google.com/maps/search/?api=1&query=tiendas de alimento para perros, Mexicali, Baja California, México");
assert.throws(()=>sellerMap("",{city:"Mexicali",state:"Baja California"}));
assert.ok(decodeURIComponent(sellerMap("Petco",{city:"",state:"Baja California"})).endsWith("Petco, Baja California, México"));
assert.ok(decodeURIComponent(sellerMap("Petlove",{city:"São Paulo",state:"",country:"Brasil"})).endsWith("Petlove, São Paulo, Brasil"));
