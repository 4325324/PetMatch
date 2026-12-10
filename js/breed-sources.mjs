// Session-only complementary evidence. Never replace a valid primary value or match a similar breed.
const normalized=s=>String(s??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const rating=v=>typeof v==="number"&&Number.isInteger(v)&&v>=1&&v<=5;
const positive=v=>typeof v==="number"&&Number.isFinite(v)&&v>0;
const validRange=v=>positive(v?.min)&&positive(v?.max)&&v.max>=v.min;
const numeric=v=>typeof v==="number"?v:typeof v==="string"&&/^\d+(?:\.\d+)?$/.test(v.trim())?Number(v):NaN;
function range(a,b,factor=1){a=numeric(a);b=numeric(b);return positive(a)&&positive(b)&&b>=a?{min:Math.round(a*factor*100)/100,max:Math.round(b*factor*100)/100}:null}
function parseRange(s){if(typeof s!=="string")return null;const m=s.trim().match(/^(\d+(?:\.\d+)?)\s*[-–]\s*(\d+(?:\.\d+)?)(?:\s*years?)?$/i);return m?range(m[1],m[2]):null}
const labels={dog:"The Dog API",ninjas:"API Ninjas"};
const links={dog:"https://docs.thedogapi.com/docs/examples/breeds",ninjas:"https://api-ninjas.com/api/dogs"};
const isTags=v=>Array.isArray(v)&&v.some(x=>typeof x==="string"&&x.trim());
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
// Accept only names explicitly declared in the primary catalog and unambiguous there.
export function safeAliases(base,catalog){
 const canonical=normalized(base.name);
 const variant=String(base.name).match(/\(([^)]+)\)/)?.[1];
 return [...new Set((base.aliases||[]).filter(a=>typeof a==="string"&&a.trim().length>=2&&a.length<=100))]
 .filter(a=>normalized(a)&&normalized(a)!==canonical&&(!variant||normalized(a).includes(normalized(variant))))
 .filter(a=>!catalog.some(b=>b.id!==base.id&&[b.name,...(b.aliases||[])].some(n=>normalized(n)===normalized(a))))
 .slice(0,2);
}
export function mergeEvidence(base,providers,aliases=[]){
 const b={...base,traits:{...base.traits},evidenceSources:{...base.evidenceSources},sourceChecks:[],sourceDifferences:[],sourceCare:[],generalMeasurements:{}};
 function fill(key,value,valid,provider,field){
  if(!valid(value))return;
  const trait=key.startsWith("traits."),k=trait?key.slice(7):key,target=trait?b.traits:b;
  if(valid(target[k])){
   if(!same(target[k],value))b.sourceDifferences.push({field:key,primary:target[k],alternate:value,provider:labels[provider],url:links[provider]});
   return;
  }
  target[k]=value;b.evidenceSources[key]={provider:labels[provider],field,url:links[provider]};
 }
 for(const provider of ["dog","ninjas"]){
  const item=providers?.[provider],row=item?.record;
  const status=item?.status==="ok"&&(!row||![base.name,...aliases].some(n=>normalized(n)===normalized(row.name)))?"ambiguous":item?.status||"unavailable";
  b.sourceChecks.push({provider:labels[provider],status,url:links[provider],matchedName:status==="ok"?row.name:null});
  if(status!=="ok")continue;
  if(provider==="dog"){
   const tags=typeof row.temperament==="string"?row.temperament.split(",").map(x=>x.trim()).filter(Boolean):[];
   // Existing tags remain intact; add explicitly reported additional tags with provenance.
   if(isTags(tags)){
    const existing=isTags(b.traits.temperament)?b.traits.temperament:[];
    const more=tags.filter(t=>!existing.some(e=>normalized(e)===normalized(t)));
    if(more.length){b.traits.temperament=[...existing,...more];b.evidenceSources["traits.temperament"]={provider:existing.length?"Dog API + The Dog API":"The Dog API",field:"temperament",url:links.dog};}
   }
   fill("life",parseRange(row.life_span),validRange,provider,"life_span");
   for(const [k,field] of Object.entries({weight:"male_weight_kg",weightFemale:"female_weight_kg",height:"male_height_cm",heightFemale:"female_height_cm"}))fill(k,parseRange(row[field]),validRange,provider,field);
   // Unsexed measurements must not be presented as male/female measurements.
   for(const k of ["weight","height"]){const v=parseRange(row[k]?.metric);if(v)b.generalMeasurements[k]=v;}
   const exercise=numeric(row.daily_exercise_time_minutes);fill("traits.exercise_minutes",exercise,positive,provider,"daily_exercise_time_minutes");
   for(const [k,field] of Object.entries({shedding:"shedding_score",grooming:"grooming_score",good_with_dogs:"good_with_other_dogs_score",barking:"barking_score"}))fill("traits."+k,row[field],rating,provider,field);
   for(const [field,label] of Object.entries({grooming_type:"Aseo",exercise_type:"Actividad",family_friendly:"Convivencia"})){if(typeof row[field]==="string"&&row[field].trim())b.sourceCare.push({label,text:row[field].slice(0,800),url:links.dog});}
  }else{
   for(const k of ["good_with_children","good_with_dogs","good_with_strangers","shedding","grooming","drooling","energy","barking","trainability","playfulness","protectiveness","coat_length"]){const field=k==="good_with_dogs"?"good_with_other_dogs":k;fill("traits."+k,row[field],rating,provider,field);}
   fill("life",range(row.min_life_expectancy,row.max_life_expectancy),validRange,provider,"life_expectancy");
   for(const [k,field,factor] of [["weight","weight_male",.45359237],["weightFemale","weight_female",.45359237],["height","height_male",2.54],["heightFemale","height_female",2.54]])fill(k,range(row["min_"+field],row["max_"+field],factor),validRange,provider,field);
  }
 }
 if(!["small","medium","large"].includes(b.size)){
  const max=Math.max(...[b.weight,b.weightFemale].filter(validRange).map(v=>v.max));
  if(Number.isFinite(max)){b.size=max<10?"small":max<=25?"medium":"large";b.evidenceSources.size={provider:"Derivado de rangos de peso por sexo",field:"weight/weightFemale",url:"https://dogapi.dog/docs/api-v2"};}
 }
 return b;
}
export async function consultSources(name,fetcher=fetch,providers=["dog","ninjas"],aliases=[]){
 const r=await fetcher("./api/breed-sources",{method:"POST",headers:{"Content-Type":"application/json","X-PetMatch":"breed-sources"},body:JSON.stringify({name,providers,aliases}),signal:AbortSignal.timeout(75000)});
 if(!r.ok)throw Error("No se pudieron consultar las fuentes complementarias.");
 const data=await r.json();if(!data?.providers)throw Error("Respuesta inválida del servidor.");
 return data.providers;
}

