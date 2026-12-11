// Reglas de relación raza-producto. La coincidencia comercial no es una recomendación nutricional.
const clean=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const stages={puppy:"cachorro",adult:"adulto",senior:"sénior"};
const sizes={small:"pequeño",medium:"mediano",large:"grande"};
export function breedNeeds(b,stage){
 const t=b?.traits||{},size=sizes[b?.size]?b.size:null;
 const valid=n=>typeof n==="number"&&Number.isFinite(n)&&n>=1&&n<=5;
 const weight=w=>Number.isFinite(w?.min)&&Number.isFinite(w?.max)&&w.min>0&&w.max>=w.min?w.min+"–"+w.max+" kg":null;
 return {size,stage:stages[stage]?stage:null,weightMale:weight(b?.weight),weightFemale:weight(b?.weightFemale),
 exercise:Number.isFinite(t.exercise_minutes)&&t.exercise_minutes>0?t.exercise_minutes:null,
 grooming:valid(t.grooming)?t.grooming:null,energy:valid(t.energy)?t.energy:null};
}
export function classifyOffer(o,b,stage){
 const needs=breedNeeds(b,stage),title=clean(o?.title),description=clean(o?.description);
 const dog=/\b(perr[oa]s?|canin[oa]s?|dogs?|cachorr[oa]s?|pupp(?:y|ies)|caes|cao|filhotes?)\b/.test(title);
 const food=/\b(croquetas?|alimentos?|comida|pienso|kibble|food|racao|racoes)\b/.test(title);
 if(!dog||!food||/\b(gat[oa]s?|cats?|felinos?|premios?|snacks?|treats?|suplementos?|vitaminas?)\b/.test(title))return {status:"other",reason:"No se identifica como alimento canino de mantenimiento por su título."};
 const attributes=value=>{
 value=value.replace(/\b(razas?\s+medianas?)\s*[/–-]\s*(grandes?)\b/g,"$1 razas $2");
 const allStages=/\b(todas las etapas|all life stages)\b/.test(value);
 const listedStages=[[/\b(cachorr[oa]s?|pupp(?:y|ies)|junior|filhotes?)\b/,"puppy"],[/\b(adult[oa]s?|adult)\b/,"adult"],[/\b(senior|madur[oa]s?|idos[oa]s?)\b/,"senior"]].filter(([re])=>re.test(value)).map(([,v])=>v);
 const allSizes=/\b(todos los tamanos|todas las razas|all breeds|all sizes)\b/.test(value);
 const listedSizes=[[/\b(?:razas?|tamanos?|breed|size|porte)\s+(?:pequenas?|pequenos?|mini|small|toy)\b|\b(?:small|mini|toy)\s+breed\b/,"small"],[/\b(?:razas?|tamanos?|breed|size|porte)\s+(?:medianas?|medianos?|medios?|medium)\b|\bmedium\s+breed\b/,"medium"],[/\b(?:razas?|tamanos?|breed|size|porte)\s+(?:grandes?|large|giant|gigantes?)\b|\b(?:large|giant)\s+breed\b/,"large"]].filter(([re])=>re.test(value)).map(([,v])=>v);
 return {allStages,listedStages,allSizes,listedSizes};
 };
 const t=attributes(title),d=attributes(description);
 const pugFormula=/\b(?:raza\s+pug|pug\s+adult[oa]?)\b/.test(title);
 if(pugFormula&&clean(b?.name)!=="pug")return {status:"excluded",reason:"Fórmula anunciada específicamente para Pug."};
 if(pugFormula&&clean(b?.name)==="pug"&&!t.listedSizes.length)t.listedSizes.push("small");
 const giantFormula=/\b(?:razas?|tallas?|tamanos?)\s+gigantes?\b|\bgiant\s+adult\b/.test(title);
 const adultMax=Math.max(0,...[b?.weight?.max,b?.weightFemale?.max].filter(Number.isFinite));
 if(giantFormula&&adultMax>0&&adultMax<=45)return {status:"excluded",reason:"Fórmula anunciada para talla gigante."};
 const stageData=t.allStages||t.listedStages.length?t:d, sizeData=t.allSizes||t.listedSizes.length?t:d;
 const {allStages,listedStages}=stageData,{allSizes,listedSizes}=sizeData;
 const ambiguous=(t.listedStages.length>0&&d.listedStages.length>0&&!t.allStages&&!d.allStages&&!t.listedStages.some(x=>d.listedStages.includes(x)))||(t.listedSizes.length>0&&d.listedSizes.length>0&&!t.allSizes&&!d.allSizes&&!t.listedSizes.some(x=>d.listedSizes.includes(x)));
 if(needs.stage&&!allStages&&listedStages.length&&!listedStages.includes(needs.stage))return {status:"excluded",reason:"La etapa de vida anunciada no coincide."};
 if(needs.size&&!allSizes&&listedSizes.length&&!listedSizes.includes(needs.size))return {status:"excluded",reason:"El tamaño anunciado no coincide."};
 if(/\b(veterinary|veterinari[oa]|renal|urinary|urinari[oa]|prescription|terapeutic[oa])\b/.test(title+" "+description))return {status:"unknown",reason:"Dieta especial: requiere confirmar indicación profesional."};
 if(ambiguous)return {status:"unknown",reason:"El título y la descripción no concuerdan; confirma la etiqueta."};
 if(needs.stage&&needs.size&&(allStages||listedStages.includes(needs.stage))&&(allSizes||listedSizes.includes(needs.size)))return {status:"candidate",reason:"El título o descripción anuncia tamaño y etapa coincidentes. Confirma la etiqueta, peso real y ración."};
 return {status:"unknown",reason:"El anuncio no confirma tamaño, etapa o datos de la raza. Verifica la etiqueta."};
}
export function careNotes(b,stage){
 const n=breedNeeds(b,stage),out=[];
 out.push(n.size?"Tamaño registrado: "+sizes[n.size]+". Elige accesorios por medidas reales, no solo por raza.":"Tamaño no disponible; mide al perro antes de elegir accesorios.");
 out.push(n.stage?"Etapa seleccionada: "+stages[n.stage]+". Consulta la tabla del fabricante para su peso y etapa.":"Selecciona la etapa de vida para filtrar alimentos.");
 if(n.exercise!==null)out.push("Ejercicio de referencia del catálogo: "+n.exercise+" min/día. Adáptalo a edad, salud y condición individual.");
 if(n.grooming!==null)out.push("Necesidad de aseo registrada: "+n.grooming+"/5. Presupuesta higiene según el pelaje y el cuidado individual.");
 if(n.weightMale||n.weightFemale)out.push("Peso de referencia de la raza: "+[n.weightMale?"machos "+n.weightMale:null,n.weightFemale?"hembras "+n.weightFemale:null].filter(Boolean).join("; ")+". No sustituye el peso medido.");
 return out;
}
