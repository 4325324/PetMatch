// Brief original Spanish summaries of documented breed history.
const histories={
 akita:{text:"La raza se desarrolló en la región de Akita, al norte de Japón, donde sus antepasados se utilizaban para la caza. Hachikō, un Akita que siguió esperando a su dueño después de su muerte, se convirtió en un símbolo de lealtad.",url:"https://www.akc.org/expert-advice/dog-breeds/akita-history-hachiko-japanese-breed/"},
 "great dane":{text:"Pese a su nombre, el Gran Danés se desarrolló en Alemania. Sus antepasados acompañaban a la nobleza en la caza de jabalíes; con el tiempo pasó a ser un perro de compañía.",url:"https://www.akc.org/expert-advice/dog-breeds/great-dane-history/"},
 "great pyrenees":{text:"El perro de montaña de los Pirineos tiene una larga tradición de protección de rebaños en la cordillera situada entre Francia y España. Trabajaba de forma independiente junto al ganado para defenderlo de depredadores.",url:"https://www.akc.org/expert-advice/dog-breeds/great-pyrenees-history/"},
 pug:{text:"El Pug tiene raíces antiguas en China, donde se criaban pequeños perros de compañía apreciados por la corte imperial. Su popularidad se extendió posteriormente a otras regiones de Asia y Europa.",url:"https://www.akc.org/expert-advice/dog-breeds/pug-history/"}
};
export function catalogHistory(b){const key=String(b?.name??"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();return histories[key]||null;}