export function combineResponses(previous={},latest={}){
 const out={};
 for(const p of ["dog","ninjas"]){
  const a=previous[p],b=latest[p];
  out[p]=b?.status==="ok"||!a||a.status!=="ok"?b||a||{status:"unavailable"}:a;
 }
 return out;
}
export function terminalResponse(item){return ["ok","not_found","ambiguous"].includes(item?.status)}
export function needsLookup(providers,enabled){
 return ["dog","ninjas"].some(p=>enabled[p]&&!terminalResponse(providers?.[p]));
}
export function assessEvidence(before,after,evaluate,profile){
 const a=evaluate(profile,before),b=evaluate(profile,after);
 return {before:a.coverage,after:b.coverage,knownBefore:a.facts.filter(f=>f.value!==null).length,knownAfter:b.facts.filter(f=>f.value!==null).length,scoreBefore:a.score,scoreAfter:b.score,statusBefore:a.status,statusAfter:b.status};
}
export async function sourcesHealth(fetcher=fetch){
 const r=await fetcher("./api/breed-sources/health",{cache:"no-store",signal:AbortSignal.timeout(5000)});
 if(!r.ok)throw Error("Servidor de fuentes no disponible.");
 const x=await r.json();
 return {dog:x?.providers?.dog===true,ninjas:x?.providers?.ninjas===true};
}
