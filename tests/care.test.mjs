import assert from "node:assert/strict";
import {breedNeeds,classifyOffer,careNotes,carePlan} from "../js/care.mjs";
const dog=size=>({id:"fixture-"+size,name:"Raza de prueba",size,traits:{exercise_minutes:45,grooming:4},weight:{min:5,max:8}});
const offer=title=>({title});
const cases=[
 ["descripción completa etapa y tamaño",()=>classifyOffer({title:"Alimento para perros",description:"Para perros adultos razas pequeñas"},dog("small"),"adult").status==="candidate"],
 ["descripción contradictoria",()=>classifyOffer({title:"Alimento para perros adultos razas pequeñas",description:"Para perros adultos razas grandes"},dog("small"),"adult").status==="unknown"],
 ["título incompatible no se rescata por descripción",()=>classifyOffer({title:"Alimento para perros adultos razas grandes",description:"Para perros adultos razas pequeñas"},dog("small"),"adult").status==="excluded"],
 ["pequeño adulto",()=>classifyOffer(offer("Croquetas para perros adultos razas pequeñas"),dog("small"),"adult").status==="candidate"],
 ["mediano cachorro",()=>classifyOffer(offer("Alimento para perros cachorros razas medianas"),dog("medium"),"puppy").status==="candidate"],
 ["grande sénior",()=>classifyOffer(offer("Alimento para perros sénior razas grandes"),dog("large"),"senior").status==="candidate"],
 ["tamaño incorrecto",()=>classifyOffer(offer("Croquetas para perros adultos razas pequeñas"),dog("large"),"adult").status==="excluded"],
 ["etapa incorrecta",()=>classifyOffer(offer("Croquetas para perros cachorros razas grandes"),dog("large"),"adult").status==="excluded"],
 ["producto sin tamaño",()=>classifyOffer(offer("Croquetas para perros adultos"),dog("medium"),"adult").status==="unknown"],
 ["raza sin datos",()=>classifyOffer(offer("Croquetas para perros adultos razas pequeñas"),dog(null),"adult").status==="unknown"],
 ["etapa ausente",()=>classifyOffer(offer("Croquetas para perros adultos razas pequeñas"),dog("small"),"").status==="unknown"],
 ["alimento gatos",()=>classifyOffer(offer("Alimento para gatos adultos"),dog("small"),"adult").status==="other"],
 ["accesorio",()=>classifyOffer(offer("Collar para perros razas pequeñas"),dog("small"),"adult").status==="other"],
 ["premios",()=>classifyOffer(offer("Alimento premios para perros adultos razas pequeñas"),dog("small"),"adult").status==="other"],
 ["dieta especial",()=>classifyOffer(offer("Alimento renal para perros adultos razas pequeñas"),dog("small"),"adult").status==="unknown"],
 ["todas las razas y etapas",()=>classifyOffer(offer("Alimento para perros todas las razas todas las etapas"),dog("large"),"senior").status==="candidate"],
 ["peso y ejercicio",()=>breedNeeds(dog("small"),"adult").weightMale==="5–8 kg"&&breedNeeds(dog("small"),"adult").exercise===45],
 ["datos faltantes no se inventan",()=>breedNeeds({traits:{}},"adult").exercise===null],
 ["plan usa aseo real",()=>careNotes(dog("small"),"adult").some(x=>x.includes("4/5"))],
 ["plan no presupone peso",()=>!careNotes({traits:{}},"adult").some(x=>x.includes("kg"))],
 ["Pug: calor y pliegues",()=>carePlan({...dog("small"),name:"Pug"},"adult").some(x=>x.title==="Respiración y calor")&&carePlan({...dog("small"),name:"Pug"},"adult").some(x=>x.title==="Pliegues y ojos")],
 ["Gran Danés cachorro: crecimiento y digestión",()=>carePlan({...dog("large"),name:"Great Dane",weight:{min:45,max:70}},"puppy").some(x=>x.advice.includes("calcio"))&&carePlan({...dog("large"),name:"Great Dane",weight:{min:45,max:70}},"puppy").some(x=>x.title==="Prevención de urgencias digestivas")],
 ["datos ausentes no disparan consejos específicos",()=>!carePlan({name:"Desconocida",traits:{}},"adult").some(x=>x.title==="Respiración y calor"||x.title==="Pelaje e higiene")],
 ["cualquier ID de raza",()=>Array.from({length:500},(_,i)=>({...dog(["small","medium","large",null][i%4]),id:String(i),name:"Fixture "+i})).every(b=>careNotes(b,"adult").length>0)]
];
for(const [name,fn] of cases)assert.ok(fn(),name);
console.log(cases.length+" pruebas de relación raza-producto superadas; fixtures sintéticos.");
