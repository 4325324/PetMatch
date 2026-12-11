import {sizeLabel,thermalRisk} from "./engine.mjs?v=12";
// Presentation helpers: no fabricated values or changes to the affinity formula.
export function rangeLabel(r,unit){
 if(!Number.isFinite(r?.min)||!Number.isFinite(r?.max)||r.min<=0||r.max<r.min)return "No disponible";
 return (r.min===r.max?String(r.min):r.min+"–"+r.max)+" "+unit;
}
export function exerciseLabel(b){const v=b?.traits?.exercise_minutes;return Number.isFinite(v)&&v>0?v+" min/día":"No disponible"}
export function ratingLabel(v){return Number.isFinite(v)&&v>=1&&v<=5?v+"/5":"No disponible"}
export function evidence(r){
 const known=r.facts.filter(f=>f.value!==null).length;
 return {known,total:r.facts.length,coverage:Math.round(r.coverage*100),unknown:r.facts.filter(f=>f.value===null).map(f=>f.label)};
}
export function adjustment(f,p,b){
 if(f.status==="match")return "";
 if(f.status==="unknown")return "Confirma este dato con una fuente de la raza o con el cuidador; no lo interpretes como un valor bajo.";
 switch(f.id){
 case "R01": {const m=b.traits?.exercise_minutes;return Number.isFinite(m)&&m>p.minutes?"Organiza "+(m-p.minutes)+" min adicionales de ejercicio diario, adaptado al perro.":"Revisa el tiempo disponible."}
 case "R02":return "Considera una raza con energía más cercana a tu rutina; adapta las actividades si puedes hacerlo de forma constante.";
 case "R03":return "Comprueba el espacio, las salidas y el entorno real. Si no cubres sus necesidades, considera otra raza.";
 case "R04":return "Planifica entrenamiento regular con refuerzo positivo y apoyo profesional si es necesario.";
 case "R05":return "Prioriza la seguridad: valora al perro individualmente, supervisa la convivencia y considera otras razas.";
 case "R06":return "Evalúa la convivencia con tus perros mediante presentaciones graduales y supervisadas.";
 case "R07":return "Revisa si puedes convivir con este tamaño o conserva tu preferencia y elige otra raza.";
 case "R08":return "Considera el entorno, las normas de ruido y el entrenamiento; no se garantiza que el perro sea silencioso.";
 case "R09":return "Reserva tiempo o recursos para el aseo; si no es viable, considera otra raza.";
 case "R22":return "Asegura acceso a un interior fresco, agua y paseos en horas frescas.";case "R23":return "Asegura un interior seco y templado y limita la exposición al frío.";case "R24":return "Organiza compañía y cuidados durante tus ausencias.";case "R17":return "Considera la limpieza y el cepillado; si necesitas poca caída de pelo, busca otra raza.";
 case "R18":return "Valora si puedes aceptar el babeo y la limpieza adicional.";
 case "R19":return "Organiza presentaciones supervisadas y considera otra raza si recibes visitas frecuentes.";
 default:return "Comprueba si esta característica encaja con tu rutina y tus preferencias reales.";
 }
}
export function breedRows(b){
 return [["Tamaño",sizeLabel(b)],["Esperanza de vida",rangeLabel(b.life,"años")],["Peso macho",rangeLabel(b.weight,"kg")],["Peso hembra",rangeLabel(b.weightFemale,"kg")],["Altura macho",rangeLabel(b.height,"cm")],["Altura hembra",rangeLabel(b.heightFemale,"cm")],["Ejercicio adulto",exerciseLabel(b)]];
}

export function criterionValues(f,p,b){
 const t=b.traits||{},size={mini:"Mini",small:"Pequeño",medium:"Mediano",large:"Grande (incluye gigantes)",giant:"Gigante"},activity=["","Muy tranquilo","Tranquilo","Moderado","Activo","Muy activo"];
 const rate=k=>ratingLabel(t[k]);
 const pairs={
 R01:[p.minutes+" min/día",exerciseLabel(b)],
 R02:[(activity[p.activity]||"No disponible")+" ("+p.activity+"/5)",rate("energy")],
 R03:["Departamento · adaptación ideal ≥ 4/5",rate("apartment_friendly")],
 R04:[(p.training==="little"?"Poco tiempo de educación":"Primer perro")+" · facilidad ≥ 4/5",rate("trainability")],
 R05:["Hay niños · tendencia ≥ 4/5",rate("good_with_children")],
 R06:["Hay otros perros · tendencia ≥ 4/5",rate("good_with_dogs")],
 R07:[size[p.size]||"Sin preferencia",sizeLabel(b)],
 R08:[p.noise==="low"?"Baja · ideal 1/5":"Moderada · ideal hasta 3/5",rate("barking")],
 R09:["Poco mantenimiento · ideal 1/5",rate("grooming")],
 R13:[({calm:"Tranquilo",playful:"Juguetón",social:"Sociable y cariñoso",independent:"Independiente"})[p.companion]||"Sin preferencia",f.value===null?"No confirmado":f.detail],
 R22:[({inside:"Interior",mixed:"Interior y exterior",outside:"Exterior"})[p.livingArea]+" · refrigeración: "+({yes:"Sí",no:"No",unknown:"Sin confirmar"})[p.cooling],thermalRisk(b).heatReason],R23:[({inside:"Interior",mixed:"Interior y exterior",outside:"Exterior"})[p.livingArea]+" · calefacción: "+({yes:"Sí",no:"No",unknown:"Sin confirmar"})[p.heating],thermalRisk(b).coldReason],R24:[({"under2":"Menos de 2 h","2to4":"2 a 4 h","4to8":"4 a 8 h","over8":"Más de 8 h"})[p.alone],"Necesidad de compañía diaria"],
 R17:["Poca caída · ideal 1/5",rate("shedding")],R18:["Poco babeo · ideal 1/5",rate("drooling")],R19:["Visitas frecuentes · ideal 5/5",rate("good_with_strangers")]
 };
 return pairs[f.id]||["No disponible",f.detail];
}
