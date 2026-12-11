import {evaluate,normalize,rank,validateProfile,profileAdvice} from "../js/engine.mjs";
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

tests.push(
 ["perfil anterior sigue funcionando",()=>evaluate(p,b).score===100],
 ["temperamento explícito coincide",()=>evaluate({...p,companion:"calm"},change({temperament:["Gentle","loyal"]})).facts.find(f=>f.id==="R13").status==="match"],
 ["temperamento ausente no se inventa",()=>evaluate({...p,companion:"calm"},b).facts.find(f=>f.id==="R13").value===null],
 ["rasgo no mencionado no equivale a ausencia",()=>evaluate({...p,companion:"independent"},change({temperament:["playful"]})).facts.find(f=>f.id==="R13").status==="unknown"],
 ["preferencia de temperamento mejora cobertura y orden",()=>rank({...p,companion:"playful"},[{...b,id:"a",name:"A"}, {...change({temperament:["playful"]}),id:"b",name:"B"}])[0].breed.id==="b"],
 ["sin preferencia no añade criterio",()=>!evaluate({...p,companion:"any"},b).facts.some(f=>f.id==="R13")],
 ["soledad genera recomendación",()=>profileAdvice({...p,alone:"over8"}).some(x=>x.id==="R14")],
 ["soledad breve no genera alerta por duración",()=>!profileAdvice({...p,alone:"under2"}).some(x=>x.id==="R14")],
 ["calor genera orientación",()=>profileAdvice({...p,climate:"hot"}).some(x=>x.id==="R15")],
 ["frío genera orientación",()=>profileAdvice({...p,climate:"cold"}).some(x=>x.id==="R15")],
 ["clima y soledad no inventan afinidad",()=>evaluate({...p,climate:"hot",alone:"over8"},b).score===evaluate(p,b).score],
 ["poco entrenamiento exige facilidad también con experiencia",()=>evaluate({...p,experience:"experienced",training:"little"},change({trainability:1})).status==="Requiere ajustes"],
 ["entrenamiento limitado genera consejo",()=>profileAdvice({...p,training:"little"}).some(x=>x.id==="R16")],
 ["reglas nuevas trazables con fuente",()=>evaluate({...p,climate:"hot"},b).rules.some(x=>x.id==="R15"&&x.source.startsWith("https://"))],
 ["rechazar respuestas inválidas",()=>{try{validateProfile({...p,companion:"invalid"});return false}catch{return true}}],
 ["conclusión permanece al final",()=>evaluate({...p,climate:"hot",training:"little"},b).rules.at(-1).id==="R12"]
);


tests.push(
 ["pelo escaso coincide",()=>evaluate({...p,shedding:"low"},change({shedding:1})).facts.find(f=>f.id==="R17").status==="match"],
 ["pelo abundante penaliza",()=>evaluate({...p,shedding:"low"},change({shedding:5})).score<100],
 ["babeo escaso coincide",()=>evaluate({...p,drooling:"low"},change({drooling:1})).facts.find(f=>f.id==="R18").status==="match"],
 ["babeo desconocido no se inventa",()=>evaluate({...p,drooling:"low"},b).facts.find(f=>f.id==="R18").value===null],
 ["visitas frecuentes favorecen sociabilidad",()=>evaluate({...p,visitors:"often"},change({good_with_strangers:5})).facts.find(f=>f.id==="R19").status==="match"],
 ["visitas y baja sociabilidad penalizan",()=>evaluate({...p,visitors:"often"},change({good_with_strangers:1})).score<100],
 ["preferencias neutras conservan puntaje",()=>evaluate({...p,shedding:"any",drooling:"any",visitors:"any"},b).score===100],
 ["orden cambia por caída de pelo",()=>rank({...p,shedding:"low"},[{...change({shedding:5}),id:"a"},{...change({shedding:1}),id:"b"}])[0].breed.id==="b"],
 ["preferencias inválidas rechazadas",()=>{try{validateProfile({...p,shedding:"invalid"});return false}catch{return true}}],
 ["altura se conserva",()=>normalize({id:"a",attributes:{name:"A",male_height:{min:20,max:25},female_height:{min:18,max:22}}}).height.max===25],
 ["dato ausente bloquea compatible pleno",()=>evaluate(p,change({barking:null})).status!=="Compatible"],
 ["intervalo contiene puntuación conocida",()=>{const r=evaluate(p,change({barking:null}));return r.scoreMin<r.score&&r.score<=r.scoreMax}],
 ["intervalo exacto con cobertura plena",()=>{const r=evaluate(p,b);return r.scoreMin===r.score&&r.scoreMax===r.score}],
 ["ausencia total no se presenta como dato",()=>{const r=evaluate(p,{...b,size:null,traits:{}});return r.score===null&&r.scoreMin===0&&r.scoreMax===100}]
);

