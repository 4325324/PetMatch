// Dates describe publication, not when a search result was collected.
const norm=v=>String(v??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
const day=86400000;
export function publicationTime(value,now=Date.now()){
 const x=norm(value);if(!x||/referencia|consultad|indexed|crawled|updated|actualizad/.test(x))return null;
 if(/^(?:hoy|today|just now|ahora mismo)$/.test(x))return now;
 if(/^(ayer|yesterday)$/.test(x))return now-day;
 const relative=x.match(/^(?:hace\s+)?(\d+)\s*(minutos?|minutes?|horas?|hours?|dias?|days?|semanas?|weeks?|mes(?:es)?|months?|anos?|years?)(?:\s+ago)?$/);
 if(relative){const n=+relative[1],unit=relative[2];return now-n*(/^(min)/.test(unit)?60000:/^(hor|hour)/.test(unit)?3600000:/^(dia|day)/.test(unit)?day:/^(sem|week)/.test(unit)?7*day:/^(mes|month)/.test(unit)?31*day:366*day)}
 let y,m,d;const iso=x.match(/^(\d{4})-(\d{2})-(\d{2})(?:t.*)?$/),dmy=x.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
 const months={ene:1,jan:1,feb:2,mar:3,abr:4,apr:4,may:5,jun:6,jul:7,ago:8,aug:8,sep:9,oct:10,nov:11,dic:12,dec:12};
 const named=x.match(/^(\d{1,2})\s+(?:de\s+)?([a-z]+)\.?(?:\s+de)?[ ,]+(\d{4})$/),english=x.match(/^([a-z]+)\.?\s+(\d{1,2}),?\s+(\d{4})$/);
 if(iso)[y,m,d]=iso.slice(1).map(Number);else if(dmy){d=+dmy[1];m=+dmy[2];y=+dmy[3]}else if(named){d=+named[1];m=months[named[2].slice(0,3)];y=+named[3]}else if(english){m=months[english[1].slice(0,3)];d=+english[2];y=+english[3]}else return null;
 if(!m||!d||!y)return null;const t=Date.UTC(y,m-1,d),dt=new Date(t);return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?t:null;
}
export function listingFreshness(row,now=Date.now()){
 if(row._place||row._shelter)return {kind:"contact",time:null};
 const url=norm(row.url),title=norm(row.title),snippet=norm(row.snippet),text=title+" "+snippet;
 let individualProvider=false;try{const u=new URL(row.url);individualProvider=(/^(?:www\.)?adoptist\.com$/i.test(u.hostname)&&/^\/listing\/[^/]+\/?$/.test(u.pathname))||(/^(?:www\.)?petzlover\.com$/i.test(u.hostname)&&/^\/mx\/[^/]+-en-venta-en-[^/]+-\d+\/?$/i.test(decodeURIComponent(u.pathname)));}catch{}
 const individual=individualProvider||row._individual||row._social||/(?:facebook\.com|fb\.watch)\/.*(?:\/posts\/|\/permalink\/|\/reels?\/|\/videos\/|\/share\/|\.php|\/photos?\/)|\/(?:item|pets|clasificados)\//.test(url)||/adoptaunamascota\.com\.mx\/perros\//.test(url);
 // A permanent breeder page is a contact even when it advertises a litter; individual posts never get this exception.
 const breeder=!individual&&row._mode!=="adoption"&&/\b(?:criadero|criadores|criador|breeder|kennel|canil)\b/.test(text);
 const directory=!individual&&(/mundimascota\.com\.mx\/perros-raza\/|petzlover\.com\/.*(?:for-sale|en-venta|sale|venta|adoption)|\/perros-raza\//.test(url)||/\b(?:pagina de anuncios|clasificados de|browse \d+\+ listings)\b/.test(text));
 if(breeder||directory)return {kind:breeder?"breeder":"directory",time:null};
 const value=row._catalog?(row.fecha_publicacion||row.publicado_en||row.created_at||row.fecha_creacion):row.date;
 const time=publicationTime(value,now);
 if(time!==null&&time<=now+day&&now-time<=90*day)return {kind:"recent",time};
 if(row._catalog&&time===null)return {kind:"catalog",time:null};
 return {kind:time===null?"undated":"expired",time};
}
export function titleMatchesDirectory(row,breed,aliases=[]){
 const t=norm(row.title).replace(/[^a-z0-9]+/g," ");
 return [breed,...aliases].some(n=>{const v=norm(n).replace(/[^a-z0-9]+/g," ").trim();return v&&(" "+t+" ").includes(" "+v+" ")});
}
