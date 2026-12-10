// Secondary published ratings, not an independent veterinary validation.
const norm=s=>String(s??"").normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]/g,"");
const rating=v=>Number.isInteger(v)&&v>=1&&v<=5;
const fields=["barking","grooming","shedding","drooling","playfulness","good_with_strangers"];
const source="https://github.com/chase-manning/open-dog-registry/blob/main/data/v1.json";
export function mergeOpenRegistry(breeds,registry){
 if(registry?.schema!==1||registry?.url!==source||registry?.license!=="MIT"||!Array.isArray(registry.rows))return breeds;
 const map=new Map();
 for(const row of registry.rows){const key=norm(row?.name);if(!key)continue;map.set(key,map.has(key)?null:row);}
 const owners=new Map();for(const b of breeds){for(const k of new Set([b.name,...(b.aliases||[])].map(norm).filter(Boolean))){if(!owners.has(k))owners.set(k,new Set());owners.get(k).add(b.id);}}
 return breeds.map(b=>{
  const canonical=norm(b.name),variant=b.name.match(/\(([^)]+)\)/)?.[1],names=[canonical,...(b.aliases||[]).map(norm).filter(k=>!variant||k.includes(norm(variant)))];
  const matches=[...new Set(names.filter(k=>owners.get(k)?.size===1).map(k=>map.get(k)).filter(Boolean))];
  if(matches.length!==1)return b;
  const row=matches[0],traits={...b.traits},evidenceSources={...b.evidenceSources};let count=0;
  for(const k of fields){if(typeof traits[k]==="number"&&Number.isFinite(traits[k])&&traits[k]>=1&&traits[k]<=5||!rating(row.traits?.[k]))continue;traits[k]=row.traits[k];evidenceSources["traits."+k]={provider:"Open Dog Registry (valoración publicada)",field:k,url:source,breed:row.name,quality:"secondary"};count++;}
  if(!count)return b;
  return {...b,traits,evidenceSources,sources:[...b.sources,{title:"Open Dog Registry · valoraciones complementarias",url:source}]};
 });
}
