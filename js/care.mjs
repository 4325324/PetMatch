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
// Recommendations from known catalog facts; no inferred diagnoses or invented breed ratings.
export const careSources={
 nutrition:{label:"WSAVA · nutrición y condición corporal",url:"https://wsava.org/global-guidelines/global-nutrition-guidelines/"},
 breathing:{label:"VCA · cuidados de perros braquicéfalos",url:"https://vcahospitals.com/know-your-pet/brachycephalic-airway-syndrome-in-dogs"},
 giant:{label:"VCA · nutrición de razas grandes y gigantes",url:"https://vcahospitals.com/know-your-pet/nutritional-considerations-for-large-and-giant-breed-dogs"},
 bloat:{label:"VCA · dilatación y torsión gástrica",url:"https://vcahospitals.com/vineyard/know-your-pet/bloat-gastric-dilatation-and-volvulus-in-dogs"},
 pug:{label:"AKC · cuidados del Pug",url:"https://www.akc.org/dog-breeds/pug/"},
 dane:{label:"AKC · cuidados del Gran Danés",url:"https://www.akc.org/dog-breeds/great-dane/"}
};
export function carePlan(b,stage){
 const n=breedNeeds(b,stage),t=b?.traits||{},name=clean(b?.name).trim(),plan=[];
 const rating=k=>Number.isFinite(t[k])&&t[k]>=1&&t[k]<=5?t[k]:null;
 const add=(title,advice,basis,refs=[])=>plan.push({title,advice,basis,refs});
 const weight=Math.max(0,...[b?.weight?.max,b?.weightFemale?.max].filter(Number.isFinite));
 const shortFace=["pug","carlino","french bulldog","bulldog frances","english bulldog","bulldog","boston terrier","pekingese","pekines","shih tzu","brussels griffon","griffon bruxellois","japanese chin","affenpinscher"].includes(name);
 const dane=["great dane","gran danes","dogo aleman"].includes(name);
 const giant=weight>45||dane||b?.size==="giant";
 const young=stage==="puppy",old=stage==="senior";
 add("Alimentación diaria",young?(giant?"Elige un alimento completo para crecimiento de razas grandes; evita suplementos de calcio sin indicación veterinaria.":"Elige alimento completo para crecimiento; divide la ración diaria en varias comidas adecuadas a su edad."):old?"Revisa peso, masa muscular y facilidad para masticar. Ajusta la dieta con el veterinario si pierde peso, tiene sobrepeso o presenta enfermedad.":"Mide la ración según la etiqueta y ajusta con el veterinario según su actividad y condición corporal. Evita llenar el plato cada vez que pide comida.","Etapa seleccionada"+(n.size?" · talla "+sizes[n.size]:""),["nutrition",...(young&&giant?["giant"]:[])]);
 if(shortFace)add("Respiración y calor","Paseos cortos en horas frescas, con agua y pausas. Usa arnés bien ajustado y no fuerces el ejercicio. Si tiene dificultad respiratoria intensa, encías azuladas o colapso, busca atención veterinaria urgente.","Raza braquicéfala reconocida",["breathing",...(name==="pug"?["pug"]:[])]);
 if(n.exercise!==null)add("Actividad cotidiana",young?"Prioriza juego voluntario, paseos cortos y descanso; no impongas la meta de ejercicio de un adulto.":old?"Reparte paseos tranquilos y reduce la intensidad si aparece rigidez, cojera o fatiga.":shortFace?"Reparte la actividad en sesiones suaves; no fuerces la cifra del catálogo si jadea en exceso.":"Reparte el ejercicio entre paseos y actividades de olfato. Aumenta gradualmente y adapta el tiempo a su salud, clima y tolerancia.","Referencia del catálogo: "+n.exercise+" min/día; no es una receta individual.");
 else if(n.energy!==null)add("Actividad cotidiana",n.energy>=4?"Combina paseos, búsqueda de objetos y retos de olfato; alterna actividad y descanso.":n.energy<=2?"Ofrece paseos tranquilos y juegos cortos sin forzar la intensidad.":"Combina paseos y juego según su tolerancia.", "Energía registrada: "+n.energy+"/5");
 if(n.grooming!==null)add("Pelaje e higiene",n.grooming>=4?"Inspecciona a diario detrás de orejas, axilas y zonas de roce; cepilla con herramienta adecuada al pelaje y programa peluquería si se forman nudos.":n.grooming<=2?"Cepilla regularmente, revisa piel, uñas y orejas; no bañes por rutina si no lo necesita.":"Establece una rutina de cepillado y revisa nudos, piel, orejas y uñas cada semana.","Necesidad de aseo: "+n.grooming+"/5");
 if(name==="pug"||name==="carlino")add("Pliegues y ojos","Mantén los pliegues faciales limpios y secos; revisa a diario enrojecimiento, secreciones o lesiones oculares. Ante dolor de ojos o cierre persistente, consulta al veterinario.","Cuidados específicos del Pug",["pug"]);
 if(rating("shedding")>=4)add("Control de muda","Cepilla con mayor frecuencia en épocas de muda; lava su cama y aspira las zonas donde descansa.","Muda registrada: "+rating("shedding")+"/5");
 if(giant)add("Articulaciones y manejo","Usa superficies antideslizantes y una cama amplia. Evita saltos repetidos durante el crecimiento; enseña desde joven a caminar con correa sin tirar.","Talla gigante"+(weight?" · peso máximo de referencia "+weight+" kg":""),["giant",...(dane?["dane"]:[])]);
 if(giant)add("Prevención de urgencias digestivas","Divide las comidas y evita actividad intensa inmediatamente antes o después de comer. Abdomen hinchado, arcadas sin vomitar o inquietud repentina requieren atención veterinaria urgente.","Mayor riesgo en perros grandes y gigantes, especialmente de pecho profundo",["giant","bloat"]);
 if(rating("trainability")!==null)add("Educación en casa",rating("trainability")<=2?"Haz sesiones breves, premia conductas correctas y practica una instrucción a la vez. Busca un educador con métodos de refuerzo positivo si te cuesta avanzar.":"Practica llamada, espera y paseo con correa en sesiones cortas; aumenta las distracciones poco a poco.","Facilidad de entrenamiento: "+rating("trainability")+"/5");
 if(rating("barking")>=4)add("Ladridos","Identifica detonantes como ruidos o visitas, evita castigos y premia momentos de calma; ofrece actividades de olfato y un lugar tranquilo.","Tendencia al ladrido: "+rating("barking")+"/5");
 if(rating("good_with_children")!==null&&rating("good_with_children")<=3)add("Convivencia con niños","Supervisa interacciones, ofrece un espacio de descanso sin acceso infantil y enseña a no abrazar ni molestar al perro mientras come.","Convivencia registrada: "+rating("good_with_children")+"/5");
 if(rating("good_with_dogs")!==null&&rating("good_with_dogs")<=3)add("Convivencia con otros perros","Realiza presentaciones graduales en un lugar neutral; separa comida y juguetes al principio y observa señales de tensión.","Convivencia registrada: "+rating("good_with_dogs")+"/5");
 if(young)add("Primera etapa","Organiza revisión veterinaria, vacunas y desparasitación según su edad y zona. Socializa de forma segura y establece horarios de descanso y salida al baño.","Cachorro");
 else if(old)add("Envejecimiento","Programa controles veterinarios, observa cambios en apetito, movilidad, sueño y consumo de agua; facilita el acceso a su cama y comida.","Sénior");
 else add("Seguimiento de salud","Mantén al día controles veterinarios, vacunas, prevención de parásitos y cuidado dental. Observa cambios respecto a su comportamiento habitual.","Cuidado preventivo general");
 return plan;
}
export function careNotes(b,stage){return carePlan(b,stage).map(n=>n.title+": "+n.advice+" ("+n.basis+")");}
