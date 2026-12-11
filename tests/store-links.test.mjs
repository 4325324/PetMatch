import assert from "node:assert/strict";
import {localBranches,branchMap,mapsSearch} from "../js/stores.mjs";
const rows=localBranches("Petco México","Mexicali","Baja California");
assert.equal(rows.length,2);
assert.ok(branchMap(rows[0]).includes("query_place_id=ChIJQ0UiNuBx14AR4wa5D1dNY-k"));
assert.ok(branchMap(rows[1],true).includes("1400"));
assert.equal(localBranches("Walmart","Mexicali","Baja California").length,0);
assert.equal(localBranches("Petco","Tijuana","Baja California").length,0);
console.log("Sucursales y enlaces: OK");
