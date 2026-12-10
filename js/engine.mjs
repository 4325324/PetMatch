function validateProfile(p){
 if(!p||typeof p!=="object")throw new TypeError("Perfil no válido");
 const allowed={home:["apartment","house"],experience:["beginner","experienced"],size:["any","small","medium","large"],noise:["any","low","medium"],grooming:["any","low"]};
 for(const [k,values] of Object.entries(allowed))if(!values.includes(p[k]))throw new TypeError("Preferencia no válida: "+k);
 if(!Number.isFinite(p.minutes)||p.minutes<0||p.minutes>180||!Number.isInteger(p.activity)||p.activity<1||p.activity>5||typeof p.kids!=="boolean"||typeof p.dogs!=="boolean")throw new TypeError("Perfil no válido");
 return p;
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
  if(profile.home==="apartment") rated("R03","Vivienda",15,t.apartment_friendly,n=>(n-1)/4,n=>"Adaptación a departamento: "+n+"/5.",true);
  if(profile.experience==="beginner") rated("R04","Facilidad de entrenamiento",15,t.trainability,n=>(n-1)/4,n=>"Facilidad de entrenamiento: "+n+"/5. No equivale a facilidad general de cuidado.",true);
  if(profile.kids) rated("R05","Convivencia con niños",25,t.good_with_children,n=>(n-1)/4,n=>"Tendencia de convivencia: "+n+"/5. Supervisar siempre.",true);
  if(profile.dogs) rated("R06","Convivencia con perros",15,t.good_with_dogs,n=>(n-1)/4,n=>"Tendencia de convivencia canina: "+n+"/5.",true);
  if(profile.size!=="any") criterion("R07","Tamaño preferido",10,["small","medium","large"].includes(breed.size)?Number(breed.size===profile.size):null,["small","medium","large"].includes(breed.size)?"Tamaño estimado por peso: "+({small:"pequeño",medium:"mediano",large:"grande"}[breed.size])+".":"Peso insuficiente para estimar tamaño.");
  if(profile.noise!=="any") rated("R08","Tolerancia a ladridos",10,t.barking,n=>profile.noise==="low"?(5-n)/4:Math.min(1,(6-n)/3),n=>"Tendencia a ladrar: "+n+"/5.");
  if(profile.grooming==="low") rated("R09","Mantenimiento del pelaje",10,t.grooming,n=>(5-n)/4,n=>"Necesidades de aseo: "+n+"/5.");
  const total=facts.reduce((s,f)=>s+f.weight,0), known=facts.filter(f=>f.value!==null), kw=known.reduce((s,f)=>s+f.weight,0);
  const coverage=kw/total, score=kw?Math.round(100*known.reduce((s,f)=>s+f.weight*f.value,0)/kw):null;
  const critical=facts.filter(f=>f.critical&&f.value!==null&&f.value<(f.id==="R01"?1:0.75));
  const missingCritical=facts.filter(f=>f.critical&&f.value===null);
  if(critical.length){warnings.push("Hay necesidades importantes sin cubrir: "+critical.map(f=>f.label).join(", ")+".");rules.push({id:"R10",label:"Necesidades importantes",conclusion:warnings.at(-1),status:"mismatch"});}
  if(coverage<0.8||missingCritical.length){warnings.push("Información insuficiente para una recomendación firme.");rules.push({id:"R11",label:"Suficiencia de datos",conclusion:warnings.at(-1),status:"unknown"});}
  let status;
  if(critical.length)status="Requiere ajustes";
  else if(coverage<0.8||missingCritical.length||score===null)status="Datos insuficientes";
  else if(score>=80&&facts.every(f=>f.status!=="mismatch"))status="Compatible";
  else if(score>=55)status="Compatibilidad moderada";
  else status="Baja compatibilidad";
  rules.push({id:"R12",label:"Conclusión inferida",conclusion:status,status:status==="Compatible"?"match":status==="Datos insuficientes"?"unknown":status==="Requiere ajustes"||status==="Baja compatibilidad"?"mismatch":"partial"});
  return {breed,score,coverage,status,facts,rules,warnings};
}

function normalize(record){
  const a=record?.attributes;
  if(!record?.id||typeof a?.name!=="string"||!a.name.trim())return null;
  const nums=[a.male_weight?.max,a.female_weight?.max].filter(n=>typeof n==="number"&&Number.isFinite(n)&&n>0);
  const max=nums.length?Math.max(...nums):null;
  return {id:String(record.id),name:a.name.trim(),description:typeof a.description==="string"?a.description:"",traits:a.traits&&typeof a.traits==="object"&&!Array.isArray(a.traits)?a.traits:{},size:max===null?null:max<10?"small":max<=25?"medium":"large",life:a.life,weight:a.male_weight,weightFemale:a.female_weight,origin:a.origin?.country,images:Array.isArray(a.images)?a.images.filter(x=>x&&typeof x==="object"):[],sources:Array.isArray(a.sources)?a.sources.filter(x=>x&&typeof x==="object"):[],aliases:Array.isArray(a.other_names)?a.other_names.filter(x=>typeof x==="string"):[]};
}

function rank(profile,breeds){
  const order={"Compatible":0,"Compatibilidad moderada":1,"Baja compatibilidad":2,"Requiere ajustes":3,"Datos insuficientes":4};
  return breeds.map(b=>evaluate(profile,b)).sort((a,b)=>order[a.status]-order[b.status]||(b.score??-1)-(a.score??-1)||b.coverage-a.coverage||a.breed.name.localeCompare(b.breed.name));
}

export {evaluate,normalize,rank,validateProfile};
