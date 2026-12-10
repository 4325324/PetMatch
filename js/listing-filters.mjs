// Pure functions for evidence-based search filters, not availability verification.
export const normalizeText=s=>String(s??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export const hasTerm=(text,term)=>!!normalizeText(term)&&(" "+normalizeText(text)+" ").includes(" "+normalizeText(term)+" ");
const any=(text,terms)=>terms.some(t=>hasTerm(text,t));
export const MX_STATES=["Aguascalientes","Baja California","Baja California Sur","Campeche","Chiapas","Chihuahua","Ciudad de México","Coahuila","Colima","Durango","Estado de México","Guanajuato","Guerrero","Hidalgo","Jalisco","Michoacán","Morelos","Nayarit","Nuevo León","Oaxaca","Puebla","Querétaro","Quintana Roo","San Luis Potosí","Sinaloa","Sonora","Tabasco","Tamaulipas","Tlaxcala","Veracruz","Yucatán","Zacatecas"];
const stateAliases={"Baja California":["B.C.","BC"],"Baja California Sur":["B.C.S.","BCS"],"Ciudad de México":["CDMX","Distrito Federal","Mexico City"],"Estado de México":["Edomex","Estado de Mexico"],"Nuevo León":["N.L."],"Quintana Roo":["Q. Roo"]};
const knownCityState={"Mexicali":"Baja California","Tijuana":"Baja California","Ensenada":"Baja California","Tecate":"Baja California","Rosarito":"Baja California","La Paz":"Baja California Sur","Cabo San Lucas":"Baja California Sur","San José del Cabo":"Baja California Sur"};
const countryNames={mx:["México","Mexico"],us:["United States","Estados Unidos","USA"],ca:["Canada","Canadá"],es:["España","Spain"],ar:["Argentina"],co:["Colombia"],cl:["Chile"],pe:["Perú","Peru"],br:["Brasil","Brazil"],gb:["United Kingdom","Reino Unido","UK"],fr:["France","Francia"],de:["Germany","Alemania","Deutschland"],au:["Australia"]};
function statePresent(text,state){
 if(!state)return true;
 if(state==="Baja California"&&hasTerm(text,"Baja California Sur"))return false;
 return any(text,[state,...(stateAliases[state]||[])]);
}
export function locationEvidence(text,{city="",state="",country="mx"}={}){
 const cityOk=!city||hasTerm(text,city);
 const cityImplies=country==="mx"&&cityOk&&Object.entries(knownCityState).some(([c,s])=>normalizeText(c)===normalizeText(city)&&s===state);
 const stateOk=!state||statePresent(text,state)||cityImplies;
 const wrongState=country==="mx"&&state&&MX_STATES.some(s=>s!==state&&!(s==="Baja California"&&state==="Baja California Sur")&&hasTerm(text,s))&&!statePresent(text,state);
 const wrongCity=country==="mx"&&city&&!cityOk&&Object.keys(knownCityState).some(c=>hasTerm(text,c));
 const knownConflict=wrongState||wrongCity;
 const countryOk=country==="world"||any(text,countryNames[country]||[])||country==="mx"&&(stateOk&&!!state||cityOk&&Object.keys(knownCityState).some(c=>normalizeText(c)===normalizeText(city)));
 return {match:cityOk&&stateOk&&countryOk&&!knownConflict,conflict:!!knownConflict,cityOk,stateOk,countryOk};
}
export function assessListing(d,filters){
 const {mode,breed="",aliases=[],city="",state="",country="mx"}=filters;
 const maps=["breeders","shelters"].includes(mode);
 const text=maps?[d.title,d.category,...(Array.isArray(d.categories)?d.categories:[]),d.description].join(" "):[d.title,d.snippet].join(" ");
 const location=locationEvidence(maps?[d.address,d.country].join(" "):text,{city,state,country});
 const breedMatch=!breed||any(text,[breed,...aliases]);
 const sale=any(text,["en venta","a la venta","se vende","se venden","venta de","for sale","puppies available","vendo","venta","venda","à vendre","verkauf"]);
 const adoption=any(text,["en adopción","adopción","adoptar","adopta","adoption","adopt","adoção","vermittlung","tierheim"]);
 const breeders=any(text,["criadero","criaderos","criador","criadora","criadores","criadora de perros","dog breeder","breeder","breeders","kennel","élevage","zucht","hundezüchter","canil"]);
 const shelters=any(text,["refugio","refugios","rescate","protectora","animal shelter","dog shelter","rescue","adoption center","centro de adopción","abrigo","tierheim","refuge"]);
 const educational=any(d.title,["cuánto cuesta","cuánto cuestan","precio promedio","guía","how much","price guide","características de la raza"]);
 const kindOk=mode==="sale"?sale&&!educational:mode==="adoption"?adoption&&!educational:mode==="breeders"?breeders:mode==="shelters"?shelters:mode==="fcm"?breeders||any(text,["camada","camadas"]):true;
 const titleAdoption=any(d.title,["en adopción","adopción","adoptar","adopta","adoption","adopt","adoção","vermittlung"]);
 const titleSale=any(d.title,["en venta","a la venta","se vende","se venden","venta","vendo","for sale","venda","à vendre","verkauf"]);
 const accessories=any(d.title,["peluche","disfraz","figura","llavero","camiseta","taza","juguete","toy figurine","plush","accesorios","croquetas","collar para","ropa para"]);
 const opposite=mode==="sale"&&(adoption&&!sale||titleAdoption&&!titleSale)||mode==="adoption"&&(sale&&!adoption||titleSale&&!titleAdoption)||mode==="breeders"&&shelters&&!breeders||mode==="shelters"&&breeders&&!shelters;
 if(opposite||location.conflict||educational||accessories||!kindOk)return {level:"exclude",reasons:["Tipo o ubicación no corresponde"]};
 const reasons=[];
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
