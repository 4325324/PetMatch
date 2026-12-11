import assert from "node:assert/strict";
import {traitCards,traitLevel,criterionValues} from "../js/presentation.mjs";
assert.equal(traitCards.length,10);
for(const [key,,,labels] of traitCards){
 assert.equal(labels.length,5);
 for(let level=1;level<=5;level++)assert.deepEqual(traitLevel(key,level),{level,label:labels[level-1]});
 for(const value of [null,undefined,0,6,NaN,"2"])assert.deepEqual(traitLevel(key,value),{level:null,label:"Sin dato"});
}
assert.equal(traitLevel("barking",2).label,"Baja");
assert.equal(traitLevel("shedding",4).label,"Abundante");
assert.equal(traitLevel("trainability",5).label,"Muy fácil");
console.log("Escalas cualitativas: OK");
