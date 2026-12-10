// Quality gate: complete evidence for every active criterion, not a guarantee of fit.
export function partitionCoverage(ranked){
 const complete=[],pending=[];
 for(const row of ranked){
  if(row.facts.length&&row.facts.every(f=>f.value!==null&&typeof f.value==="number"&&Number.isFinite(f.value)))complete.push(row);
  else pending.push(row);
 }
 return {complete,pending};
}
export function coverageGaps(rows){
 const map=new Map();
 for(const row of rows)for(const f of row.facts)if(f.value===null){
  const item=map.get(f.id)||{id:f.id,label:f.label,count:0};item.count++;map.set(f.id,item);
 }
 return [...map.values()].sort((a,b)=>b.count-a.count||a.id.localeCompare(b.id));
}

// Audit the actual fields independently of user preferences; completeness is not external verification.
export function auditBreed(b){
 const t=b.traits||{},number=x=>typeof x==="number"&&Number.isFinite(x),rating=x=>number(x)&&x>=1&&x<=5;
 const range=x=>number(x?.min)&&number(x?.max)&&x.min>0&&x.max>=x.min;
 const tags=Array.isArray(t.temperament)?t.temperament.filter(x=>typeof x==="string"&&x.trim()):[];
 const core=[["Ejercicio diario",number(t.exercise_minutes)&&t.exercise_minutes>0],["Tamaño",["small","medium","large"].includes(b.size)],
 ...[["energy","Energía"],["apartment_friendly","Departamento"],["trainability","Entrenamiento"],["good_with_children","Niños"],["good_with_dogs","Otros perros"],["barking","Ladridos"],["grooming","Aseo"],["shedding","Caída de pelo"],["drooling","Babeo"],["good_with_strangers","Visitas"]].map(([k,l])=>[l,rating(t[k])])];
 const extra=[["Temperamento",tags.length>0],["Tendencia al juego",rating(t.playfulness)||tags.some(x=>["playful","fun-loving","lively","spirited"].includes(x.trim().toLowerCase()))],["Esperanza de vida",range(b.life)],["Peso macho",range(b.weight)],["Peso hembra",range(b.weightFemale)],["Altura macho",range(b.height)],["Altura hembra",range(b.heightFemale)],["Descripción",typeof b.description==="string"&&!!b.description.trim()],["Origen",typeof b.origin==="string"&&!!b.origin.trim()],["Foto con atribución",Array.isArray(b.images)&&b.images.some(i=>typeof (i?.medium||i?.url||i?.thumb)==="string"&&!!i?.attribution?.author&&!!i?.attribution?.license)],["Referencias publicadas",Array.isArray(b.sources)&&b.sources.some(x=>typeof x?.url==="string"&&x.url.startsWith("https://"))]];
 const fields=[...core,...extra],missing=fields.filter(x=>!x[1]).map(x=>x[0]);
 return {name:b.name,coreComplete:core.every(x=>x[1]),richComplete:!missing.length,known:fields.length-missing.length,total:fields.length,missing};
}

// Explicit size is a selection constraint, not merely a score bonus.
// Keep excluded breeds in the catalog and allow independent comparisons.
export function selectRecommendations(profile,ranked){
 const {complete,pending}=partitionCoverage(ranked);
 const matchesSize=row=>profile.size==="any"||row.breed.size===profile.size;
 const provisional=pending.filter(row=>matchesSize(row)&&row.status==="Compatibilidad moderada"&&row.coverage>=0.8&&!row.facts.some(f=>f.critical&&f.value===null));
 const ids=new Set(provisional.map(r=>r.breed.id));
 return {eligible:ranked.filter(row=>matchesSize(row)&&(complete.includes(row)||ids.has(row.breed.id))),provisional,pending:pending.filter(row=>matchesSize(row)&&!ids.has(row.breed.id)),excludedSize:ranked.filter(row=>!matchesSize(row))};
}
