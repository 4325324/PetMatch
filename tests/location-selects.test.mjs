import assert from "node:assert/strict";
import {GEOGRAPHY,regionsFor,citiesFor,matchRegion,matchCity,populateStates,populateCities} from "../js/location-selects.mjs";
import {readFileSync} from "node:fs";
assert.equal(Object.keys(GEOGRAPHY).length,1);
assert.equal(regionsFor("mx").length,32);
assert.ok(regionsFor("mx").every(s=>citiesFor("mx",s).length>0));
for(const [state,city] of [["Baja California","Mexicali"],["Baja California","San Felipe"],["Jalisco","Guadalajara"],["Sonora","Hermosillo"],["Ciudad de México","Coyoacán"]])assert.ok(citiesFor("mx",state).includes(city),city);
assert.equal(matchCity("mx","Sonora","Mexicali"),"");
assert.equal(matchRegion("mx","Coahuila de Zaragoza"),"Coahuila");
assert.equal(matchCity("mx","Baja California","mexicali"),"Mexicali");



assert.deepEqual(citiesFor("mx",""),[]);
globalThis.Option=class{constructor(text,value){this.text=text;this.value=value;}};
const select=()=>({value:"",disabled:false,options:[],replaceChildren(...opts){this.options=opts;this.value=opts[0]?.value||"";}});
const state=select(),city=select();
populateStates("mx",state);populateCities("mx",state.value,city);assert.equal(city.disabled,true);
populateStates("mx",state,{value:"Baja California"});populateCities("mx",state.value,city,{value:"Mexicali"});assert.equal(city.disabled,false);assert.equal(city.value,"Mexicali");
populateStates("mx",state,{value:"Sonora"});populateCities("mx",state.value,city);assert.equal(city.value,"");assert.ok(!city.options.some(o=>o.value==="Mexicali"));
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
for(const id of ['name="state"','name="city"','id="storeState"','id="storeCity"','id="facebookCity"','id="facebookState"','id="listingState"'])assert.ok(html.includes("<select "+id),id);
assert.ok(!html.includes('id="breedCare"'));
const app=readFileSync(new URL("../js/app.mjs",import.meta.url),"utf8");assert.ok(app.includes("appendReasonCare(chosen);"));assert.ok(app.includes("carePlan(chosen,detailCareStage)"));
console.log("Geografía, selectores dependientes y ubicación de consejos: OK.");

const expectedCounts={"Aguascalientes":11,"Baja California":7,"Baja California Sur":5,"Campeche":13,"Chiapas":124,"Chihuahua":67,"Ciudad de México":16,"Coahuila":38,"Colima":10,"Durango":39,"Estado de México":125,"Guanajuato":46,"Guerrero":85,"Hidalgo":84,"Jalisco":125,"Michoacán":113,"Morelos":36,"Nayarit":20,"Nuevo León":51,"Oaxaca":570,"Puebla":217,"Querétaro":18,"Quintana Roo":11,"San Luis Potosí":59,"Sinaloa":20,"Sonora":72,"Tabasco":17,"Tamaulipas":43,"Tlaxcala":60,"Veracruz":212,"Yucatán":106,"Zacatecas":58};
for(const [s,count] of Object.entries(expectedCounts))assert.equal(citiesFor("mx",s).length,count,s);
assert.equal(Object.values(expectedCounts).reduce((a,b)=>a+b,0),2478);
assert.deepEqual(citiesFor("mx","Baja California"),["Ensenada","Mexicali","Playas de Rosarito","San Felipe","San Quintín","Tecate","Tijuana"]);
for(const n of ["Ejido Hermosillo","Ciudad Morelos","Vicente Guerrero","Camalú","Valle de Guadalupe"])assert.equal(matchCity("mx","Baja California",n),"");
for(const n of ["San Juan Mixtepec (Distrito 08)","San Juan Mixtepec (Distrito 26)","San Pedro Mixtepec (Distrito 22)","San Pedro Mixtepec (Distrito 26)"])assert.ok(citiesFor("mx","Oaxaca").includes(n));

for(const code of ["us","ca","ar","br","co","es"])assert.deepEqual(regionsFor(code),[]);
for(const m of html.matchAll(/<select[^>]*(?:name="country"|id="listingCountry"|id="foodCountry")[^>]*>[\s\S]*?<\/select>/g))assert.deepEqual([...m[0].matchAll(/<option value="([^"]+)"/g)].map(x=>x[1]),["mx"]);
