import {evaluate,rank} from "../js/engine.mjs";
import {partitionCoverage,auditBreed} from "../js/coverage-gate.mjs";
import {classifyOffer} from "../js/care.mjs";
import {buildFoodQuery,matchingOffers,budget} from "../js/budget.mjs";
import {assessListing,adoptionAssessment} from "../js/listing-filters.mjs";
import {climateFlags} from "../js/climate.mjs";
const base={home:"apartment",activity:2,minutes:45,experience:"beginner",kids:false,dogs:false,size:"small",noise:"low",grooming:"low",companion:"any",shedding:"any",drooling:"any",visitors:"any",training:"daily",alone:"under2",climate:"unknown"};
const fixture=(id,size,t)=>({id,name:id,size,traits:t,aliases:[],sources:[],images:[]});
const calm=fixture("A · tranquilo","small",{exercise_minutes:30,energy:2,apartment_friendly:5,trainability:5,good_with_children:5,good_with_dogs:5,barking:1,grooming:1,shedding:1,drooling:1,good_with_strangers:5,playfulness:2,temperament:["calm","friendly"]});
const active=fixture("B · activo","large",{exercise_minutes:120,energy:5,apartment_friendly:1,trainability:3,good_with_children:3,good_with_dogs:2,barking:4,grooming:4,shedding:5,drooling:4,good_with_strangers:2,playfulness:5,temperament:["playful","independent"]});
const unknown=fixture("C · datos incompletos","small",{energy:2});
export function runSystemAudit(realBreeds=[]){
 let assertions=0;const failed=[],scenarios=[];
 const ck=(ok,label)=>{assertions++;if(!ok&&failed.length<50)failed.push(label)};
 const f=(p,b,id)=>evaluate(p,b).facts.find(x=>x.id===id);
 const choose=(label,p,expected)=>{const rows=partitionCoverage(rank(p,[calm,active,unknown])).complete;const first=rows[0];ck(first?.breed.id===expected,label);scenarios.push({label,result:first?.breed.name,score:first?.score,status:first?.status});};
 choose("Departamento, poco ejercicio y primer perro",base,calm.id);
 choose("Casa, dueño muy activo, tamaño grande y juego",{...base,home:"house",activity:5,minutes:150,experience:"experienced",size:"large",noise:"any",grooming:"any",companion:"playful"},active.id);
 ck(evaluate({...base,minutes:0},calm).status==="Requiere ajustes","Cero ejercicio");
 ck(evaluate({...base,minutes:15},calm).status==="Requiere ajustes","Medio ejercicio exige ajustes");
 for(const [id,change,b,want] of [
 ["R01",{minutes:15},calm,"partial"],["R02",{activity:5},calm,"mismatch"],["R03",{},active,"mismatch"],["R04",{},active,"partial"],["R05",{kids:true},active,"partial"],["R06",{dogs:true},active,"mismatch"],["R07",{size:"large"},calm,"mismatch"],["R08",{},active,"mismatch"],["R09",{},active,"mismatch"],["R13",{companion:"calm"},calm,"match"],["R13",{companion:"independent"},calm,"unknown"],["R13",{companion:"playful"},active,"match"],["R17",{shedding:"low"},active,"mismatch"],["R18",{drooling:"low"},active,"mismatch"],["R19",{visitors:"often"},active,"mismatch"]])ck(f({...base,...change},b,id)?.status===want,"Regla "+id+" espera "+want);
 for(const [change,id] of [[{alone:"over8"},"R14"],[{climate:"hot"},"R15"],[{training:"little"},"R16"],[{localHeat:true},"R20"],[{localFreeze:true},"R21"]])ck(evaluate({...base,...change},calm).rules.some(x=>x.id===id),"Orientación "+id);
 ck(climateFlags(null,{temperature:40}).localHeat,"Calor detectado");
 ck(!climateFlags(null,{temperature:null}).localFreeze,"Dato nulo no es helada");
 ck(partitionCoverage(rank(base,[unknown])).complete.length===0,"Excluir evidencia insuficiente");
 const input={mode:"sale",country:"mx",state:"Baja California",city:"Mexicali",breed:"Pug"};
 for(const [title,want] of [["Pug en venta Mexicali Baja California","match"],["Pug en adopción Mexicali","exclude"],["Peluche Pug en venta Mexicali","exclude"],["Pug en venta Tijuana Baja California","exclude"],["Pug en venta","uncertain"],["Beagle en venta Mexicali","uncertain"]])ck(assessListing({title},input).level===want,"Búsqueda: "+title);
 ck(assessListing({title:"Pug puppies for sale Los Angeles, CA"},{...input,country:"us",city:"Los Angeles",state:"California"}).level==="match","Venta Los Ángeles");
 ck(adoptionAssessment({especie:"perro",raza:"Pug",refugio:{ciudad:"Mexicali",estado:"Baja California"},convivencia:{ninos:false}},{...input,mode:"catalog",filter:true,kids:true}).level==="exclude","Adopción incompatible con niños");
 const offer={title:"Croquetas para perros adultos razas pequeñas",store:"Prueba",price:500,kg:10,currency:"MXN",source:"Simulación",checked_at:"2026-12-10T00:00:00Z"};
 ck(classifyOffer(offer,calm,"adult").status==="candidate","Alimento adulto pequeño");
 ck(classifyOffer(offer,calm,"puppy").status==="excluded","No alimento adulto para cachorro");
 ck(classifyOffer(offer,active,"adult").status==="excluded","No alimento pequeño para raza grande");
 ck(classifyOffer({...offer,title:"Alimento para perros adultos"},calm,"adult").status==="unknown","Sin tamaño no equivale a coincidencia");
 ck(matchingOffers({offers:[offer]},active,"adult").length===0,"Filtro alimento por tamaño");
 ck(buildFoodQuery(calm,"puppy").includes("cachorros")&&buildFoodQuery(calm,"puppy").includes("razas pequeñas"),"Consulta alimento por etapa y tamaño");
 ck(budget({limit:1500,grams:300,kg:10,price:500,vet:300,groom:150,other:100}).total===1000,"Presupuesto mensual exacto");
 let cases=0;
 for(const home of ["house","apartment"])for(const activity of [1,3,5])for(const minutes of [0,15,60,180])for(const experience of ["beginner","experienced"])for(const kids of [true,false])for(const dogs of [true,false])for(const companion of ["any","calm","playful","social","independent"]){
  const p={...base,home,activity,minutes,experience,kids,dogs,companion};
  const all=rank(p,[calm,active,unknown]),{complete}=partitionCoverage(all);
  for(const row of all){cases++;ck(row.score===null||row.score>=0&&row.score<=100,"Score acotado");ck(row.score===null||row.scoreMin<=row.score&&row.score<=row.scoreMax,"Intervalo");ck(row.status!=="Compatible"||row.coverage===1,"Compatibilidad sin huecos");ck(row.rules.at(-1).id==="R12","Conclusión final");ck(!complete.includes(row)||row.facts.every(f=>f.value!==null),"Filtro de cobertura");}
 }
 const profiles=[["Departamento tranquilo",base],["Dueño activo",{...base,home:"house",activity:5,minutes:150,experience:"experienced",size:"any",noise:"any",grooming:"any"}],["Familia",{...base,home:"house",kids:true,dogs:true,minutes:90,size:"any"}],["Sin tiempo",{...base,minutes:0}],["Todas las preferencias",{...base,kids:true,dogs:true,companion:"playful",shedding:"low",drooling:"low",visitors:"often",climate:"hot"}],["Clima extremo y ausencia",{...base,localHeat:true,localFreeze:true,alone:"over8"}]];
 const real=profiles.map(([label,p])=>{
  const all=rank(p,realBreeds),{complete,pending}=partitionCoverage(all);
  for(const row of all){ck(row.score===null||row.score>=0&&row.score<=100,"Catálogo: puntuación");ck(row.status!=="Compatible"||row.coverage===1,"Catálogo: compatibilidad completa");ck(!complete.includes(row)||row.facts.every(f=>f.value!==null),"Catálogo: sin huecos");if(p.minutes===0)ck(row.status!=="Compatible","Catálogo: sin ejercicio");}
  return {label,complete:complete.length,pending:pending.length,compatible:complete.filter(r=>r.status==="Compatible").length,top:complete.slice(0,3).map(r=>({name:r.breed.name,score:r.score,status:r.status}))};
 });
 const rich=realBreeds.map(auditBreed);
 return {assertions,failed,cases,scenarios,realBreeds:realBreeds.length,real,coreComplete:rich.filter(r=>r.coreComplete).length,richComplete:rich.filter(r=>r.richComplete).length};
}
