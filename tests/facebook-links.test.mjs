import assert from "node:assert/strict";
import {facebookSearchLinks} from "../js/facebook-links.mjs";
const base={breed:"Pug",country:"México",countryCode:"mx",state:"Baja California",city:"Mexicali",mode:"both"};
for(const breed of ["Pug","Beagle","Gran Danés","Pastor Alemán","Chihuahua"]){
 const links=facebookSearchLinks({...base,breed});
 assert.equal(links.length,1);
 assert.equal(links[0].kind,"both");
 assert.ok(links[0].query.includes("venta adopción"));
 for(const link of links){assert.ok(link.query.includes(breed));assert.ok(link.query.endsWith("Mexicali Baja California México"));assert.equal(decodeURIComponent(link.url.split("?q=")[1]),link.query);}
}
assert.deepEqual(facebookSearchLinks({...base,mode:"sale",state:"",city:""}),[]);
assert.equal(facebookSearchLinks({...base,mode:"adoption",country:"United States",countryCode:"us",state:"California",city:"San Diego"})[0].query,"Pug dogs for adoption San Diego California United States");
assert.equal(facebookSearchLinks({...base,mode:"adoption",country:"Brasil",countryCode:"br",state:"São Paulo",city:"Campinas"})[0].query,"Pug cães para adoção Campinas São Paulo Brasil");
assert.deepEqual(facebookSearchLinks({...base,breed:""}),[]);
console.log("Facebook: enlaces por raza, modalidad, país, estado y ciudad correctos.");

assert.equal(facebookSearchLinks({...base,country:"United States",countryCode:"us",state:"California",city:""})[0].query,"Pug sale adoption California United States");
assert.equal(facebookSearchLinks({...base,country:"Brasil",countryCode:"br",state:"São Paulo",city:""})[0].query,"Pug venda adoção São Paulo Brasil");

// General and Facebook searches have independent regional controls.
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const general=html.match(/<form id="listingForm"[\s\S]*?<\/form>/)[0];
const fb=html.match(/<section class="facebook-direct"[\s\S]*?<\/section>/)[0];
for(const id of ["listingState","listingRegion"]){assert.ok(general.includes('id="'+id+'"'));assert.ok(!fb.includes('id="'+id+'"'));}
for(const id of ["facebookState","facebookRegion","facebookCity"]){assert.ok(!general.includes('id="'+id+'"'));assert.ok(fb.includes('id="'+id+'"'));}
const source=readFileSync(new URL("../js/listings.mjs",import.meta.url),"utf8");
assert.ok(source.includes('city:"",state:selectedState(),start:0'));
assert.ok(source.includes('state:facebookState(),city:fbCity.value'));
