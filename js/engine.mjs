// Tallas operativas por peso adulto; large conserva compatibilidad con gigantes.
const sizeLabels={mini:"Mini",small:"Pequeño",medium:"Mediano",large:"Grande",giant:"Gigante"};
const adultMax=b=>Math.max(0,...[b?.weight?.max,b?.weightFemale?.max].filter(x=>Number.isFinite(x)&&x>0));
function sizeClass(b){if(!b||/^portuguese podengo$/i.test(b.name||""))return null;const w=adultMax(b);return w?w<=4?"mini":w<=10?"small":w<=25?"medium":w<=45?"large":"giant":sizeLabels[b.size]?b.size:null;}
function sizeMatches(p,b){const s=sizeClass(b);return p==="any"||s===p||p==="large"&&s==="giant";}
function sizeLabel(b){return sizeLabels[sizeClass(b)]||"Tamaño por confirmar";}
const thermalStudy="https://www.nature.com/articles/s41598-020-66015-8",coldStudy="https://www.vet.cornell.edu/about-us/news/20210129/keeping-your-furry-friends-safe-during-winter-weather";
function thermalRisk(b){
 const name=String(b?.name||"").toLowerCase().trim(),w=adultMax(b),shortNose=/^(pug|french bulldog|english bulldog|bulldog|boston terrier|pekingese|shih tzu|boxer|dogue de bordeaux|cavalier king charles spaniel)$/.test(name),studyBreed=/^(chow chow|greyhound|english springer spaniel|golden retriever)$/.test(name),large=w>50,small=w>0&&w<=4;
 const coat=typeof b?.coat==="string"?b.coat:JSON.stringify(b?.coat||""),short=/short|smooth|hairless|corto|sin pelo/i.test(coat)||/^(pug|great dane|beagle|chihuahua|greyhound|boxer|french bulldog)$/.test(name);
 return {heat:shortNose||studyBreed||large?"elevated":"general",cold:short||small?"elevated":"general",heatReason:[shortNose?"hocico corto":null,studyBreed?"riesgo elevado documentado en la raza":null,large?"peso adulto de referencia superior a 50 kg":null].filter(Boolean).join("; ")||"precauciones generales; nivel térmico individual no determinado",coldReason:[short?"pelaje corto o escasa protección del pelaje":null,small?"talla muy pequeña":null].filter(Boolean).join("; ")||"precauciones generales; tolerancia individual no determinada"};
}
function thermalFacts(p,b){
 if(!p.livingArea||!p.cooling||!p.heating)return [];
 const risk=thermalRisk(b),facts=[],inside=p.livingArea==="inside";
 const add=(id,label,protection,level,reason,url)=>{const safe=protection==="yes",possible=protection==="unknown",value=p.livingArea==="outside"?0:safe?(inside?(level==="elevated"?.85:1):.75):possible?.35:0;
 facts.push({id,label,weight:25,value,critical:true,detail:(level==="elevated"?"Precaución adicional: ":"Protección general: ")+reason+". "+(value<.75?"Necesita acceso a un interior con temperatura adecuada.":"Mantén acceso al refugio y limita la exposición extrema."),source:{provider:"Evidencia veterinaria · regla de protección PetMatch",url}});};
 if(p.climate==="hot"||p.localHeat)add("R22","Protección frente al calor",p.cooling,risk.heat,risk.heatReason,thermalStudy);
 if(p.climate==="cold"||p.localFreeze)add("R23","Protección frente al frío",p.heating,risk.cold,risk.coldReason,coldStudy);
 return facts;
}
function validateProfile(p){
 if(!p||typeof p!=="object")throw new TypeError("Perfil no válido");
 const allowed={home:["apartment","house"],experience:["beginner","experienced"],size:["any","mini","small","medium","large","giant"],noise:["any","low","medium"],grooming:["any","low"]};
 for(const [k,values] of Object.entries(allowed))if(!values.includes(p[k]))throw new TypeError("Preferencia no válida: "+k);
 if(!Number.isFinite(p.minutes)||p.minutes<0||p.minutes>180||!Number.isInteger(p.activity)||p.activity<1||p.activity>5||typeof p.kids!=="boolean"||typeof p.dogs!=="boolean")throw new TypeError("Perfil no válido");
 const optional={indoorSpace:["small","medium","large"],outdoorSpace:["none","small","large","shared"],livingArea:["inside","mixed","outside"],cooling:["yes","no","unknown"],heating:["yes","no","unknown"],alone:["unknown","under2","2to4","4to8","over8"],companion:["any","calm","playful","social","independent"],climate:["unknown","hot","mild","cold"],training:["unknown","little","daily","frequent"],shedding:["any","low"],drooling:["any","low"],visitors:["any","often"]};
 for(const [k,values] of Object.entries(optional))if(p[k]!==undefined&&!values.includes(p[k]))throw new TypeError("Preferencia no válida: "+k);
 for(const k of ["localHeat","localFreeze"])if(p[k]!==undefined&&typeof p[k]!=="boolean")throw new TypeError("Dato climático no válido: "+k);
 return p;
}
const temperamentGroups={
 calm:["calm","gentle","easygoing","easy-going","laid-back","quiet","relaxed","placid","mellow"],
 playful:["playful","fun-loving","lively","spirited"],
 social:["friendly","sociable","outgoing","affectionate","loving"],
 independent:["independent","self-reliant"]
};
const temperamentLabels={calm:"tranquilo",playful:"juguetón",social:"sociable o afectuoso",independent:"independiente"};
const temperamentES={calm:"tranquilo",gentle:"gentil",easygoing:"relajado","easy-going":"relajado","laid-back":"relajado",quiet:"tranquilo",relaxed:"relajado",placid:"apacible",mellow:"apacible",playful:"juguetón","fun-loving":"divertido",lively:"vivaz",spirited:"animado",friendly:"amistoso",sociable:"sociable",outgoing:"extrovertido",affectionate:"afectuoso",loving:"cariñoso",independent:"independiente","self-reliant":"autosuficiente"};
function profileAdvice(p){
 validateProfile(p);
 const notes=[];
 const add=(id,label,detail,url)=>notes.push({id,label,detail,url});
 if(["4to8","over8"].includes(p.alone))add("R14","Tiempo sin compañía","Organiza visitas, un cuidador o paseos durante tu ausencia. Como referencia general, evita dejar a un perro adulto solo más de cuatro horas; los cachorros necesitan atención más frecuente.","https://www.rspca.org.uk/adviceandwelfare/pets/dogs/training/leftalone");
 if(p.climate==="hot")add("R15","Clima caluroso","Necesitarás agua, sombra y un lugar fresco. Pasea en horas frescas y evita ejercicio con calor intenso.","https://www.rspca.org.uk/adviceandwelfare/pets/dogs/health/hotwalks");
 if(p.climate==="cold")add("R15","Clima frío","Asegura un refugio protegido y seco; limita la exposición a temperaturas extremas según el perro individual.","https://science.rspca.org.uk/en/web/rspca/adviceandwelfare/pets/dogs/environment/livingoutside");
 if(p.localHeat)add("R20","Calor registrado en tu localidad","El historial consultado contiene días de 35 °C o más, o la temperatura actual alcanza ese valor. Planifica un espacio fresco, agua, sombra y evita paseos con calor intenso. Los perros de hocico corto, con pelaje espeso o problemas de salud necesitan especial precaución. El umbral describe el entorno, no garantiza seguridad por debajo de él.","https://www.rspca.org.uk/adviceandwelfare/pets/dogs/health/hotwalks");
 if(p.localFreeze)add("R21","Heladas registradas en tu localidad","La consulta detectó temperaturas de 0 °C o menos. Prepara refugio seco y cálido y adapta el ejercicio a la tolerancia individual; consulta al veterinario si existen riesgos particulares.","https://www.rspca.org.uk/adviceandwelfare/seasonal/winter/pets/dogs");
 if(p.training==="little")add("R16","Tiempo de educación","Reserva sesiones breves y regulares de entrenamiento con refuerzo positivo. Considera apoyo profesional si no dispones de tiempo.","https://kb.rspca.org.au/categories/companion-animals/dogs/training/is-it-important-to-train-my-dog-what-sort-of-training-would-you-recommend");
 return notes;
}
function evaluate(profile, breed) {
  validateProfile(profile);
  const t=breed.traits||{}, rating=x=>typeof x==="number"&&Number.isFinite(x)&&x>=1&&x<=5?x:null;
  const minutes=typeof t.exercise_minutes==="number"&&Number.isFinite(t.exercise_minutes)&&t.exercise_minutes>0?t.exercise_minutes:null;
  const facts=[], rules=[], warnings=[];
  function criterion(id,label,weight,value,detail,critical=false) {
    const threshold=id==="R01"?1:(critical?0.75:0.8);
    const status=value===null?"unknown":value>=threshold?"match":value>=0.5?"partial":"mismatch";
    facts.push({id,label,weight,value,status,detail,critical});
    rules.push({id,label,conclusion:detail,status});
  }
  function rated(id,label,w,raw,fn,detail,critical=false) {
    const n=rating(raw);
    criterion(id,label,w,n===null?null:fn(n),n===null?"Dato de la raza no disponible.":detail(n),critical);
  }
  criterion("R01","Ejercicio diario",30,minutes===null?null:Math.min(1,profile.minutes/minutes),minutes===null?"Ejercicio requerido desconocido.":profile.minutes>=minutes?"Disponibilidad de ejercicio suficiente según el catálogo.":"Faltan "+(minutes-profile.minutes)+" min/día respecto al dato de referencia.",true);
  rated("R02","Nivel de actividad",15,t.energy,n=>1-Math.abs(n-profile.activity)/4,n=>"Energía de la raza "+n+"/5; preferencia "+profile.activity+"/5.");
  // R03: apartment adaptability is a qualitative proxy, not a measured space requirement.
  // Legacy profiles keep the original rule until both new answers are supplied.
  if(!profile.indoorSpace||!profile.outdoorSpace){
    if(profile.home==="apartment") rated("R03","Vivienda",15,t.apartment_friendly,n=>(n-1)/4,n=>"Adaptación a departamento: "+n+"/5.",true);
  }else{
    const reduced=profile.indoorSpace==="small",moderate=profile.indoorSpace==="medium",privateOutdoor=["small","large"].includes(profile.outdoorSpace);
    const weight=reduced?15:moderate?(privateOutdoor?5:10):profile.home==="apartment"?5:0;
    if(weight) rated("R03","Vivienda",weight,t.apartment_friendly,n=>(n-1)/4,n=>"Adaptabilidad a departamentos: "+n+"/5, utilizada como referencia cualitativa. Espacio interior "+({small:"reducido",medium:"moderado",large:"amplio"})[profile.indoorSpace]+". "+(privateOutdoor?"Exterior privado seguro.":profile.outdoorSpace==="shared"?"Exterior comunitario supervisado.":"Sin exterior privado.")+" "+(reduced?"El espacio reducido requiere especial atención.":"La vivienda se pondera sin imponer un límite crítico por sí sola."),reduced);
  }
  if(profile.experience==="beginner"||profile.training==="little") rated("R04","Facilidad de entrenamiento",15,t.trainability,n=>(n-1)/4,n=>"Facilidad de entrenamiento: "+n+"/5. No equivale a facilidad general de cuidado.",true);
  if(profile.kids) rated("R05","Convivencia con niños",25,t.good_with_children,n=>(n-1)/4,n=>"Tendencia de convivencia: "+n+"/5. Supervisar siempre.",true);
  if(profile.dogs) rated("R06","Convivencia con perros",15,t.good_with_dogs,n=>(n-1)/4,n=>"Tendencia de convivencia canina: "+n+"/5.",true);
  if(profile.size!=="any") criterion("R07","Tamaño preferido",10,sizeClass(breed)?Number(sizeMatches(profile.size,breed)):null,sizeClass(breed)?"Tamaño estimado por peso adulto: "+sizeLabel(breed)+".":"Tamaño o variedad sin confirmar.");
  if(profile.noise!=="any") rated("R08","Tolerancia a ladridos",10,t.barking,n=>profile.noise==="low"?(5-n)/4:Math.min(1,(6-n)/3),n=>"Tendencia a ladrar: "+n+"/5.");
  if(profile.grooming==="low") rated("R09","Mantenimiento del pelaje",10,t.grooming,n=>(5-n)/4,n=>"Necesidades de aseo: "+n+"/5.");
  if(Object.hasOwn(temperamentGroups,profile.companion)){
    const tags=Array.isArray(t.temperament)?t.temperament.filter(x=>typeof x==="string").map(x=>x.trim().toLowerCase()):[];
    const matches=temperamentGroups[profile.companion].filter(x=>tags.includes(x));
    // No inferir ausencia de un rasgo sólo porque no aparece en la lista publicada.
    const play=profile.companion==="playful"?rating(t.playfulness):null;
    criterion("R13","Tipo de compañero",10,play!==null?(play-1)/4:matches.length?1:null,play!==null?"Tendencia al juego registrada: "+play+"/5.":matches.length?"Temperamento registrado: "+matches.map(x=>temperamentES[x]).join(", ")+". Coincide con tu preferencia.":"No se confirma el temperamento "+temperamentLabels[profile.companion]+" en los rasgos publicados; conoce al perro individualmente.");
  }
  if(profile.shedding==="low")rated("R17","Caída de pelo",10,t.shedding,n=>(5-n)/4,n=>"Caída de pelo registrada: "+n+"/5. No equivale a riesgo de alergia.");
  if(profile.drooling==="low")rated("R18","Babeo",8,t.drooling,n=>(5-n)/4,n=>"Tendencia al babeo: "+n+"/5.");
  if(profile.visitors==="often")rated("R19","Convivencia con visitas",12,t.good_with_strangers,n=>(n-1)/4,n=>"Tendencia de convivencia con desconocidos: "+n+"/5; no garantiza seguridad.");
  for(const x of thermalFacts(profile,breed)){criterion(x.id,x.label,x.weight,x.value,x.detail,x.critical);facts.at(-1).source=x.source;rules.at(-1).source=x.source.url;}
  if(profile.livingArea&&["under2","2to4","4to8","over8"].includes(profile.alone))criterion("R24","Tiempo de compañía",15,["under2","2to4"].includes(profile.alone)?1:profile.alone==="4to8"?.5:.25,["under2","2to4"].includes(profile.alone)?"Disponibilidad de compañía favorable como referencia general.":"Organiza compañía, paseos o cuidador durante ausencias largas.",true);
  const advice=profileAdvice(profile);
  for(const a of advice)rules.push({id:a.id,label:a.label,conclusion:a.detail,status:"advice",source:a.url});
  const sourceFields={R01:"traits.exercise_minutes",R02:"traits.energy",R03:"traits.apartment_friendly",R04:"traits.trainability",R05:"traits.good_with_children",R06:"traits.good_with_dogs",R07:"size",R08:"traits.barking",R09:"traits.grooming",R13:profile.companion==="playful"&&rating(t.playfulness)!==null?"traits.playfulness":"traits.temperament",R17:"traits.shedding",R18:"traits.drooling",R19:"traits.good_with_strangers"};
  for(const f of facts){const source=breed.evidenceSources?.[sourceFields[f.id]];if(source&&f.value!==null){f.source=source;const rule=rules.find(r=>r.id===f.id);if(rule)rule.source=source.url;}}
  const total=facts.reduce((s,f)=>s+f.weight,0), known=facts.filter(f=>f.value!==null), kw=known.reduce((s,f)=>s+f.weight,0);
  const weighted=known.reduce((s,f)=>s+f.weight*f.value,0);
  const coverage=kw/total, baseScore=kw?Math.round(100*weighted/kw):null;
  const critical=facts.filter(f=>f.critical&&f.value!==null&&f.value<(f.id==="R01"?1:0.75));
  const missingCritical=facts.filter(f=>f.critical&&f.value===null);
  if(critical.length){warnings.push("Hay necesidades importantes sin cubrir: "+critical.map(f=>f.label).join(", ")+".");rules.push({id:"R10",label:"Necesidades importantes",conclusion:warnings.at(-1),status:"mismatch"});}
  if(facts.some(f=>f.value===null)){warnings.push("Información insuficiente para una recomendación firme.");rules.push({id:"R11",label:"Suficiencia de datos",conclusion:warnings.at(-1),status:"unknown"});}
  // R25: a weighted average cannot compensate for an unmet essential need.
  // Cap at one point below the existing Compatible threshold and at the
  // least fulfilled critical criterion, relative to its own required threshold.
  const criticalFulfillment=critical.length?Math.min(...critical.map(f=>f.value/(f.id==="R01"?1:0.75))):1;
  const scoreCap=critical.length?Math.min(79,Math.floor(100*criticalFulfillment+1e-9)):100;
  const score=baseScore===null?null:Math.min(baseScore,scoreCap);
  const adjustment=baseScore===null?0:baseScore-score;
  if(critical.length)rules.push({id:"R25",label:"Límite por necesidades esenciales",conclusion:"Afinidad base: "+baseScore+"%; límite: "+scoreCap+"%; afinidad final: "+score+"%. Necesidades: "+critical.map(f=>f.label).join(", ")+".",status:"mismatch"});
  let status;
  if(critical.length)status="Requiere ajustes";
  else if(coverage<0.8||missingCritical.length||score===null)status="Datos insuficientes";
  else if(score>=80&&facts.every(f=>f.status!=="mismatch"&&f.status!=="unknown"))status="Compatible";
  else if(score>=55)status="Compatibilidad moderada";
  else status="Baja compatibilidad";
  rules.push({id:"R12",label:"Conclusión inferida",conclusion:status,status:status==="Compatible"?"match":status==="Datos insuficientes"?"unknown":status==="Requiere ajustes"||status==="Baja compatibilidad"?"mismatch":"partial"});
  const scoreMin=missingCritical.length?0:Math.min(scoreCap,Math.round(100*weighted/total));
  const scoreMax=Math.min(scoreCap,Math.round(100*(weighted+total-kw)/total));
  return {breed,score,baseScore,scoreCap,adjustment,criticalFulfillment,criticalNeeds:critical.map(f=>f.label),scoreMin,scoreMax,coverage,status,facts,rules,warnings,advice};
}

