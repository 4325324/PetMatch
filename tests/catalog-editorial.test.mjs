import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {catalogHistory,historyCount,historyNames} from "../js/catalog-history.mjs";
const app=readFileSync(new URL("../js/app.mjs",import.meta.url),"utf8");
const section=app.slice(app.indexOf("function catalogCard("),app.indexOf("function options(chosen"));
assert.match(section,/map\(catalogCard\)/);
assert.match(section,/originES\(b.origin\)/);
assert.match(section,/breedBrief\(b\)/);
assert.doesNotMatch(section,/data-(?:detail|add|reason|find|budget|enrich)/);
assert.equal(historyCount,283);
assert.equal(historyNames.length,283);
assert.equal(new Set(historyNames.map(name=>catalogHistory({name}).text)).size,283);
for(const name of historyNames){const h=catalogHistory({name});assert.ok(h.text.length>=190,name);assert.equal(h.paragraphs.length,2,name);assert.ok(h.paragraphs[1].length>=80,name);assert.equal(h.url,null);assert.equal(h.kind,"editorial");}
assert.equal(catalogHistory({name:"Unknown breed"}),null);
assert.equal(catalogHistory({name:"Pug",sources:[{title:"Breed history",url:"https://example.org/pug"}]}).url,"https://example.org/pug");
assert.match(catalogHistory({name:"Löwchen"}).text,/origen/);
console.log("283 reseñas individuales; catálogo exclusivamente informativo; referencias disponibles sin inventar enlaces.");
