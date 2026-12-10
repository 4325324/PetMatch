import assert from "node:assert/strict";
import {historyRange,summarizeHistory,climateFlags,normalizePlaces} from "../js/climate.mjs";
import {evaluate,profileAdvice} from "../js/engine.mjs";
let n=0;function check(v,k){assert.ok(v,k);n++}
const period=historyRange(new Date("2026-12-10T00:00:00Z"));check(period.start==="2021-01-01"&&period.end==="2025-12-31","five complete years");
const days=[];for(let d=new Date(period.start);d<=new Date(period.end);d.setUTCDate(d.getUTCDate()+1))days.push(d.toISOString().slice(0,10));
const d={daily:{time:days,temperature_2m_max:days.map((_,i)=>i%2?42:24),temperature_2m_min:days.map((_,i)=>i%3?12:-1)}};
const h=summarizeHistory(d,period);check(h.max===42&&h.min===-1&&h.days===1826,"historical aggregation");check(h.hotDays===913&&h.freezeDays===609,"counts");check(climateFlags(h,null).localHeat&&climateFlags(h,null).localFreeze,"both conditions");check(!climateFlags(null,null).localHeat&&!climateFlags(null,null).localFreeze,"no invented climate");check(climateFlags(null,{temperature:36}).localHeat,"current heat");check(!climateFlags(null,{temperature:null}).localFreeze,"missing data not freezing");
let rejected=false;try{summarizeHistory({daily:{...d.daily,temperature_2m_max:days.map(()=>null)}},period)}catch{rejected=true}check(rejected,"incomplete history");
check(normalizePlaces({results:[{name:"Example",latitude:32,longitude:-115,country_code:"MX"},{name:"Invalid",latitude:999,longitude:0}]}).length===1,"valid locations");
const p={home:"house",experience:"experienced",size:"any",noise:"any",grooming:"any",activity:3,minutes:60,kids:false,dogs:false},b={name:"Test",traits:{exercise_minutes:30,energy:3}};
const a=evaluate(p,b),c=evaluate({...p,localHeat:true,localFreeze:true},b);check(a.score===c.score&&a.status===c.status&&a.coverage===c.coverage,"no fabricated breed climate rating");check(c.rules.some(x=>x.id==="R20")&&c.rules.some(x=>x.id==="R21"),"trace climate rules");check(profileAdvice(p).every(x=>!["R20","R21"].includes(x.id)),"no climate rule without data");console.log(n+" comprobaciones de clima aprobadas (datos sintéticos).");