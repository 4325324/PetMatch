import {loadCatalog} from "../js/api.mjs?v=5";
import {evaluate,rank} from "../js/engine.mjs?v=5";
const base={home:"apartment",activity:2,minutes:30,experience:"beginner",kids:false,dogs:false,size:"small",noise:"low",grooming:"low"};
const profiles=[
 ["Departamento, primer perro",base],
 ["Casa, dueño activo",{...base,home:"house",activity:5,minutes:150,experience:"experienced",size:"any",noise:"any",grooming:"any"}],
 ["Familia con niños y perros",{...base,home:"house",activity:3,minutes:90,kids:true,dogs:true,size:"any",noise:"any",grooming:"any"}],
 ["Sin tiempo para ejercicio",{...base,minutes:0,size:"any"}],
 ["Más tiempo de ejercicio",{...base,minutes:120}]
];
const out=document.getElementById("results"),status=document.getElementById("status"),btn=document.getElementById("run");
function line(t,cls=""){const p=document.createElement("p");p.className=cls;p.textContent=t;out.append(p)}
function assert(v,t){if(!v)throw Error(t);line("OK · "+t,"ok")}
async function run(){
 btn.disabled=true;out.replaceChildren();status.textContent="Consultando datos reales...";
 try{
 const {breeds}=await loadCatalog();status.textContent="Catálogo descargado: "+breeds.length+" razas";
 assert(breeds.length>0,"Catálogo no vacío y paginación comprobada");
 const traits=["exercise_minutes","energy","apartment_friendly","trainability","good_with_children","good_with_dogs","barking","grooming"];
 for(const k of traits){const n=breeds.filter(b=>typeof b.traits[k]==="number"&&Number.isFinite(b.traits[k])&&(k==="exercise_minutes"?b.traits[k]>0:b.traits[k]>=1&&b.traits[k]<=5)).length;line(k+": "+n+"/"+breeds.length+" registros utilizables")}
 const outputs=profiles.map(([name,p])=>({name,p,rows:rank(p,breeds)}));
 for(const {name,rows} of outputs){assert(rows.length===breeds.length&&rows.every(r=>r.score===null||Number.isFinite(r.score)&&r.score>=0&&r.score<=100),name+": resultados válidos");line("Primeras tres: "+rows.slice(0,3).map(r=>r.breed.name+" ("+(r.score??"sin datos")+"% · "+r.status+")").join("; "));line("Compatibles: "+rows.filter(r=>r.status==="Compatible").length)}
 assert(outputs[3].rows.every(r=>r.status!=="Compatible"),"Sin tiempo para ejercicio no se declara compatibilidad plena");
 assert(breeds.every(b=>{const x=evaluate(base,b),y=evaluate({...base,minutes:120},b);return x.score===null||y.score===null||y.score>=x.score}),"Aumentar tiempo no disminuye afinidad");
 assert(breeds.some(b=>{const x=evaluate(base,b),y=evaluate(profiles[1][1],b);return x.score!==y.score||x.status!==y.status}),"Perfiles distintos producen resultados distintos");
 line("Validación de coherencia completada. No equivale a una certificación veterinaria ni sustituye la prueba visual de los cinco apartados.","ok");
 }catch(e){status.textContent="No se completó la validación";line(e.message,"bad")}finally{btn.disabled=false}
}
btn.onclick=run;
