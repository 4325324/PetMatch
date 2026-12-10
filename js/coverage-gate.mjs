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
