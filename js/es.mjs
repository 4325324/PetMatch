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
 const size={small:"pequeño",medium:"mediano",large:"grande"}[b.size];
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
