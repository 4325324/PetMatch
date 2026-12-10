import {normalize} from "../js/engine.mjs";
import {mergeOpenRegistry} from "../js/knowledge.mjs";
import {runSystemAudit} from "./system-audit.mjs";
const out=document.getElementById("report"),status=document.getElementById("status"),btn=document.getElementById("run");
function el(tag,value,parent=out){const e=document.createElement(tag);if(value!==undefined)e.textContent=value;parent.append(e);return e;}
async function run(){
 btn.disabled=true;out.replaceChildren();status.textContent="Leyendo base de conocimiento local…";
 try{
 const [a,b]=await Promise.all([fetch("../data/knowledge.json",{cache:"no-store"}),fetch("../data/open-registry.json",{cache:"no-store"})]);
 if(!a.ok||!b.ok)throw Error("No se pudo leer la base local. Inicia el servidor y comprueba data/knowledge.json.");
 const [raw,registry]=await Promise.all([a.json(),b.json()]);
 if(raw.schema!==1||!Array.isArray(raw.records)||!raw.count||raw.records.length!==raw.count)throw Error("Snapshot incompleto.");
 const base=raw.records.map(normalize);if(base.some(x=>!x)||new Set(base.map(x=>x.id)).size!==base.length)throw Error("Registros inválidos.");
 const breeds=mergeOpenRegistry(base,registry);
 status.textContent="Ejecutando simulaciones…";
 const report=runSystemAudit(breeds);
 el("h2",report.failed.length?"Se encontraron fallos":"Pruebas de coherencia aprobadas");
 el("p",report.assertions+" comprobaciones · "+report.cases+" evaluaciones sintéticas · "+report.realBreeds+" razas del catálogo local").className="summary";
 el("p","Campos base completos: "+report.coreComplete+" / "+breeds.length+" · Ficha de 23 campos: "+report.richComplete+" / "+breeds.length);
 const table=el("table"),head=el("tr",undefined,el("thead",undefined,table));
 for(const label of ["Perfil simulado","Evaluables","Compatibles","Pendientes","Primeras alternativas"])el("th",label,head);
 const body=el("tbody",undefined,table);
 for(const p of report.real){const row=el("tr",undefined,body);for(const x of [p.label,p.complete,p.compatible,p.pending,p.top.map(t=>t.name+" ("+t.score+"% · "+t.status+")").join("; ")||"Ninguna"])el("td",String(x),row);}
 if(report.failed.length){el("h2","Fallos");for(const error of report.failed)el("p",error).className="bad";}
 el("p","La prueba evalúa lógica y disponibilidad de campos, no la exactitud clínica de los rasgos ni disponibilidad de anuncios. Clima y soledad generan orientación, no una puntuación específica por raza.");
 const save=el("button","Descargar informe JSON");save.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)],{type:"application/json"}));const a=document.createElement("a");a.href=url;a.download="petmatch-auditoria.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 status.textContent="Auditoría terminada.";
 }catch(e){status.textContent=e.message;status.className="bad";}finally{btn.disabled=false;}
}
btn.onclick=run;
