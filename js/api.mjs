import {normalize} from "./engine.mjs?v=12";
import {mergeOpenRegistry} from "./knowledge.mjs?v=1";
const BASE="https://dogapi.dog/api/v2/breeds";
const CACHE="petmatch-catalog-v1", PAGE_SIZE=100;
const pageUrl=n=>BASE+"?page%5Bsize%5D="+PAGE_SIZE+"&page%5Bnumber%5D="+n;
function validBreed(b){return b&&typeof b.id==="string"&&typeof b.name==="string"&&b.name.trim()&&b.traits&&typeof b.traits==="object"&&!Array.isArray(b.traits)&&Array.isArray(b.images)&&Array.isArray(b.sources)&&Array.isArray(b.aliases)}
export function readCache(){
 try{const x=JSON.parse(localStorage.getItem(CACHE));return x&&Array.isArray(x.breeds)&&x.breeds.length&&x.breeds.every(validBreed)&&Number.isFinite(Date.parse(x.date))&&new Set(x.breeds.map(b=>b.id)).size===x.breeds.length?x:null}catch{return null}
}
async function loadLiveCatalog(fetcher=fetch){
 const rows=new Map(), visited=new Set(); let url=pageUrl(1), expected=null, page=1;
 const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),25000);
 try{
  while(url){
   const u=new URL(url,BASE); if(u.origin!==new URL(BASE).origin||u.pathname!==new URL(BASE).pathname||visited.has(u.href)||visited.size>=100)throw Error("Paginación no válida");
   visited.add(u.href);
   const r=await fetcher(u.href,{signal:controller.signal,headers:{Accept:"application/json"}});
   if(!r.ok)throw Error("HTTP "+r.status);
   const x=await r.json(); if(!Array.isArray(x.data))throw Error("Respuesta sin catálogo");
   const meta=x.meta?.pagination;
   if(Number.isInteger(meta?.records)&&meta.records>=0){if(expected!==null&&expected!==meta.records)throw Error("El catálogo cambió durante la descarga");expected=meta.records}
   if(Number.isInteger(meta?.current)&&meta.current!==page)throw Error("Página inesperada");
   for(const row of x.data){const b=normalize(row);if(b)rows.set(b.id,b)}
   const next=x.links?.next;
   if(Number.isInteger(meta?.last)&&page<meta.last){page++;url=pageUrl(page)}
   else if(typeof next==="string"&&next){const nu=new URL(next,BASE);if(nu.origin!==u.origin||nu.pathname!==u.pathname)throw Error("Paginación no válida");page++;url=pageUrl(page)}
   else if(Number.isInteger(meta?.next)&&meta.next>page){page=meta.next;url=pageUrl(page)}
   else url=null;
  }
  if(!rows.size)throw Error("Catálogo vacío");
  if(expected!==null&&rows.size!==expected)throw Error("Catálogo incompleto: "+rows.size+" de "+expected);
  const result={breeds:[...rows.values()],date:new Date().toISOString()};
  try{localStorage.setItem(CACHE,JSON.stringify(result))}catch{}
  return result;
 }finally{clearTimeout(timeout)}
}

async function localJSON(path,fetcher){
 const res=await fetcher(path,{cache:"no-store",signal:AbortSignal.timeout(12000)});
 if(!res.ok)throw Error("Base local no disponible");
 return res.json();
}
export async function loadCatalog(fetcher=fetch){
 let base;
 try{
  const x=await localJSON("./data/knowledge.json",fetcher);
  if(x.schema!==1||x.source_url!==BASE||!Array.isArray(x.records)||!x.count||x.records.length!==x.count||!Number.isFinite(Date.parse(x.date)))throw Error("Base inválida");
  const breeds=x.records.map(normalize);
  if(!breeds.every(validBreed)||new Set(breeds.map(b=>b.id)).size!==breeds.length)throw Error("Registros inválidos");
  base={breeds,date:x.date,local:true};
 }catch{
  base=await loadLiveCatalog(fetcher);
 }
 // Only reusable open-source fields are included in the persistent catalog.
 try{
  const registry=await localJSON("./data/open-registry.json",fetcher);
  base={...base,breeds:mergeOpenRegistry(base.breeds,registry)};
 }catch{}
 try{localStorage.setItem(CACHE,JSON.stringify(base))}catch{}
 return base;
}
