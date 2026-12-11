// Native public Facebook search: no provider request, no scraping, no location guarantee.
const english=new Set(["us","ca","ag","bs","bb","bz","dm","gd","gy","jm","kn","lc","vc","tt"]);
const clean=v=>String(v??"").trim().replace(/\s+/g," ").slice(0,100);
export function facebookSearchLinks({breed,country,countryCode,state="",city="",mode="both"}){
 const name=clean(breed),nation=clean(country);
 if(!name||!nation||!clean(state)||!["sale","adoption","both"].includes(mode))return [];
 const language=countryCode==="br"?"pt":countryCode==="ht"?"fr":countryCode==="sr"?"nl":english.has(countryCode)?"en":"es";
 const words={es:{sale:"perros en venta",adoption:"perros en adopción"},en:{sale:"dogs for sale",adoption:"dogs for adoption"},pt:{sale:"cães à venda",adoption:"cães para adoção"},fr:{sale:"chiens à vendre",adoption:"chiens à adopter"},nl:{sale:"honden te koop",adoption:"honden ter adoptie"}}[language];
 const combined={es:"venta adopción",en:"sale adoption",pt:"venda adoção",fr:"vente adoption",nl:"verkoop adoptie"};
 const query=[name,mode==="both"?combined[language]:words[mode],clean(city),clean(state),nation].filter(Boolean).join(" ");
 return [{kind:mode,query,url:"https://www.facebook.com/search/posts/?q="+encodeURIComponent(query)}];
}
