import {sizeClass} from "./engine.mjs?v=13";
// Localización de fichas. No altera los atributos utilizados por el motor.
const countries=new Map();
const fold=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim().toLowerCase();
const codes="AF AL DZ AS AD AO AI AQ AG AR AM AW AU AT AZ BS BH BD BB BY BE BZ BJ BM BT BO BA BW BR BN BG BF BI KH CM CA CV KY CF TD CL CN CO KM CG CD CR CI HR CU CY CZ DK DJ DM DO EC EG SV GQ ER EE ET FK FO FJ FI FR GF PF GA GM GE DE GH GI GR GL GD GP GU GT GG GN GW GY HT HN HK HU IS IN ID IR IQ IE IM IL IT JM JP JE JO KZ KE KI KP KR KW KG LA LV LB LS LR LY LI LT LU MO MG MW MY MV ML MT MQ MR MU MX MD MC MN ME MS MA MZ MM NA NR NP NL NC NZ NI NE NG NU NF MK NO OM PK PW PS PA PG PY PE PH PN PL PT PR QA RE RO RU RW BL KN LC MF PM VC WS SM ST SA SN RS SC SL SG SK SI SB SO ZA SS ES LK SD SR SZ SE CH SY TW TJ TZ TH TL TG TK TO TT TN TR TM TC TV UG UA AE GB US UY UZ VU VA VE VN VG VI WF EH YE ZM ZW".split(" ");
try{
 const en=new Intl.DisplayNames(["en"],{type:"region"}),es=new Intl.DisplayNames(["es-MX"],{type:"region"});
 for(const code of codes){countries.set(fold(en.of(code)),es.of(code));countries.set(fold(code),es.of(code));countries.set(fold(es.of(code)),es.of(code))}
}catch{}
for(const [en,es] of Object.entries({"United States":"Estados Unidos","USA":"Estados Unidos","United States of America":"Estados Unidos","United Kingdom":"Reino Unido","UK":"Reino Unido","England":"Inglaterra","Scotland":"Escocia","Wales":"Gales","Northern Ireland":"Irlanda del Norte","Germany":"Alemania","France":"Francia","Italy":"Italia","Spain":"España","China":"China","Japan":"Japón","Russia":"Rusia","Soviet Union":"Unión Soviética","Czech Republic":"República Checa","Czechoslovakia":"Checoslovaquia","South Korea":"Corea del Sur","The Netherlands":"Países Bajos","Netherlands":"Países Bajos","Belgium":"Bélgica","Switzerland":"Suiza","Austria":"Austria","Australia":"Australia","Canada":"Canadá","Ireland":"Irlanda","New Zealand":"Nueva Zelanda","Unknown":"Origen no disponible"}))countries.set(fold(en),es);
export function originES(value){
 if(typeof value!=="string"||!value.trim())return "No disponible";
 const whole=countries.get(fold(value));if(whole)return whole;
 const parts=value.split(/\s*(?:,|\/|;|\band\b|&)\s*/i);
 if(parts.length>1&&parts.every(p=>countries.has(fold(p))))return parts.map(p=>countries.get(fold(p))).join(", ");
 return value;
}
const originalToy="The Toy Fox Terrier is a small and energetic breed of dog that was originally bred in the United States for hunting small game. They are intelligent, playful, and affectionate, and make excellent companion dogs.";
const translations=new Map([[originalToy,"El Toy Fox Terrier es una raza de perro pequeña y enérgica que se crió originalmente en Estados Unidos para la caza menor. Son perros inteligentes, juguetones y cariñosos, y son excelentes animales de compañía."]]);
export function descriptionES(b){
 const original=typeof b.description==="string"?b.description.trim():"";
 const translated=translations.get(original);
 if(translated)return {text:translated,kind:"translation",original};
 const t=b.traits||{},parts=[];
 const size={mini:"mini",small:"pequeño",medium:"mediano",large:"grande",giant:"gigante"}[sizeClass(b)];
 if(size)parts.push("Es una raza de tamaño "+size+" según el peso registrado.");
 if(typeof t.exercise_minutes==="number"&&Number.isFinite(t.exercise_minutes)&&t.exercise_minutes>0)parts.push("El catálogo indica "+t.exercise_minutes+" minutos de ejercicio diario.");
 const scales=[
 ["energy",["muy baja","baja","moderada","alta","muy alta"],"Su nivel de energía es "],
 ["trainability",["muy baja","baja","moderada","alta","muy alta"],"La facilidad de entrenamiento indicada es "],
 ["apartment_friendly",["muy baja","baja","moderada","alta","muy alta"],"Su adaptación a departamento se califica como "],
 ["good_with_children",["muy baja","baja","moderada","alta","muy alta"],"La tendencia de convivencia con niños se califica como "],
 ["good_with_dogs",["muy baja","baja","moderada","alta","muy alta"],"La tendencia de convivencia con otros perros se califica como "],
 ["barking",["muy baja","baja","moderada","alta","muy alta"],"La tendencia a ladrar se califica como "],
 ["grooming",["muy bajas","bajas","moderadas","altas","muy altas"],"Sus necesidades de aseo se califican como "]
 ];
 for(const [k,labels,prefix] of scales){const n=t[k];if(Number.isInteger(n)&&n>=1&&n<=5)parts.push(prefix+labels[n-1]+" ("+n+"/5).")}
 return {text:parts.length?parts.join(" "):"No hay suficientes características registradas para elaborar un resumen en español.",kind:parts.length?"summary":"unavailable",original};
}