function normalize(record){
  const a=record?.attributes;
  if(!record?.id||typeof a?.name!=="string"||!a.name.trim())return null;
  const nums=[a.male_weight?.max,a.female_weight?.max].filter(n=>typeof n==="number"&&Number.isFinite(n)&&n>0);
  const max=nums.length?Math.max(...nums):null;
  return {id:String(record.id),name:a.name.trim(),description:typeof a.description==="string"?a.description:"",traits:a.traits&&typeof a.traits==="object"&&!Array.isArray(a.traits)?a.traits:{},size:max===null?null:max<=10?"small":max<=25?"medium":"large",life:a.life,weight:a.male_weight,weightFemale:a.female_weight,height:a.male_height,heightFemale:a.female_height,coat:a.coat,origin:a.origin?.country,images:Array.isArray(a.images)?a.images.filter(x=>x&&typeof x==="object"):[],sources:Array.isArray(a.sources)?a.sources.filter(x=>x&&typeof x==="object"):[],aliases:Array.isArray(a.other_names)?a.other_names.filter(x=>typeof x==="string"):[]};
}

function rank(profile,breeds){
  const order={"Compatible":0,"Compatibilidad moderada":1,"Baja compatibilidad":2,"Requiere ajustes":3,"Datos insuficientes":4};
  return breeds.map(b=>evaluate(profile,b)).sort((a,b)=>order[a.status]-order[b.status]||(b.score??-1)-(a.score??-1)||b.scoreMin-a.scoreMin||b.coverage-a.coverage||a.breed.name.localeCompare(b.breed.name));
}

export {evaluate,normalize,rank,validateProfile,profileAdvice,sizeClass,sizeMatches,sizeLabel,thermalRisk};
