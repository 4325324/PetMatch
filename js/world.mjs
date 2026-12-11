// Original, lightweight vector diorama. Decorative mascot is not a breed illustration.
const NS="http://www.w3.org/2000/svg";
let sequence=0;
function tree(x,y,s=1){return '<g transform="translate('+x+' '+y+') scale('+s+')"><ellipse cx="0" cy="35" rx="25" ry="9" fill="#37573b" opacity=".15"/><path d="M-5 34V-12H5V34Z" fill="#a27851"/><circle cx="-10" cy="-16" r="25" fill="#87a956"/><circle cx="14" cy="-19" r="23" fill="#648d47"/><circle cx="0" cy="-39" r="25" fill="#abc574"/><path d="M-13 -46Q-2 -58 12 -48" fill="none" stroke="#d4e4a4" stroke-width="4" stroke-linecap="round"/></g>'}
function house(){
 // Match apartment's isometric axes, footprint, wall palette and window treatment.
 return '<g>'+
 '<path d="M80 194 169 144 277 200 182 250Z" fill="#637e4d" opacity=".22"/>'+
 '<path d="M94 128 177 173 177 229 94 184Z" fill="#c4b6a4"/>'+
 '<path d="M177 173 263 126 263 182 177 229Z" fill="#e8dcc7"/>'+
 '<path d="M94 128 135 90 177 173Z" fill="#e0d2bd"/>'+
 '<path d="M88 126 133 83 220 36 175 79Z" fill="#9cb09a"/>'+
 '<path d="M133 83 220 36 270 123 183 171Z" fill="#b5c7b6"/>'+
 '<path d="M139 85 224 39 267 118 182 164Z" fill="#c5d3bf"/>'+
 '<path d="M151 111 237 64M166 137 252 90" fill="none" stroke="#a1b49e" stroke-width="1.5"/>'+
 '<path d="M88 126 133 83 183 171 270 123" fill="none" stroke="#f4ead9" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>'+
 '<path d="M88 126 94 132 177 178 183 171" fill="#a6a699"/>'+
 '<path d="M125 120 135 108 146 131 125 131Z" fill="#8aa39a" stroke="#f4ead9" stroke-width="2"/>'+
 '<path d="M105 146 128 159 128 183 105 170Z" fill="#588b89" stroke="#f2f4e8" stroke-width="3"/>'+
 '<path d="M116.5 152.5V176.5M105 158 128 171" stroke="#d8e8de" stroke-width="1.5"/>'+
 '<path d="M142 166 165 179 165 222 142 210Z" fill="#55716a" stroke="#f4ead9" stroke-width="2"/>'+
 '<path d="M147 174 159 181 159 193 147 186Z" fill="#a9bfb0"/>'+
 '<circle cx="160" cy="205" r="1.8" fill="#ebd59b"/>'+
 '<path d="M137 210 165 226 177 219 150 204Z" fill="#e4d7c2"/>'+
 '<path d="M137 210 165 226 177 219V224L165 231 137 215Z" fill="#aaa18f"/>'+
 '<path d="M189 176 213 163 213 189 189 202Z" fill="#77a7a0" stroke="#faf5e9" stroke-width="3"/>'+
 '<path d="M201 169.5V195.5M189 189 213 176" stroke="#d8e8de" stroke-width="1.5"/>'+
 '<path d="M230 153 253 140 253 166 230 179Z" fill="#77a7a0" stroke="#faf5e9" stroke-width="3"/>'+
 '<path d="M241.5 146.5V172.5M230 166 253 153" stroke="#d8e8de" stroke-width="1.5"/>'+
 '<path d="M94 184 177 229 263 182" fill="none" stroke="#9b9384" stroke-width="3" stroke-linejoin="round"/>'+
 '</g>';
}
function apartment(){
 let panes="";
 for(let row=0;row<3;row++){const y=92+row*35;for(let col=0;col<2;col++){const x=105+col*31,yy=y+col*17;panes+='<path d="M'+x+' '+yy+'l23 13v23l-23 -13Z" fill="#588b89" stroke="#f2f4e8" stroke-width="2.5"/><path d="M'+(x+11)+' '+(yy+6)+'v23" stroke="#d8e8de" stroke-width="1.5"/>';const xx=189+col*31,yyy=y+34-col*17;panes+='<path d="M'+xx+' '+yyy+'l23 -13v23l-23 13Z" fill="#77a7a0" stroke="#faf5e9" stroke-width="2.5"/><path d="M'+(xx+11)+' '+(yyy-6)+'v23" stroke="#d8e8de" stroke-width="1.5"/>';}}
 return '<g><path d="M80 194 169 144 277 200 182 250Z" fill="#637e4d" opacity=".22"/><path d="M94 67 177 112 177 229 94 184Z" fill="#c4b6a4"/><path d="M177 112 263 65 263 182 177 229Z" fill="#e8dcc7"/><path d="M94 67 180 21 263 65 177 112Z" fill="#f4ead9"/><path d="M103 68 180 28 254 66 177 104Z" fill="#b5c7b6"/><path d="M130 64 177 38 225 64 177 91Z" fill="#d9e1d0"/><path d="M130 64 177 91 177 99 130 72Z" fill="#8fa390"/><path d="M177 91 225 64 225 72 177 99Z" fill="#a4b5a0"/>'+panes+'<path d="M94 115 177 160 263 113M94 151 177 196 263 149" fill="none" stroke="#f4e9d8" stroke-width="3"/><path d="M94 183 177 229 263 182" fill="none" stroke="#9b9384" stroke-width="4"/><path d="M147 190 168 202 168 224 147 212Z" fill="#55716a"/><path d="M141 212 168 228 180 222 154 207Z" fill="#e4d7c2"/><path d="M194 190 251 159 251 173 194 204Z" fill="#a9bfb0" opacity=".45"/></g>';
}
function puppy(){return '<g class="lw-dog"><ellipse cx="0" cy="60" rx="49" ry="13" fill="#365b39" opacity=".20"/><g class="lw-dog-body"><path class="lw-tail" d="M-31 21Q-70 5 -57 -18Q-46 -25 -47 -10Q-49 5 -25 10" fill="#b98250" stroke="#ae7847" stroke-width="2"/><ellipse cx="-6" cy="26" rx="39" ry="30" fill="#cc985d"/><ellipse cx="15" cy="29" rx="22" ry="26" fill="#efd1a4"/><g class="lw-legs"><rect class="lw-leg leg-a" x="-28" y="32" width="16" height="27" rx="8" fill="#b98250"/><rect class="lw-leg leg-b" x="17" y="32" width="16" height="27" rx="8" fill="#e4b880"/><ellipse cx="-21" cy="56" rx="12" ry="6" fill="#f5dfbc"/><ellipse cx="26" cy="56" rx="12" ry="6" fill="#f5dfbc"/></g><g class="lw-head"><ellipse cx="23" cy="-12" rx="32" ry="29" fill="#e4b880"/><path d="M1 -30Q-17 -34 -19 -11Q-21 11 -6 13Q5 10 7 -17" fill="#a76b42"/><path d="M43 -34Q63 -33 65 -14Q67 8 53 11Q43 9 41 -13" fill="#a76b42"/><path d="M17 -33Q25 -40 32 -32L39 -4 17 -4Z" fill="#f6e4c7"/><ellipse cx="28" cy="4" rx="22" ry="16" fill="#f6e4c7"/><g class="lw-eyes" fill="#3e3028"><ellipse cx="12" cy="-13" rx="3.5" ry="5"/><ellipse cx="39" cy="-13" rx="3.5" ry="5"/></g><ellipse cx="26" cy="-1" rx="8" ry="5.5" fill="#3a3029"/><path d="M19 9Q26 16 34 9" fill="none" stroke="#654735" stroke-width="2" stroke-linecap="round"/><path d="M25 12Q30 10 32 13L31 18Q27 22 24 17Z" fill="#d78578"/><path d="M4 16Q23 29 43 16L34 35 18 31Z" fill="#527b50"/><circle cx="25" cy="26" r="4" fill="#f3cc84"/></g></g></g>'}
export function scene({home="apartment",minutes=60,kids=false,dogs=false}={}){
 const id="lw"+(++sequence), active=minutes>0;
 return '<svg class="lw-scene '+(active?"is-walking":"")+'" viewBox="0 0 440 300" role="img" aria-label="Ilustración animada de '+(home==="house"?"una casa":"un departamento")+' y un perro" xmlns="'+NS+'"><defs><linearGradient id="'+id+'grass" x2=".7" y2="1"><stop stop-color="#dce5ae"/><stop offset="1" stop-color="#a8bf78"/></linearGradient><linearGradient id="'+id+'side" x2="0" y2="1"><stop stop-color="#c6a77d"/><stop offset="1" stop-color="#ab865e"/></linearGradient></defs><ellipse cx="220" cy="260" rx="168" ry="25" fill="#465941" opacity=".13"/><path d="M48 193Q41 210 63 225L184 279Q219 293 251 280L388 217Q407 207 399 190L399 205Q399 223 378 233L250 292Q221 302 184 290L61 235Q46 226 48 208Z" fill="url(#'+id+'side)"/><path d="M48 193Q40 177 64 163L184 105Q217 91 248 105L383 166Q417 181 394 203L250 270Q219 285 187 271L63 215Q43 205 48 193Z" fill="url(#'+id+'grass)"/><path d="M70 196Q135 240 220 245T369 188" fill="none" stroke="#ebddbb" stroke-width="28" stroke-linecap="round"/><path d="M70 196Q135 240 220 245T369 188" fill="none" stroke="#fff1d0" stroke-width="2" stroke-dasharray="5 8" opacity=".7"/>'+tree(302,125,.88)+tree(343,158,.65)+ (home==="house"?house():apartment())+tree(70,150,.55)+'<g transform="translate(325 203)"><ellipse rx="23" ry="7" fill="#6a8d4d" opacity=".25"/><path d="M-15 -3V-24M1 0V-28M15 -3V-20" stroke="#729352" stroke-width="3"/><circle cx="-15" cy="-26" r="5" fill="#e4ad6e"/><circle cx="1" cy="-30" r="6" fill="#fff0bb"/><circle cx="15" cy="-22" r="5" fill="#d79786"/></g>'+(kids?'<g transform="translate(85 211)"><circle r="11" fill="#e6a160"/><path d="M-8 -7 8 7M-10 2 5 -9" stroke="#fff1d7" stroke-width="2"/></g>':'')+(dogs?'<g transform="translate(300 241) scale(.5)"><ellipse rx="29" ry="12" fill="#587a4b"/><ellipse cy="-4" rx="24" ry="9" fill="#d9dfe0"/></g>':'')+'<g transform="translate(241 182) scale(.83)">'+puppy()+'</g></svg>';
}
export function mountWorld({form,profile,hero,preview}){
 let lastPreview="";
 const sceneKey=p=>[p.home,p.kids,p.dogs,p.minutes>0].join("|");
 function update(){
  const p=profile();const home=p.home==="house"?"Casa":"Departamento";
  const key=sceneKey(p);if(key!==lastPreview){preview.innerHTML=scene(p);lastPreview=key}
  preview.style.setProperty("--walk-speed",Math.max(.65,2.3-p.minutes/110)+"s");
  const label=preview.parentElement.querySelector("[data-world-label]");if(label)label.textContent=home+" · "+p.minutes+" min de ejercicio al día";
  form.querySelectorAll("[data-home]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.home===p.home)));
 }
 hero.innerHTML=scene({home:"house",minutes:60});
 form.querySelectorAll("[data-home-art]").forEach(el=>{el.innerHTML='<svg viewBox="70 15 220 240" xmlns="'+NS+'" focusable="false">'+(el.dataset.homeArt==="house"?house():apartment())+'</svg>'});
 form.addEventListener("input",update);
 form.addEventListener("click",e=>{const b=e.target.closest("[data-home]");if(!b)return;form.elements.home.value=b.dataset.home;form.elements.home.dispatchEvent(new Event("input",{bubbles:true}))});
 form.elements.home.tabIndex=-1;form.elements.home.setAttribute("aria-hidden","true");
 update();
 return {update};
}
