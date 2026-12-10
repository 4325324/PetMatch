// PetMatch original vector guide, inspired by the rounded puppy concept.
// Separate articulated parts: tail, ears, head, eyes, chest and paw.
let serial=0;
export function mascotSVG(){
 const id="petguide"+(++serial);
 const g=n=>"url(#"+id+n+")";
 return '<svg class="pet-guide-svg" viewBox="0 0 340 330" aria-hidden="true" xmlns="http://www.w3.org/2000/svg"><defs>'+
 '<radialGradient id="'+id+'fur" cx=".33" cy=".22" r=".83"><stop stop-color="#fffaf0"/><stop offset=".48" stop-color="#f7e1bb"/><stop offset=".8" stop-color="#e1bd8f"/><stop offset="1" stop-color="#b58c61"/></radialGradient>'+
 '<radialGradient id="'+id+'gold" cx=".3" cy=".2" r=".85"><stop stop-color="#f2cb99"/><stop offset=".43" stop-color="#dba16a"/><stop offset=".78" stop-color="#b97843"/><stop offset="1" stop-color="#8b4d31"/></radialGradient>'+
 '<linearGradient id="'+id+'ear" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#e9b77d"/><stop offset=".48" stop-color="#bf814a"/><stop offset="1" stop-color="#82462a"/></linearGradient>'+
 '<linearGradient id="'+id+'scarf" x1="0" y1="0" x2=".7" y2="1"><stop stop-color="#83a456"/><stop offset="1" stop-color="#3b673e"/></linearGradient>'+
 '<radialGradient id="'+id+'nose" cx=".36" cy=".2" r=".8"><stop stop-color="#745747"/><stop offset="1" stop-color="#392b27"/></radialGradient>'+
 '<radialGradient id="'+id+'iris" cx=".35" cy=".28" r=".8"><stop stop-color="#a16b3c"/><stop offset=".65" stop-color="#69432c"/><stop offset="1" stop-color="#392b23"/></radialGradient>'+
 '<radialGradient id="'+id+'shadow"><stop stop-color="#3d4929" stop-opacity=".29"/><stop offset="1" stop-color="#3d4929" stop-opacity="0"/></radialGradient></defs>'+
 '<ellipse cx="177" cy="303" rx="137" ry="22" fill="'+g("shadow")+'"/>'+
 '<g class="pg-tail"><path d="M105 271C63 285 30 247 43 211C46 203 53 195 60 204C64 210 57 225 68 234C79 244 90 239 112 246Z" fill="'+g("gold")+'"/><path d="M45 210Q56 189 63 206Q62 224 72 236L56 250Q34 231 45 210" fill="'+g("fur")+'"/></g>'+
 '<g class="pg-breath"><ellipse cx="148" cy="230" rx="67" ry="64" fill="'+g("gold")+'"/><path d="M157 168C203 149 236 179 240 226L249 281Q219 301 151 285C121 266 122 209 157 168Z" fill="'+g("fur")+'"/><ellipse cx="131" cy="268" rx="43" ry="34" fill="'+g("fur")+'"/><ellipse cx="114" cy="285" rx="33" ry="17" fill="'+g("fur")+'"/><path d="M170 222Q164 260 173 286Q181 301 207 295Q218 289 207 279L206 222Z" fill="'+g("fur")+'"/><g class="pg-paw"><path d="M220 222Q219 263 224 285Q230 299 255 293Q270 290 259 280L253 225Z" fill="'+g("fur")+'"/><path d="M242 286v6m8-7v7" stroke="#bd9870" stroke-width="1.7" stroke-linecap="round"/></g><path d="M183 286v7m9-8v8m-78-11v8m9-8v8" fill="none" stroke="#bd9870" stroke-width="1.7" stroke-linecap="round"/>'+
 '<g class="pg-head"><path d="M111 114C91 67 118 30 164 23C209 15 263 39 275 86C293 146 249 189 190 186C137 185 102 154 111 114Z" fill="'+g("fur")+'"/>'+
 '<path d="M111 106Q96 69 132 43Q159 24 184 33Q152 46 157 72Q166 94 147 125Q131 147 110 135Z" fill="'+g("gold")+'"/>'+
 '<path d="M214 28Q249 26 272 53Q294 78 274 115L249 138Q237 117 241 91Q242 58 214 28Z" fill="'+g("gold")+'"/>'+
 '<g class="pg-ear left"><path d="M126 48Q92 34 77 66Q55 111 71 154Q81 180 105 170Q126 162 119 128Q108 93 134 61Z" fill="'+g("ear")+'"/><path d="M94 68Q77 104 85 141" fill="none" stroke="#e3ad76" stroke-width="5" stroke-linecap="round" opacity=".5"/></g>'+
 '<g class="pg-ear right"><path d="M250 47Q276 31 295 59Q316 92 306 131Q298 154 282 145Q266 137 272 111Q274 78 249 64Z" fill="'+g("ear")+'"/></g>'+
 '<path d="M176 31Q185 9 208 16L195 31Q212 13 228 25L210 38" fill="#f8e8c9"/>'+
 '<path d="M136 84Q150 73 164 81M222 74Q238 69 249 81" fill="none" stroke="#805232" stroke-width="6" stroke-linecap="round"/>'+
 '<g class="pg-eyes"><g><ellipse cx="154" cy="106" rx="17" ry="22" fill="#533a2a"/><ellipse cx="155" cy="107" rx="14" ry="18" fill="#fff8e8"/><ellipse class="pg-pupil" cx="158" cy="109" rx="11" ry="15" fill="'+g("iris")+'"/><ellipse class="pg-pupil" cx="158" cy="110" rx="7" ry="10" fill="#32241d"/><circle cx="162" cy="101" r="4.2" fill="#fff"/></g><g><ellipse cx="235" cy="104" rx="16" ry="21" fill="#533a2a"/><ellipse cx="235" cy="105" rx="13" ry="17" fill="#fff8e8"/><ellipse class="pg-pupil" cx="237" cy="107" rx="10.5" ry="14" fill="'+g("iris")+'"/><ellipse class="pg-pupil" cx="237" cy="108" rx="6.5" ry="9" fill="#32241d"/><circle cx="241" cy="99" r="4" fill="#fff"/></g></g>'+
 '<g class="pg-closed-eyes" fill="none" stroke="#63442c" stroke-width="5.5" stroke-linecap="round"><path d="M139 109Q154 92 169 109M221 107Q235 91 249 107"/></g><g class="pg-cheeks" fill="#e9a397" opacity=".42"><ellipse cx="133" cy="132" rx="12" ry="7"/><ellipse cx="250" cy="129" rx="11" ry="7"/></g><path d="M161 139Q187 124 214 135Q232 153 214 173Q190 185 169 165Z" fill="#58332c"/><path class="pg-tongue" d="M180 157Q195 148 211 158L207 171Q195 188 184 175Z" fill="#df8e83"/><path d="M156 131Q163 113 190 119Q207 111 226 126Q238 143 220 152Q206 157 192 144Q177 158 160 151Q146 145 156 131Z" fill="'+g("fur")+'"/><path d="M175 122Q192 113 211 122Q217 131 201 139Q193 143 185 136Q173 131 175 122Z" fill="'+g("nose")+'"/><path d="M181 122Q191 118 198 121" stroke="#a58b77" stroke-width="3" opacity=".7" fill="none" stroke-linecap="round"/>'+
 '</g><path d="M132 175Q184 200 243 169L219 223Q178 218 132 175Z" fill="'+g("scarf")+'"/><path d="M136 177Q109 159 96 174Q112 192 135 186L108 203Q127 209 144 185" fill="#68924d"/><g transform="translate(196 201) scale(.7)" fill="#f7e7be"><ellipse cy="5" rx="10" ry="7"/><ellipse cx="-10" cy="-4" rx="4" ry="6" transform="rotate(-25 -10 -4)"/><ellipse cx="-3" cy="-10" rx="4" ry="6"/><ellipse cx="5" cy="-10" rx="4" ry="6"/><ellipse cx="13" cy="-4" rx="4" ry="6" transform="rotate(25 13 -4)"/></g></g></svg>';
}
export function mountGuide({art,message,petButton}){
 art.innerHTML=mascotSVG();
 let timer;
 const phrases={perfil:"Cuéntame cómo es tu día a día.",afinidad:"¡Vamos a conocer tus posibles compañeros!",razas:"Cada raza tiene su propia historia.",comparar:"Comparemos lo que necesita cada perro.",inferir:"Veamos qué encaja con tu vida."};
 let current="perfil";
 function setTab(tab){current=tab;clearTimeout(timer);message.textContent=phrases[tab]||phrases.perfil;art.classList.remove("is-happy");if(tab==="afinidad"){art.classList.add("is-happy");timer=setTimeout(()=>art.classList.remove("is-happy"),1100)}}
 function greet(){clearTimeout(timer);art.classList.remove("is-happy");void art.offsetWidth;art.classList.add("is-happy");message.textContent="¡Qué gusto acompañarte!";timer=setTimeout(()=>setTab(current),2100)}
 petButton.addEventListener("click",greet);
 return {setTab,greet};
}
