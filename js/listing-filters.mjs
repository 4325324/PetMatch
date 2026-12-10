// Pure functions for evidence-based search filters, not availability verification.
export const normalizeText=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export const hasTerm=(text,term)=>!!normalizeText(term)&&(" "+normalizeText(text)+" ").includes(" "+normalizeText(term)+" ");
const any=(text,terms)=>terms.some(t=>hasTerm(text,t));
export const MX_STATES=["Aguascalientes","Baja California","Baja California Sur","Campeche","Chiapas","Chihuahua","Ciudad de México","Coahuila","Colima","Durango","Estado de México","Guanajuato","Guerrero","Hidalgo","Jalisco","Michoacán","Morelos","Nayarit","Nuevo León","Oaxaca","Puebla","Querétaro","Quintana Roo","San Luis Potosí","Sinaloa","Sonora","Tabasco","Tamaulipas","Tlaxcala","Veracruz","Yucatán","Zacatecas"];
export const US_STATES=["Alabama","Alaska","Arizona","Arkansas","California","Colorado","Connecticut","Delaware","District of Columbia","Florida","Georgia","Hawaii","Idaho","Illinois","Indiana","Iowa","Kansas","Kentucky","Louisiana","Maine","Maryland","Massachusetts","Michigan","Minnesota","Mississippi","Missouri","Montana","Nebraska","Nevada","New Hampshire","New Jersey","New Mexico","New York","North Carolina","North Dakota","Ohio","Oklahoma","Oregon","Pennsylvania","Rhode Island","South Carolina","South Dakota","Tennessee","Texas","Utah","Vermont","Virginia","Washington","West Virginia","Wisconsin","Wyoming"];
const US_CODES="AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");
const US_CITY_STATES={"Los Angeles":"California","San Diego":"California","San Francisco":"California","Palmdale":"California","Sacramento":"California","Las Vegas":"Nevada","Phoenix":"Arizona","Houston":"Texas","Dallas":"Texas","Miami":"Florida","Chicago":"Illinois","New York City":"New York","Seattle":"Washington"};
function usStatePresent(text,state){
 const idx=US_STATES.indexOf(state);if(idx<0)return false;
 // Do not treat generic two-letter words such as "in" or "or" as state codes.
 const code=US_CODES[idx],raw=String(text??"");
 const postal=new RegExp(",\\s*"+code+"(?=\\b)(?:\\s+\\d{5})?").test(raw);
 const full=hasTerm(text,state)&&!(state==="Virginia"&&hasTerm(text,"West Virginia"))&&!(state==="Georgia"&&!postal&&!/Georgia,?\s+(?:USA|United States)/i.test(raw)&&!/\b[A-Za-z .]+,\s*Georgia\b/.test(raw));
 return full||postal;
}
const stateAliases={"Baja California":["B.C.","BC"],"Baja California Sur":["B.C.S.","BCS"],"Ciudad de México":["CDMX","Distrito Federal","Mexico City"],"Estado de México":["Edomex","Estado de Mexico"],"Nuevo León":["N.L."],"Quintana Roo":["Q. Roo"]};
const knownCityState={"San Felipe":"Baja California","San Quintín":"Baja California","Playas de Rosarito":"Baja California","Hermosillo":"Sonora","Guadalajara":"Jalisco","Monterrey":"Nuevo León","Culiacán":"Sinaloa","Mazatlán":"Sinaloa","Ciudad Juárez":"Chihuahua","Mexicali":"Baja California","Tijuana":"Baja California","Ensenada":"Baja California","Tecate":"Baja California","Rosarito":"Baja California","La Paz":"Baja California Sur","Cabo San Lucas":"Baja California Sur","San José del Cabo":"Baja California Sur"};
const internationalCities={ca:["Toronto","Montreal","Vancouver","Calgary","Ottawa","Edmonton"],es:["Madrid","Barcelona","Valencia","Sevilla","Zaragoza","Málaga"],ar:["Buenos Aires","Rosario","Mendoza","Mar del Plata"],co:["Bogotá","Medellín","Cali","Barranquilla"],cl:["Santiago de Chile","Valparaíso","Concepción"],pe:["Lima","Arequipa","Cusco"],br:["São Paulo","Rio de Janeiro","Brasília","Curitiba"],gb:["London","Manchester","Birmingham","Edinburgh","Glasgow"],fr:["Paris","Lyon","Marseille","Toulouse"],de:["Berlin","Hamburg","Munich","München","Frankfurt am Main"],au:["Sydney","Melbourne","Brisbane","Perth","Adelaide"]};
const countryNames={mx:["México","Mexico"],us:["United States","Estados Unidos","USA"],ca:["Canada","Canadá"],es:["España","Spain"],ar:["Argentina"],co:["Colombia"],cl:["Chile"],pe:["Perú","Peru"],br:["Brasil","Brazil"],gb:["United Kingdom","Reino Unido","UK"],fr:["France","Francia"],de:["Germany","Alemania","Deutschland"],au:["Australia"]};
function statePresent(text,state){
 if(!state)return true;
 if(state==="Baja California"&&hasTerm(text,"Baja California Sur"))return false;
 return any(text,[state,...(stateAliases[state]||[])]);
}
export function locationEvidence(text,{city="",state="",country="mx"}={}){
 const cityOk=!city||hasTerm(text,city);
 const cityMap=country==="mx"?knownCityState:country==="us"?US_CITY_STATES:{};
 const inferredState=Object.entries(cityMap).find(([c])=>normalizeText(c)===normalizeText(city))?.[1];
 const cityImplies=!!city&&cityOk&&inferredState===state;
 const present=s=>country==="us"?usStatePresent(text,s):statePresent(text,s);
 const mentionedCities=Object.entries(cityMap).filter(([c])=>hasTerm(text,c));
 const inferredRegion=!!state&&mentionedCities.some(([,s])=>normalizeText(s)===normalizeText(state));
 const stateOk=!state||present(state)||cityImplies||inferredRegion;
 const regions=country==="mx"?MX_STATES:country==="us"?US_STATES:[];
 const wrongState=!!state&&regions.some(s=>s!==state&&!(s==="Baja California"&&state==="Baja California Sur")&&present(s))&&!present(state);
 const wrongCity=!!city&&!cityOk&&(Object.keys(cityMap).some(c=>hasTerm(text,c))||(internationalCities[country]||[]).some(c=>hasTerm(text,c)));
 const otherCityRegion=!!state&&mentionedCities.length>0&&!inferredRegion&&!present(state);
 const knownConflict=wrongState||wrongCity||otherCityRegion||!!(state&&city&&inferredState&&normalizeText(state)!==normalizeText(inferredState));
 const regionEvidence=regions.some(s=>present(s))||mentionedCities.length>0;
 const countryText=country==="mx"?String(text).replace(/\bNew Mexico\b/gi,""):country==="us"?String(text).replace(/\bBaja California(?: Sur)?\b/gi,""):text;
 const foreignMexico=country==="us"&&any(String(text).replace(/\bNew Mexico\b/gi,""),["México","Mexico","Baja California","Baja California Sur"])&&!any(text,countryNames.us);
 const foreignUS=country==="mx"&&any(text,["United States","USA","Estados Unidos","New Mexico"])&&!any(countryText,["México","Mexico"]);
 const foreignCountry=country!=="world"&&Object.entries(countryNames).some(([k,names])=>k!==country&&any(countryText,names))&&!any(countryText,countryNames[country]||[]);
 const foreign=foreignMexico||foreignUS||foreignCountry;
 const internationalCity=!!city&&cityOk&&(internationalCities[country]||[]).some(x=>normalizeText(x)===normalizeText(city));
 const regionOnly=country==="us"?US_STATES.some(s=>usStatePresent(countryText,s)):country==="mx"&&regionEvidence;
 const countryOk=!foreign&&(country==="world"||any(countryText,countryNames[country]||[])||regionOnly||!!city&&cityOk&&!!inferredState||internationalCity);

 return {match:cityOk&&stateOk&&countryOk&&!knownConflict,conflict:!!(knownConflict||foreign),cityOk,stateOk,countryOk};
}
export function assessListing(d,filters){
 const {mode,breed="",aliases=[],city="",state="",country="mx"}=filters;
 const maps=["breeders","shelters"].includes(mode);
 const text=maps?[d.title,d.category,...(Array.isArray(d.categories)?d.categories:[]),d.description].join(" "):[d.title,d.snippet].join(" ");
 const shipping=/\b(?:env[ií]os? a|shipping to|delivery to|enviamos a|entrega en)\b/i;
 const locationText=maps?[d.address,d.country].join(" "):[d.title,String(d.snippet??"").split(shipping)[0]].join(" ");
 const location=locationEvidence(locationText,{city,state,country});
 const breedMatch=!breed||any(text,[breed,...aliases]);
 const sale=any(text,["en venta","a la venta","se vende","se venden","venta de","for sale","puppies available","available puppies","camada disponible","cachorros disponibles","vendo","venta","venda","filhotes disponíveis","à vendre","chiots disponibles","zu verkaufen","Welpen verfügbar","verkauf","vendo","vendemos","venta","comprar","disponibles","disponible","listos para entrega","available","kaufen"]);
 const adoption=any(text,["en adopción","adopción","adoptar","adopta","adoption","adopt","adoção","vermittlung","tierheim"]);
 const breeders=any(text,["criadero","criaderos","criador","criadora","criadores","criadora de perros","dog breeder","breeder","breeders","kennel","élevage","zucht","hundezüchter","canil"]);
 const shelters=any(text,["refugio","refugios","rescate","protectora","animal shelter","dog shelter","rescue","adoption center","centro de adopción","abrigo","tierheim","refuge"]);
 const educational=any(d.title,["cuánto cuesta","cuánto cuestan","precio promedio","guía","how much","price guide","características de la raza","breed information","breed characteristics","consejos","qué saber","what to know","directorio de criaderos","breeder directory"]);
 const breederOffer=any(text,["criadero","criador","breeder","kennel","camada","camadas","puppies","cachorros","cachorritos","cachorritas","filhotes","chiots","welpen"])&&any(text,[breed,...aliases]);
 const kindOk=mode==="sale"?(sale||breederOffer)&&!educational:mode==="adoption"?adoption&&!educational:mode==="breeders"?breeders:mode==="shelters"?shelters:mode==="fcm"?breeders||any(text,["camada","camadas"]):true;
 const titleAdoption=any(d.title,["en adopción","adopción","adoptar","adopta","adoption","adopt","adoção","vermittlung"]);
 const titleSale=any(d.title,["en venta","a la venta","se vende","se venden","venta","vendo","for sale","venda","à vendre","verkauf"]);
 const accessories=any(d.title,["peluche","disfraz","figura","llavero","camiseta","taza","juguete","toy figurine","plush","accesorios","croquetas","collar para","ropa para","dog food","stuffed animal","figurine","keychain","puppy training","adiestramiento","servicio de monta","stud service","dog supplies"]);
 const opposite=mode==="sale"&&(adoption&&!sale||titleAdoption&&!titleSale)||mode==="adoption"&&(sale&&!adoption||titleSale&&!titleAdoption)||mode==="breeders"&&shelters&&!breeders||mode==="shelters"&&breeders&&!shelters;
 const homePage=/^https?:\/\/[^/?#]+\/?(?:#.*)?$/i.test(String(d.url??""))&&!sale&&!breederOffer;
 const notSale=mode==="sale"&&any(text,["no está en venta","no están en venta","no se vende","no se venden","not for sale","no puppies available","sin cachorros disponibles","sold out","agotado","todos vendidos"]);
 const shippingOnly=mode==="sale"&&!!city&&shipping.test(text)&&!location.cityOk;
 const serviceOnly=any(d.title,["veterinaria","veterinario","veterinary clinic","animal hospital","veterinarian","pet grooming","estética canina","clínica veterinaria","hotel canino","dog boarding"])&&!breederOffer&&!any(text,["cachorros en venta","perros en venta","puppies for sale","camada disponible"]);
 if(opposite||location.conflict||educational||accessories||homePage||notSale||shippingOnly||serviceOnly||!kindOk)return {level:"exclude",reasons:["Tipo o ubicación no corresponde"]};
 const reasons=[];
 if(mode==="sale"&&!sale)reasons.push("Consultar disponibilidad");
 if(!location.match)reasons.push("Ubicación exacta no comprobada");
 if(!breedMatch&&!maps)reasons.push("Raza no identificada en la publicación");
 return {level:reasons.length?"uncertain":"match",reasons,breedMatch,location};
}
export function adoptionAssessment(d,filters){
 const loc=locationEvidence([d.refugio?.ciudad,d.refugio?.estado,"México"].join(" "),filters);
 const match=!filters.breed||[filters.breed,...(filters.aliases||[])].some(n=>normalizeText(n)===normalizeText(d.raza));
 const coexist=filters.filter&&((filters.kids&&d.convivencia?.ninos!==true)||(filters.dogs&&d.convivencia?.perros!==true));
 if(d.especie!=="perro"||coexist||loc.conflict)return {level:"exclude",reasons:["No cumple filtro de convivencia o ubicación"]};
 const reasons=[];if(!loc.match)reasons.push("Ubicación exacta no comprobada");if(!match)reasons.push("Raza declarada diferente o sin confirmar");
 return {level:reasons.length?"uncertain":"match",reasons,breedMatch:match,location:loc};
}
