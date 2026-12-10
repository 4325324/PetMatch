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
 default:return "Comprueba si esta característica encaja con tu rutina y tus preferencias reales.";
 }
}
export function breedRows(b){
 return [["Tamaño",({small:"Pequeño",medium:"Mediano",large:"Grande"})[b.size]||"No disponible"],["Esperanza de vida",rangeLabel(b.life,"años")],["Peso macho",rangeLabel(b.weight,"kg")],["Peso hembra",rangeLabel(b.weightFemale,"kg")],["Altura macho",rangeLabel(b.height,"cm")],["Altura hembra",rangeLabel(b.heightFemale,"cm")],["Ejercicio adulto",exerciseLabel(b)]];
}
