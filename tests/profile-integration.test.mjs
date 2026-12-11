import assert from "node:assert/strict";
import {evaluate,rank,sizeClass,sizeMatches,thermalRisk} from "../js/engine.mjs";
import {selectRecommendations} from "../js/coverage-gate.mjs";
import {selectLocality} from "../js/climate.mjs";
const b=(name,size,w,energy,minutes)=>({id:name,name,size,weight:{min:w-1,max:w},traits:{exercise_minutes:minutes,energy,apartment_friendly:5,trainability:4,barking:3,grooming:2}});
const dogs=[b("Chihuahua","small",3,2,30),b("Pug","small",8,2,30),b("Beagle","medium",14,4,60),b("Labrador Retriever","large",36,4,90),b("Great Dane","large",79,3,60)];
const p={home:"house",experience:"experienced",size:"small",noise:"any",grooming:"any",activity:3,minutes:120,kids:false,dogs:false,climate:"hot",livingArea:"inside",cooling:"yes",heating:"yes",alone:"under2",country:"mx",state:"Baja California",city:"Mexicali"};
for(const [i,size] of ["mini","small","medium","large","giant"].entries()){assert.equal(sizeClass(dogs[i]),size);const rows=selectRecommendations({...p,size},rank({...p,size},dogs)).eligible;assert.ok(rows.some(r=>r.breed.id===dogs[i].id));assert.ok(rows.every(r=>sizeMatches(size,r.breed)));}
assert.equal(sizeClass({...dogs[1],name:"Portuguese Podengo"}),null);
for(const dog of dogs){const safe=evaluate(p,dog),unsafe=evaluate({...p,livingArea:"outside",cooling:"no"},dog);assert.ok(safe.score>unsafe.score);assert.equal(unsafe.status,"Requiere ajustes");assert.ok(unsafe.rules.some(r=>r.id==="R22"&&r.source));}
assert.equal(thermalRisk(dogs[1]).heat,"elevated");assert.equal(thermalRisk(dogs[4]).heat,"elevated");
assert.ok(evaluate({...p,climate:"cold",heating:"no"},dogs[4]).facts.some(f=>f.id==="R23"&&f.value===0));
assert.ok(selectRecommendations({...p,size:"large",minutes:0},rank({...p,size:"large",minutes:0},dogs)).eligible.length>=2);
assert.equal(selectLocality({results:[{name:"Mexicali",admin1:"Tamaulipas",country_code:"MX",latitude:1,longitude:2,population:100},{name:"Mexicali",admin1:"Estado de Baja California",country_code:"MX",latitude:32,longitude:-115,population:100000}]},p).latitude,32);
assert.equal(selectLocality({results:[]},p),null);
console.log("Clasificación, alternativas, protección climática y geografía: OK (casos sintéticos).");