/* Resumen breve en español, construido exclusivamente con atributos del registro. */
const briefTemperament=new Map(Object.entries({
 affectionate:"cariñoso",loving:"cariñoso",friendly:"amistoso",gentle:"gentil",calm:"tranquilo",quiet:"tranquilo",playful:"juguetón",lively:"vivaz",spirited:"animado",intelligent:"inteligente",smart:"inteligente",loyal:"leal",devoted:"devoto",independent:"independiente",sociable:"sociable",outgoing:"extrovertido",alert:"alerta",active:"activo",energetic:"enérgico",confident:"seguro",curious:"curioso",patient:"paciente",adaptable:"adaptable",easygoing:"relajado","easy-going":"relajado","laid-back":"relajado",relaxed:"relajado",docile:"dócil",obedient:"obediente",sensitive:"sensible",reserved:"reservado",protective:"protector",brave:"valiente",courageous:"valiente",watchful:"vigilante","fun-loving":"juguetón",placid:"apacible",mellow:"apacible","self-reliant":"independiente"
}));
const joinES=items=>items.length<2?items.join(""):items.slice(0,-1).join(", ")+" y "+items.at(-1);
export function breedBrief(b){
 const t=b?.traits||{},sentences=[];
 const size=({mini:"mini",small:"pequeño",medium:"mediano",large:"grande",giant:"gigante"})[sizeClass(b)];
 const energy=Number.isInteger(t.energy)&&t.energy>=1&&t.energy<=5?["muy baja","baja","moderada","alta","muy alta"][t.energy-1]:null;
 if(size||energy)sentences.push("Perro "+[size?"de tamaño "+size:null,energy?"de energía "+energy:null].filter(Boolean).join(" y ")+".");
 const tags=Array.isArray(t.temperament)?[...new Set(t.temperament.filter(x=>typeof x==="string").map(x=>briefTemperament.get(x.trim().toLowerCase())).filter(Boolean))].slice(0,3):[];
 if(tags.length)sentences.push("Su temperamento registrado es "+joinES(tags)+".");
 const exercise=Number.isFinite(t.exercise_minutes)&&t.exercise_minutes>0?t.exercise_minutes:null;
 const grooming=Number.isInteger(t.grooming)&&t.grooming>=1&&t.grooming<=5?["muy bajas","bajas","moderadas","altas","muy altas"][t.grooming-1]:null;
 if(exercise!==null)sentences.push("El catálogo indica "+exercise+" min de ejercicio al día"+(grooming?" y necesidades de aseo "+grooming:"")+".");
 else if(grooming)sentences.push("Sus necesidades de aseo son "+grooming+".");
 return sentences.join(" ")||"Consulta la ficha original de esta raza: no hay suficientes rasgos registrados para resumirla.";
}
