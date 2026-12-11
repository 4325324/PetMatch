// Mexican public sources. Search links are not verified listings or guarantees.
const clean=x=>String(x??"").trim().replace(/\s+/g," ").slice(0,100);
const norm=x=>clean(x).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
const names={"german shepherd dog":"Pastor alemán","german shepherd":"Pastor alemán","great dane":"Gran Danés","french bulldog":"Bulldog francés","english bulldog":"Bulldog inglés","miniature schnauzer":"Schnauzer miniatura","giant schnauzer":"Schnauzer gigante","miniature poodle":"Poodle miniatura","toy poodle":"Poodle toy","standard poodle":"Caniche estándar","dachshund":"Perro salchicha","bernese mountain dog":"Boyero de Berna","belgian malinois":"Pastor belga malinois","australian shepherd":"Pastor australiano","cocker spaniel":"Cocker spaniel","siberian husky":"Husky siberiano","american bulldog":"Bulldog americano","saint bernard":"San Bernardo","pomeranian":"Pomerania","bichon frise":"Bichón frisé","rottweiler":"Rottweiler"};
export function acquisitionName(breed){return names[norm(breed)]||clean(breed);}
const saleSources=[
 ["Federación Canófila Mexicana","fcm.mx","https://fcm.mx/socios-con-camada/","Camadas y criadores"],
 ["Perros de México","perrosdemexico.com.mx","https://www.perrosdemexico.com.mx/razas/gcriadores.php","Directorio de criadores"],
 ["Clubes canófilos","perrosdemexico.com.mx/servicios/clubs","https://www.perrosdemexico.com.mx/servicios/clubs/index.php","Directorio de clubes especializados"]
];
const adoptionSources=[
 ["BuscaFuska","mx.buscafuska.com","https://mx.buscafuska.com/","Perros y refugios"],
 ["FoundNa","foundna.com/adopcion","https://foundna.com/adopcion/?especie=perro","Catálogo de adopción"],
 ["Adopta","adopta.com.mx","https://adopta.com.mx/","Mascotas en adopción"],
 ["Cantento","cantento.com","https://cantento.com/","Perros en adopción"],
 ["Lomitos","lomitos.mx","https://lomitos.mx/","Perros en adopción"],
 ["Adoptare","adoptare.org","https://adoptare.org/albergues/listado","Directorio de albergues"],
 ["Petco Adopciones","petco.com.mx/adopcion","https://petco.com.mx/adopcion","Centros y programa de adopción"],
 ["Artic","artic.pet","https://artic.pet/","Plataforma de adopción"],
 ["ResQiu","resqiu.com","https://www.resqiu.com/","Plataforma de adopción"],
 ["Directorio de Refugios","directorioderefugios.mx","https://directorioderefugios.mx/","Refugios por entidad"],
 ["SENASICA","gob.mx/senasica","https://www.gob.mx/senasica/documentos/adopta-un-perro?state=published","Programa de adopción; sede en Estado de México"]
];
export function acquisitionLinks({breed,country,countryCode,state="",mode="both",aliases=[]}){
 if(!clean(breed)||countryCode!=="mx"||!["sale","adoption","both"].includes(mode))return [];
 const name=acquisitionName(breed),zone=[clean(state),"México"].filter(Boolean).join(", ");
 const terms=[...new Set([name,clean(breed),...aliases.map(clean)].filter(Boolean))].slice(0,3);
 const phrase=terms.length>1?"("+terms.map(x=>'"'+x.replace(/"/g,"")+'"').join(" OR ")+")":terms[0];
 const search=q=>"https://www.google.com/search?q="+encodeURIComponent(q);
 const maps=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
 const out=[],add=(kind,title,description,url,home)=>out.push({kind,title,description,url,home});
 if(mode!=="adoption"){
 add("sale","Criaderos en Google Maps","Buscar criaderos de "+name+" en "+zone,maps("Criaderos de perros "+name+", "+zone));
 add("sale","Buscar anuncios de venta","Publicaciones de "+name+" en "+zone,search(phrase+" cachorros venta "+zone));
 add("sale","Clubes especializados por raza","Buscar asociaciones de "+name+" en "+zone,search(phrase+" club canófilo criadores "+zone));
 for(const [title,domain,home,desc] of saleSources)add("sale",title,desc+" · buscar "+name+" en "+zone,search("site:"+domain+" "+phrase+" "+zone),home);
 if(name==="Pastor alemán")add("sale","Club Canófilo Mexicano del Pastor Alemán","Contactos especializados en México.", "https://ccmpa.org/");
 }
 if(mode!=="sale"){
 add("adoption","Refugios en Google Maps","Centros de adopción en "+zone,maps("Refugios y centros de adopción de perros, "+zone));
 add("adoption","Buscar perros en adopción","Publicaciones de "+name+" en "+zone,search(phrase+" perros adopción "+zone));
 add("adoption","Centros municipales de adopción","Consultar centros de bienestar animal en "+zone,search("centro municipal bienestar animal adopción perros "+zone));
 for(const [title,domain,home,desc] of adoptionSources)add("adoption",title,desc+" · buscar "+name+" en "+zone,search("site:"+domain+" "+phrase+" adopción "+zone),home);
 }
 return out;
}
