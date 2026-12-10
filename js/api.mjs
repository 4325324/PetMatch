import {normalize} from "./engine.mjs";
const BASE="https://dogapi.dog/api/v2/breeds";
const CACHE="petmatch-catalog-v1";
export function readCache(){
 try{const x=JSON.parse(localStorage.getItem(CACHE));return x&&Array.isArray(x.breeds)&&x.breeds.length?x:null}catch{return null}
}
export async function loadCatalog(fetcher=fetch){
 const rows=new Map(), visited=new Set(); let url=BASE+"?page%5Bsize%5D=100";
 const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),25000);
 try{
  while(url){
   const u=new URL(url,BASE); if(u.origin!==new URL(BASE).origin||u.pathname!==new URL(BASE).pathname||visited.has(u.href)||visited.size>=100)throw Error("Paginación no válida");
   visited.add(u.href);
   const r=await fetcher(u.href,{signal:controller.signal,headers:{Accept:"application/json"}});
   if(!r.ok)throw Error("HTTP "+r.status);
   const x=await r.json(); if(!Array.isArray(x.data))throw Error("Respuesta sin catálogo");
   for(const row of x.data){const b=normalize(row);if(b)rows.set(b.id,b)}
   const next=x.links?.next; const meta=x.meta?.pagination;
   url=typeof next==="string"&&next?next:(Number.isInteger(meta?.next)&&meta.next>0?BASE+"?page%5Bsize%5D=100&page%5Bnumber%5D="+meta.next:null);
  }
  if(!rows.size)throw Error("Catálogo vacío");
  const result={breeds:[...rows.values()],date:new Date().toISOString()};
  try{localStorage.setItem(CACHE,JSON.stringify(result))}catch{}
  return result;
 }finally{clearTimeout(timeout)}
}
