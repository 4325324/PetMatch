// Public Dog API examples: https://dogapi.dog/breeds/pug and https://dogapi.dog/breeds/great-dane
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalize,rank,evaluate} from "../js/engine.mjs";
import {selectRecommendations} from "../js/coverage-gate.mjs";
import {matchingOffers,buildFoodQuery} from "../js/budget.mjs";
import {classifyOffer} from "../js/care.mjs";
import {listingAliases,adoptionParams} from "../js/listings.mjs";
import {listingReferences} from "../js/listing-references.mjs";
import {assessListing} from "../js/listing-filters.mjs";
const profiles=[
  {
    "home": "apartment",
    "activity": 2,
    "minutes": 45,
    "alone": "under2",
    "training": "daily",
    "experience": "experienced",
    "kids": false,
    "dogs": false,
    "climate": "mild",
    "companion": "social",
    "size": "small",
    "noise": "low",
    "grooming": "low",
    "shedding": "any",
    "drooling": "low",
    "visitors": "any"
  },
  {
    "home": "house",
    "activity": 4,
    "minutes": 120,
    "alone": "under2",
    "training": "frequent",
    "experience": "experienced",
    "kids": false,
    "dogs": false,
    "climate": "mild",
    "companion": "social",
    "size": "large",
    "noise": "medium",
    "grooming": "low",
    "shedding": "any",
    "drooling": "any",
    "visitors": "any"
  }
];
const breeds=[
  {
    "id": "a6ea38ed-f692-478e-af29-378d0e2cc270",
    "attributes": {
      "name": "Pug",
      "male_weight": {
        "min": 6,
        "max": 8
      },
      "female_weight": {
        "min": 6,
        "max": 8
      },
      "traits": {
        "energy": 2,
        "barking": 2,
        "drooling": 2,
        "grooming": 2,
        "shedding": 4,
        "temperament": [
          "charming",
          "mischievous",
          "loving",
          "stubborn",
          "playful"
        ],
        "trainability": 3,
        "good_with_dogs": 4,
        "exercise_minutes": 30,
        "apartment_friendly": 5,
        "good_with_children": 5,
        "good_with_strangers": 5
      }
    }
  },
  {
    "id": "eb5988dd-6ffe-453f-9ded-206c9a9026ed",
    "attributes": {
      "name": "Great Dane",
      "male_weight": {
        "min": 54,
        "max": 79
      },
      "female_weight": {
        "min": 50,
        "max": 64
      },
      "traits": {
        "energy": 3,
        "barking": 2,
        "drooling": 4,
        "grooming": 1,
        "shedding": 3,
        "temperament": [
          "Gentle",
          "Friendly",
          "Patient",
          "Confident",
          "Dependable",
          "Spirited"
        ],
        "trainability": 4,
        "good_with_dogs": 4,
        "exercise_minutes": 60,
        "apartment_friendly": 2,
        "good_with_children": 4,
        "good_with_strangers": 3
      }
    }
  }
].map(normalize);
const data=JSON.parse(readFileSync(new URL("../data/prices.json",import.meta.url)));
for(let i=0;i<2;i++){
 const p=profiles[i],b=breeds[i],rows=selectRecommendations(p,rank(p,breeds)).eligible;
 assert.equal(rows[0]?.breed.id,b.id);
 assert.equal(rows.length,1);
 assert.equal(rows[0].status,"Compatible");
 assert.ok(evaluate(p,b).score>evaluate(p,breeds[1-i]).score);
 assert.ok(matchingOffers(data,b,"adult").some(o=>classifyOffer(o,b,"adult").status==="candidate"&&o.title.includes(i?"Gigante":"Pug")));
 const aliases=listingAliases(b.name,[]);
 for(const mode of ["sale","adoption"])assert.ok(listingReferences.some(d=>d._mode===mode&&assessListing(d,{breed:b.name,aliases,mode,country:"mx"}).breedMatch&&assessListing(d,{breed:b.name,aliases,mode,country:"mx"}).level!=="exclude"));
 console.log(b.name+": "+rows[0].score+"% (public API example); food, sale and adoption references OK");
}
assert.ok(buildFoodQuery(breeds[1],"adult").includes("gigantes"));
assert.equal(adoptionParams({breed:"Great Dane",page:1}).get("q"),"Gran Danés");
assert.equal(classifyOffer(data.offers.find(o=>o.title.includes("Raza Pug")),breeds[1],"adult").status,"excluded");
console.log("Two-breed regression complete; no live provider requests.");
