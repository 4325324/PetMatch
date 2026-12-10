import assert from "node:assert/strict";
import {mascotSVG} from "../js/mascot.mjs";
import {runnerSVG,createTour,tourPhases,petGestureDistance,mountGuide} from "../js/guide-motion.mjs";
let checks=0;
function check(v,label){assert.ok(v,label);checks++}
function clock(){let now=0,serial=0;const queue=new Map();return {schedule(fn,ms){queue.set(++serial,{fn,at:now+ms});return serial},cancel(id){queue.delete(id)},tick(ms){const end=now+ms;while(true){const next=[...queue].sort((a,b)=>a[1].at-b[1].at)[0];if(!next||next[1].at>end)break;now=next[1].at;queue.delete(next[0]);next[1].fn()}now=end},pending(){return queue.size}}}
const phases=[],c=clock(),t=createTour(p=>phases.push(p),c);
t.start();check(phases.at(-1)==="leave","starts leaving");
c.tick(380);check(phases.at(-1)==="run","running");
c.tick(1000);check(phases.at(-1)==="peek","peeking");
c.tick(1450);check(phases.at(-1)==="return","returning");
c.tick(1000);check(phases.at(-1)==="arrive","arrival");
c.tick(420);check(phases.at(-1)==="home"&&c.pending()===0,"home without lingering timeout");
check(tourPhases.reduce((n,x)=>n+x[1],0)===4250,"duration");
for(let i=0;i<5;i++){t.start();c.tick([100,600,1800,3400,4100][i]);t.stop();c.tick(5000);check(phases.at(-1)==="home"&&c.pending()===0,"cancel phase "+i)}
t.start();c.tick(400);t.start();c.tick(4250);check(phases.at(-1)==="home"&&c.pending()===0,"restart");
check(petGestureDistance({x:0,y:0},{x:3,y:4})===5,"pointer distance");
const art=[mascotSVG(),runnerSVG(),mascotSVG(),runnerSVG()];
const allIds=[];
for(const svg of art){
 const ids=[...svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
 const refs=[...svg.matchAll(/url\(#([^)]*)\)/g)].map(m=>m[1]);
 check(refs.every(x=>ids.includes(x)),"gradients resolved");
 const stack=[];
 for(const m of svg.matchAll(/<(\/?)([\w:-]+)(?:\s[^<>]*?)?(\/?)>/g)){if(m[1])check(stack.pop()===m[2],"balanced SVG "+m[2]);else if(!m[3])stack.push(m[2]);}
 check(stack.length===0,"SVG stack empty");allIds.push(...ids);
}
check(allIds.length===new Set(allIds).size,"unique IDs");
check(art[0].includes("pg-closed-eyes")&&art[0].includes("pg-tail"),"pet expressions");
check(art[1].includes("pr-back-near")&&art[1].includes("pr-front-far"),"running legs");
console.log(checks+" comprobaciones de mascota y máquina de estados aprobadas; temporizadores simulados, no navegador.");
