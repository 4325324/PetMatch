import assert from "node:assert/strict";
import {mapsSearch} from "../js/stores.mjs";
assert.ok(decodeURIComponent(mapsSearch({city:"Mexicali",state:"Baja California",store:"Bodega Aurrera"})).includes("Bodega Aurrera, Mexicali, Baja California, México"));
assert.ok(decodeURIComponent(mapsSearch({city:"",state:"Baja California"})).endsWith("alimento para perros, Baja California, México"));
assert.ok(mapsSearch({city:"San Luis Río Colorado",state:"Sonora"}).startsWith("https://www.google.com/maps/search/?api=1"));
console.log("3 comprobaciones de enlaces de mapas superadas.");

assert.ok(decodeURIComponent(mapsSearch({state:"Puebla",country:"México",store:"Petco"})).endsWith("Petco, Puebla, México"));
assert.ok(decodeURIComponent(mapsSearch({state:"Antioquia",country:"Colombia"})).endsWith("alimento para perros, Antioquia, Colombia"));
