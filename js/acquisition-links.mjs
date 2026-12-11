export function acquisitionName(breed){return /^(german shepherd( dog)?)$/i.test(breed)?"Pastor alemán":/^great dane$/i.test(breed)?"Gran Danés":breed;}
export function acquisitionLinks({breed,country,countryCode,state="",mode="both"}){
 if(!breed||!country||!["sale","adoption","both"].includes(mode))return [];
 const name=acquisitionName(breed),zone=[state,country].filter(Boolean).join(", "),mex=countryCode==="mx";
 const search=q=>"https://www.google.com/search?q="+encodeURIComponent(q);
 const maps=q=>"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(q);
 const out=[],add=(kind,title,description,url)=>out.push({kind,title,description,url});
 if(mode!=="adoption"){
  add("sale","Criaderos en Google Maps","Buscar criaderos de "+name+" en "+zone,maps("Criaderos de perros "+name+", "+zone));
  add("sale","Buscar anuncios de venta","Publicaciones de "+name+" en "+zone,search(name+" cachorros venta "+zone));
  if(mex){add("sale","Federación Canófila Mexicana","Buscar camadas de "+name+"; ubicación y disponibilidad por confirmar.",search("site:fcm.mx/cachorros/ "+name+" "+zone));add("sale","Directorio de criaderos FCM","Directorio nacional; consulta raza y ubicación.","https://fcm.mx/products-category/criaderos/");if(name==="Pastor alemán")add("sale","Club Canófilo Mexicano del Pastor Alemán","Contactos especializados en México.","https://ccmpa.org/");}
 }
 if(mode!=="sale"){
  add("adoption","Refugios en Google Maps","Buscar centros de adopción en "+zone,maps("Refugios y centros de adopción de perros, "+zone));
  add("adoption","Buscar perros en adopción","Publicaciones de "+name+" en "+zone,search(name+" adopción perros "+zone));
  if(mex){add("adoption","BuscaFuska","Directorio nacional de albergues; consulta ubicación.","https://buscafuska.com/shelters");add("adoption","FoundNa","Catálogo de perros en adopción; consulta raza y ubicación.","https://foundna.com/adopcion/?especie=perro");}
 }
 return out;
}
