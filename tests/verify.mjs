import {loadCatalog} from "../js/api.mjs?v=7";
import {evaluate,rank} from "../js/engine.mjs?v=9";
import {breedNeeds,careNotes,classifyOffer} from "../js/care.mjs?v=2";
import {buildFoodQuery,matchingOffers,budget} from "../js/budget.mjs?v=7";
import {mapsSearch} from "../js/stores.mjs?v=1";
const base={home:"apartment",activity:2,minutes:30,experience:"beginner",kids:false,dogs:false,size:"small",noise:"low",grooming:"low"};
const profiles=[
 ["Departamento, primer perro",base],
 ["Casa, dueño activo",{...base,home:"house",activity:5,minutes:150,experience:"experienced",size:"any",noise:"any",grooming:"any"}],
 ["Familia con niños y perros",{...base,home:"house",activity:3,minutes:90,kids:true,dogs:true,size:"any",noise:"any",grooming:"any"}],
 ["Sin tiempo para ejercicio",{...base,minutes:0,size:"any"}],
 ["Más tiempo de ejercicio",{...base,minutes:120}],
 ["Preferencias completas",{...base,companion:"social",shedding:"low",drooling:"low",visitors:"often",training:"daily",climate:"hot",alone:"2to4"}]
];
const out=document.getElementById("results"),status=document.getElementById("status"),btn=document.getElementById("run");
function line(t,cls=""){const p=document.createElement("p");p.className=cls;p.textContent=t;out.append(p)}
function assert(v,t){if(!v)throw Error(t);line("OK · "+t,"ok")}
async function run(){
 btn.disabled=true;out.replaceChildren();status.textContent="Consultando datos reales...";
 try{
 const {breeds}=await loadCatalog();status.textContent="Catálogo descargado: "+breeds.length+" razas";
 assert(breeds.length>0,"Catálogo no vacío y paginación comprobada");
 const traits=["exercise_minutes","energy","apartment_friendly","trainability","good_with_children","good_with_dogs","barking","grooming","shedding","drooling","good_with_strangers"];
 for(const k of traits){const n=breeds.filter(b=>typeof b.traits[k]==="number"&&Number.isFinite(b.traits[k])&&(k==="exercise_minutes"?b.traits[k]>0:b.traits[k]>=1&&b.traits[k]<=5)).length;line(k+": "+n+"/"+breeds.length+" registros utilizables")}
 const validRange=x=>Number.isFinite(x?.min)&&Number.isFinite(x?.max)&&x.min>0&&x.max>=x.min;
 const checks=[...traits.map(k=>[k,b=>Number.isFinite(b.traits[k])&&(k==="exercise_minutes"?b.traits[k]>0:b.traits[k]>=1&&b.traits[k]<=5)]),["temperament",b=>Array.isArray(b.traits.temperament)&&b.traits.temperament.some(t=>typeof t==="string"&&t.trim())],...["life","weight","weightFemale","height","heightFemale"].map(k=>[k,b=>validRange(b[k])]),["sources",b=>b.sources.some(s=>typeof s?.url==="string"&&s.url.startsWith("https://"))]];
 let complete=0;for(const b of breeds){const absent=checks.filter(([,test])=>!test(b)).map(([k])=>k);if(!absent.length)complete++;else line(b.name+" — campos pendientes: "+absent.join(", "),"bad")}
 line("Registros con todos los campos auditados: "+complete+"/"+breeds.length+". La presencia de un dato no certifica su exactitud veterinaria.");
 const outputs=profiles.map(([name,p])=>({name,p,rows:rank(p,breeds)}));
 for(const {name,rows} of outputs){assert(rows.length===breeds.length&&rows.every(r=>r.score===null||Number.isFinite(r.score)&&r.score>=0&&r.score<=100),name+": resultados válidos");line("Primeras tres: "+rows.slice(0,3).map(r=>r.breed.name+" ("+(r.score??"sin datos")+"% · "+r.status+")").join("; "));line("Compatibles: "+rows.filter(r=>r.status==="Compatible").length)}
 assert(outputs.every(x=>x.rows.every(r=>r.status!=="Compatible"||r.facts.every(f=>f.value!==null))),"Ninguna compatibilidad plena con evidencia activa ausente");
 assert(outputs.every(x=>x.rows.every(r=>r.score===null||r.scoreMin<=r.score&&r.score<=r.scoreMax)),"Intervalos coherentes con datos conocidos");
 assert(outputs[3].rows.every(r=>r.status!=="Compatible"),"Sin tiempo para ejercicio no se declara compatibilidad plena");
 assert(breeds.every(b=>{const x=evaluate(base,b),y=evaluate({...base,minutes:120},b);return x.score===null||y.score===null||y.score>=x.score}),"Aumentar tiempo no disminuye afinidad");
 assert(breeds.some(b=>{const x=evaluate(base,b),y=evaluate(profiles[1][1],b);return x.score!==y.score||x.status!==y.status}),"Perfiles distintos producen resultados distintos");
 const stages=["puppy","adult","senior"];
 const checked=breeds.flatMap(b=>stages.map(stage=>({b,stage,n:breedNeeds(b,stage),q:buildFoodQuery(b,stage),notes:careNotes(b,stage)})));
 assert(checked.length===breeds.length*3&&checked.every(x=>x.q.length>0&&x.notes.length>0&&x.n.stage===x.stage),"Cuidados y consultas generados para las tres etapas de todas las razas ("+checked.length+" combinaciones)");
 const fixture={title:"Croquetas para perros adultos todas las razas",store:"Tienda de prueba",price:500,kg:10,currency:"MXN",source:"Simulación",checked_at:new Date().toISOString()};
 assert(breeds.every(b=>classifyOffer(fixture,b,"puppy").status==="excluded"),"No se ofrecen alimentos de adulto a cachorros; producto sintético");
 assert(breeds.every(b=>matchingOffers({offers:[fixture]},b,"adult").length===1),"Todas las razas pueden recibir una oferta de adulto de tamaño general; producto sintético");
 assert(budget({limit:1500,grams:300,kg:10,price:500,vet:300,groom:150,other:100}).total===1000,"Presupuesto calculado con datos de prueba");
 assert(decodeURIComponent(mapsSearch({city:"Mexicali",state:"Baja California",store:"Walmart"})).includes("Walmart, Mexicali, Baja California, México"),"Búsqueda de sucursales en México");
 line("Consulta de precios reales: requiere clave SerpApi y una búsqueda explícita desde Costos y cuidados; esta página no consume cuota ni verifica inventario.");
 line("Validación de coherencia completada. No equivale a una certificación veterinaria ni sustituye la prueba visual de los cinco apartados.","ok");
 }catch(e){status.textContent="No se completó la validación";line(e.message,"bad")}finally{btn.disabled=false}
}
btn.onclick=run;