tests.push(
 ["una necesidad crítica limita una media alta",()=>{const r=evaluate({...p,minutes:45},change({exercise_minutes:60}));return r.baseScore>80&&r.score===75&&r.scoreCap===75&&r.adjustment===r.baseScore-75&&r.status==="Requiere ajustes"}],
 ["un déficit leve nunca se presenta como afinidad alta",()=>{const r=evaluate({...p,minutes:29},b);return r.score<=79&&r.status==="Requiere ajustes"}],
 ["no hay ajuste adicional si todas las necesidades se cubren",()=>{const r=evaluate(p,b);return r.score===r.baseScore&&r.adjustment===0}],
 ["cero ejercicio impide compensar con preferencias",()=>evaluate({...p,minutes:0},b).score===0],
 ["la necesidad crítica más afectada fija el límite",()=>evaluate(p,change({apartment_friendly:3,good_with_children:2})).score===33],
 ["explicación del ajuste trazable",()=>evaluate({...p,minutes:15},b).rules.some(r=>r.id==="R25"&&r.conclusion.includes("afinidad final"))],
 ["intervalo de afinidad ajustado coherente",()=>{const r=evaluate({...p,minutes:15},change({barking:null}));return r.scoreMin<=r.score&&r.score<=r.scoreMax&&r.scoreMax<=50}],
 ["una coincidencia firme supera un promedio alto con necesidad incumplida",()=>{const rows=rank({...p,minutes:45},[{...change({exercise_minutes:60}),id:"needs"},{...change({energy:2,barking:2}),id:"fit"}]);return rows[0].breed.id==="fit"&&rows[0].score>rows[1].score}]
);

const housing=(home,indoorSpace,outdoorSpace)=>({...p,home,indoorSpace,outdoorSpace});
const housingFact=(profile,breed)=>evaluate(profile,breed).facts.find(f=>f.id==="R03");
tests.push(
 ["casa pequeña activa criterio esencial de vivienda",()=>housingFact(housing("house","small","none"),b).critical===true],
 ["casa pequeña y departamento pequeño tienen el mismo peso",()=>housingFact(housing("house","small","large"),b).weight===housingFact(housing("apartment","small","none"),b).weight],
 ["departamento amplio no impone límite crítico por vivienda",()=>{const r=evaluate(housing("apartment","large","none"),change({apartment_friendly:2}));return !r.criticalNeeds.includes("Vivienda")&&r.scoreCap===100}],
 ["casa amplia no activa criterio de espacio reducido",()=>!housingFact(housing("house","large","none"),b)],
 ["exterior privado seguro reduce peso en espacio moderado",()=>housingFact(housing("house","medium","large"),b).weight<housingFact(housing("house","medium","none"),b).weight],
 ["exterior comunitario no equivale a patio privado",()=>housingFact(housing("apartment","medium","shared"),b).weight===housingFact(housing("apartment","medium","none"),b).weight],
 ["jardín no sustituye ejercicio",()=>evaluate({...housing("house","large","large"),minutes:0},b).score===0],
 ["espacio reducido con dato ausente conserva incertidumbre",()=>housingFact(housing("house","small","none"),change({apartment_friendly:null})).value===null],
 ["rechaza categorías de espacio inválidas",()=>{try{validateProfile({...p,indoorSpace:"invalid"});return false}catch{return true}}],
 ["rechaza categorías de exterior inválidas",()=>{try{validateProfile({...p,outdoorSpace:"invalid"});return false}catch{return true}}]
);
for(const [name,fn] of tests){assert.ok(fn(),name);console.log("OK",name)}
console.log(tests.length+" pruebas superadas; fixtures sintéticos, no validación veterinaria.");
