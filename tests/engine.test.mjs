import {evaluate,normalize,rank} from "../js/engine.mjs";
import assert from "node:assert/strict";
const p={"minutes":60,"activity":3,"home":"apartment","experience":"beginner","kids":true,"dogs":true,"size":"small","noise":"low","grooming":"low"};
const b={"id":"fixture","name":"Prueba sintética","size":"small","traits":{"exercise_minutes":30,"energy":3,"apartment_friendly":5,"trainability":5,"good_with_children":5,"good_with_dogs":5,"barking":1,"grooming":1}};
const change=x=>({...b,traits:{...b.traits,...x}});
const tests=[
["perfil compatible",()=>evaluate(p,b).status==="Compatible"],
["puntuación completa",()=>evaluate(p,b).score===100],
["ejercicio insuficiente",()=>evaluate({...p,minutes:15},b).status==="Requiere ajustes"],
["déficit visible",()=>evaluate({...p,minutes:15},b).facts[0].detail.includes("15 min")],
["niños advertencia",()=>evaluate(p,change({good_with_children:1})).status==="Requiere ajustes"],
["otros perros advertencia",()=>evaluate(p,change({good_with_dogs:1})).status==="Requiere ajustes"],
["dato crítico ausente",()=>evaluate(p,change({exercise_minutes:null})).status==="Datos insuficientes"],
["rating nulo no es cero",()=>evaluate(p,change({barking:null})).facts.find(f=>f.id==="R08").value===null],
["rating inválido",()=>evaluate(p,change({barking:6})).facts.find(f=>f.id==="R08").value===null],
["sin datos",()=>evaluate(p,{...b,size:null,traits:{}}).score===null],
["sin datos estado",()=>evaluate(p,{...b,size:null,traits:{}}).status==="Datos insuficientes"],
["casa elimina regla departamento",()=>!evaluate({...p,home:"house"},b).facts.some(f=>f.id==="R03")],
["sin niños elimina regla",()=>!evaluate({...p,kids:false},b).facts.some(f=>f.id==="R05")],
["sin perros elimina regla",()=>!evaluate({...p,dogs:false},b).facts.some(f=>f.id==="R06")],
["tamaño penaliza",()=>evaluate({...p,size:"large"},b).score<100],
["ladridos penalizan",()=>evaluate(p,change({barking:5})).score<100],
["aseo penaliza",()=>evaluate(p,change({grooming:5})).score<100],
["orden favorece compatible",()=>rank(p,[change({exercise_minutes:180}),b])[0].score===100],
["normalización correcta",()=>normalize({id:"a",attributes:{name:"Prueba",male_weight:{max:8}}}).size==="small"],
["normalización inválida",()=>normalize({attributes:{name:"Prueba"}})===null],
["conclusión trazable",()=>evaluate(p,b).rules.at(-1).id==="R12"],
["cobertura baja",()=>evaluate(p,{...b,traits:{exercise_minutes:30}}).coverage<0.8]
];
tests.push(["déficit pequeño de ejercicio requiere ajustes",()=>evaluate({...p,minutes:25},b).status==="Requiere ajustes"]);
tests.push(
["ejercicio parcial no se muestra como coincidencia",()=>evaluate({...p,minutes:25},b).facts[0].status==="partial"],
["departamento poco adecuado impide recomendación firme",()=>evaluate(p,change({apartment_friendly:1})).status==="Requiere ajustes"],
["entrenamiento difícil para principiante requiere ajustes",()=>evaluate(p,change({trainability:2})).status==="Requiere ajustes"],
["niños 4 de 5 no activa incompatibilidad crítica",()=>evaluate(p,change({good_with_children:4})).status==="Compatible"],
["vivienda sin datos críticos",()=>evaluate(p,change({apartment_friendly:null})).status==="Datos insuficientes"],
["preferencia tamaño opuesta impide dictamen compatible",()=>evaluate({...p,size:"large"},b).status!=="Compatible"],
["perfil negativo rechazado",()=>{try{evaluate({...p,minutes:-5},b);return false}catch{return true}}],
["actividad fuera de escala rechazada",()=>{try{evaluate({...p,activity:8},b);return false}catch{return true}}],
["tamaño inválido se trata como desconocido",()=>evaluate(p,{...b,size:"x"}).facts.find(f=>f.id==="R07").value===null],
["normalización filtra elementos nulos",()=>normalize({id:"a",attributes:{name:" A ",images:[null,{}],sources:[null,{}],other_names:[null,"Alias"],traits:[]}}).images.length===1],
["ejercicio 0 minutos no es dato ausente del usuario",()=>evaluate({...p,minutes:0},b).facts[0].value===0],
["tiempo adicional no reduce afinidad",()=>{let prev=-1;for(let i=0;i<=180;i+=5){let v=evaluate({...p,minutes:i},b).score;if(v<prev)return false;prev=v}return true}],
["resultados acotados para combinaciones",()=>{for(let a=1;a<=5;a++)for(let m=0;m<=180;m+=15){let r=evaluate({...p,activity:a,minutes:m},b);if(r.score<0||r.score>100||r.coverage<0||r.coverage>1)return false}return true}]
);
for(const [name,fn] of tests){assert.ok(fn(),name);console.log("OK",name)}
console.log(tests.length+" pruebas superadas; fixtures sintéticos, no validación veterinaria.");
