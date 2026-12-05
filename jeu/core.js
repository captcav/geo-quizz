// geo-quizz : données et logique pure du quiz, sans DOM ni D3.
// Chargé par index.html (window.GeoQuiz) et par les tests Node (require).
(function(root){
"use strict";
// id, nom, capitale, membre UE, autres noms acceptés
const C = [
  ["008","Albanie","Tirana",0],["020","Andorre","Andorre-la-Vieille",0],["276","Allemagne","Berlin",1],
  ["040","Autriche","Vienne",1],["056","Belgique","Bruxelles",1],["112","Biélorussie","Minsk",0,["Bélarus","Belarus"]],
  ["070","Bosnie-Herzégovine","Sarajevo",0,["Bosnie"]],["100","Bulgarie","Sofia",1],["196","Chypre","Nicosie",1],
  ["191","Croatie","Zagreb",1],["208","Danemark","Copenhague",1],["724","Espagne","Madrid",1],
  ["233","Estonie","Tallinn",1],["246","Finlande","Helsinki",1],["250","France","Paris",1],
  ["300","Grèce","Athènes",1],["348","Hongrie","Budapest",1],["372","Irlande","Dublin",1,["Eire"]],
  ["352","Islande","Reykjavik",0],["380","Italie","Rome",1],["XK","Kosovo","Pristina",0],
  ["428","Lettonie","Riga",1],["438","Liechtenstein","Vaduz",0],["440","Lituanie","Vilnius",1],
  ["442","Luxembourg","Luxembourg",1],["807","Macédoine du Nord","Skopje",0,["Macédoine"]],["470","Malte","La Valette",1],
  ["498","Moldavie","Chișinău",0,["Moldova"]],["492","Monaco","Monaco",0],["499","Monténégro","Podgorica",0],
  ["578","Norvège","Oslo",0],["528","Pays-Bas","Amsterdam",1,["Hollande"]],["616","Pologne","Varsovie",1],
  ["620","Portugal","Lisbonne",1],["642","Roumanie","Bucarest",1],["826","Royaume-Uni","Londres",0,["Grande-Bretagne","UK"]],
  ["643","Russie","Moscou",0],["674","Saint-Marin","Saint-Marin",0],["688","Serbie","Belgrade",0],
  ["703","Slovaquie","Bratislava",1],["705","Slovénie","Ljubljana",1],["752","Suède","Stockholm",1],
  ["756","Suisse","Berne",0],["203","Tchéquie","Prague",1,["République tchèque"]],["792","Turquie","Ankara",0,["Türkiye"]],
  ["804","Ukraine","Kyiv",0],["336","Vatican","Vatican",0,["Cité du Vatican","Saint-Siège"]]
].map(([id,name,cap,eu,alt=[]])=>({id,name,cap,eu:!!eu,alt}));
const byId = new Map(C.map(c=>[c.id,c]));
// autres noms acceptés pour les capitales (nom local ou anglais)
const CAPALT = {"804":["Kiev"],"498":["Chisinau","Kichinev"],"020":["Andorra la Vella"],"470":["Valletta"],"616":["Warszawa","Warsaw"],"642":["Bucuresti"],"688":["Beograd"],"203":["Praha"],"040":["Wien"],"620":["Lisboa"],"208":["Kobenhavn","Copenhagen"],"056":["Brussel","Brussels"],"300":["Athina","Athens"],"380":["Roma"],"643":["Moskva","Moscow"],"756":["Bern"],"336":["Cité du Vatican"],"674":["San Marino"],"196":["Nicosia","Lefkosia"],"XK":["Prishtina"],"233":["Tallin"],"100":["Sofiya"],"008":["Tirane"],"826":["London"],"246":["Helsingfors"]};
for(const c of C) c.capAlt = CAPALT[c.id] || [];
// code ISO alpha-2 : nom du fichier du drapeau (flags/XX.svg, country-flag-icons, MIT)
const ISO2 = {"008":"AL","020":"AD","276":"DE","040":"AT","056":"BE","112":"BY","070":"BA","100":"BG","196":"CY","191":"HR","208":"DK","724":"ES","233":"EE","246":"FI","250":"FR","300":"GR","348":"HU","372":"IE","352":"IS","380":"IT","XK":"XK","428":"LV","438":"LI","440":"LT","442":"LU","807":"MK","470":"MT","498":"MD","492":"MC","499":"ME","578":"NO","528":"NL","616":"PL","620":"PT","642":"RO","826":"GB","643":"RU","674":"SM","688":"RS","703":"SK","705":"SI","752":"SE","756":"CH","203":"CZ","792":"TR","804":"UA","336":"VA"};
for(const c of C) c.iso = ISO2[c.id];
// territoires dessinés avec la couleur de leur pays (Jersey, Guernesey, île de Man, Gibraltar, Åland, Féroé)
const ALIAS = {"831":"826","832":"826","833":"826","292":"826","248":"246","234":"208"};
const CROP = {"643":[[27,41],[60,70]],"792":[[26,36],[44,42]],"578":[[4,57.5],[31,71.5]],"250":[[-5.5,41.2],[9.8,51.2]]};

const norm = s => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z]+/g," ").trim().replace(/^(la|le|l|les) /,"");
const names = new Map();
for(const c of C) for(const n of [c.name,...c.alt]) names.set(norm(n),c);
const caps = new Map();
for(const c of C) for(const n of [c.cap,...c.capAlt]) caps.set(norm(n),c);
function lev(a,b){
  const d = Array.from({length:a.length+1},(_,i)=>[i]);
  for(let j=1;j<=b.length;j++) d[0][j]=j;
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++)
    d[i][j] = Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return d[a.length][b.length];
}

// entités sans id numérique dans Natural Earth : le Kosovo, et le nord de Chypre rattaché à Chypre
const BY_NAME = {"Kosovo":"XK","N. Cyprus":"196"};
// id de pays du quiz pour une entité de la carte (id numérique et nom Natural Earth), ou undefined
function countryIdOf(id, name){
  const k = ALIAS[id] || id;
  if(byId.has(k)) return k;
  return BY_NAME[name];
}

// micro-États exclus des formes : à cette échelle ce ne sont que des points
const TINY = ["336","492","674"];

// Les modes de jeu. Tout ce qui distingue un mode est ici ; le reste du code ne teste jamais le mode.
//   view       ce que montre le cadre : "map" (pays en rose), "shape" (silhouette), "flag" (drapeau)
//   excludes   pays retirés de la série
//   answers    réponses acceptées pour un pays ; lookup : table où reconnaître une autre réponse exacte
//   wrongType  message si l'on tape un nom de pays alors qu'on attend autre chose (sinon null)
//   prompt/sub texte de la question (sub : ligne sous la question, ou null), i et n comptés à partir de 1
//   hints      indices successifs ; reveal : la réponse montrée par « Passer »
//   input      "text" (on tape la réponse) ou "click" (on clique le pays sur la carte)
//   showTarget(h)   le pays à deviner est-il en rose, après h indices ?
//   zoomToTarget(h) la carte se rapproche-t-elle de lui, après h indices ? minZoom : zoom minimal alors
const capGivesName = c => norm(c.cap).includes(norm(c.name));
const askCountry = {
  view: "map", excludes: [], input: "text",
  showTarget: () => true, zoomToTarget: () => true, minZoom: 1,
  placeholder: "Nom du pays",
  answers: c => [c.name, ...c.alt], lookup: "names", wrongType: null,
  sub: () => null,
  ok: c => `Oui, c'est ${c.name}`,
  other: o => `Non, ce n'est pas ${o.name}.`,
  empty: "Tapez un nom de pays.",
  reveal: c => c.name,
  // la capitale sert d'indice, sauf si elle contient le nom du pays (Luxembourg, Andorre-la-Vieille…)
  hints: [
    c => capGivesName(c) ? `son nom commence par « ${c.name.slice(0,1)} »` : `sa capitale est ${c.cap}`,
    c => capGivesName(c) ? `son nom commence par « ${c.name.slice(0,3)} »` : `sa capitale est ${c.cap}, son nom commence par « ${c.name.slice(0,2)} »`,
  ],
  foundLabel: "pays trouvés",
  missed: c => c.name,
};
const MODES = {
  pays: { ...askCountry, label: "Pays",
    title: "Quel est ce pays ?",
    lead: "Un pays s'allume en rose : tapez son nom en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Pays ${i} sur ${n}` },
  cap: { ...askCountry, label: "Capitales",
    title: "Quelle est cette capitale ?",
    lead: "Un pays s'allume en rose : tapez le nom de sa capitale en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    placeholder: "Nom de la capitale",
    answers: c => [c.cap, ...c.capAlt], lookup: "caps",
    wrongType: "C'est un nom de pays : on cherche sa capitale.",
    prompt: c => c.name,
    sub: (c,i,n) => `Quelle est sa capitale ? (${i} sur ${n})`,
    ok: c => `Oui, la capitale de ${c.name} est ${c.cap}`,
    other: o => `Non, ${o.cap} est la capitale de ${o.name}.`,
    empty: "Tapez un nom de capitale.",
    reveal: c => c.cap,
    hints: [c => `elle commence par « ${c.cap.slice(0,1)} »`, c => `elle commence par « ${c.cap.slice(0,3)} »`],
    foundLabel: "capitales trouvées",
    missed: c => `${c.cap} (${c.name})` },
  shape: { ...askCountry, label: "Formes", view: "shape", excludes: TINY,
    title: "À qui est cette forme ?",
    lead: "La forme d'un pays s'affiche seule, sans ses voisins : tapez son nom en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Forme ${i} sur ${n}` },
  flag: { ...askCountry, label: "Drapeaux", view: "flag",
    title: "À qui est ce drapeau ?",
    lead: "Un drapeau s'affiche : tapez le nom du pays en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Drapeau ${i} sur ${n}` },
  where: { ...askCountry, label: "Localiser", input: "click", excludes: TINY,
    showTarget: h => h>=2, zoomToTarget: h => h>=1, minZoom: 2,
    title: "Où est ce pays ?",
    lead: "Un nom de pays s'affiche : cliquez sur ce pays sur la carte. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: c => c.name,
    sub: (c,i,n) => `Cliquez sur ce pays sur la carte (${i} sur ${n})`,
    ok: c => `Oui, c'est bien ${c.name}`,
    other: o => `Non, ça c'est ${o.name}.`,
    hints: [() => "la carte se rapproche de sa région", () => "il clignote en rose sur la carte"] },
};
const LOOKUP = { names, caps };
const modeOf = kind => MODES[kind] || MODES.pays;

// Résultat : "empty", "ok", "typo" (acceptée avec une faute), "other" (réponse exacte d'un autre pays),
// "country" (nom de pays alors que le mode attend autre chose), "bad".
function check(guess,c,kind){
  const M = modeOf(kind), g = norm(guess);
  if(!g) return "empty";
  const exact = LOOKUP[M.lookup].get(g);
  if(exact===c) return "ok";
  if(exact) return "other";
  if(M.wrongType && names.has(g)) return "country";
  for(const n of M.answers(c)){
    const t = norm(n), tol = t.length>=10?2:t.length>=5?1:0;
    if(lev(g,t)<=tol) return "typo";
  }
  return "bad";
}
// l'autre pays dont la réponse exacte a été tapée (pour « Non, ce n'est pas … »)
const otherOf = (guess,kind) => LOOKUP[modeOf(kind).lookup].get(norm(guess)) || null;

const poolFor = (set,kind) => { const ex = modeOf(kind).excludes; return C.filter(c=>(set==="all"||c.eu) && !ex.includes(c.id)).map(c=>c.id); };

// silhouette : garde un polygone (par son centroïde) s'il est en Europe ; tout pour la Russie.
// Retire l'outre-mer, les Açores, Madère, les Canaries, le Svalbard ; garde l'Islande.
function keepPolygon(countryId, lon, lat){
  return countryId==="643" || (lat>=34 && lat<=72 && lon<=50 && (lon>-20 || lat>60));
}

function fmtT(ms){ const t=Math.floor(ms/1000), h=Math.floor(t/3600), m=Math.floor(t/60)%60, s=String(t%60).padStart(2,'0'); return h ? `${h}:${String(m).padStart(2,'0')}:${s}` : `${m}:${s}`; }

const api = {C,byId,CAPALT,ISO2,ALIAS,BY_NAME,CROP,TINY,MODES,names,caps,norm,lev,check,otherOf,poolFor,countryIdOf,keepPolygon,fmtT};
if(typeof module==="object" && module.exports) module.exports = api; else root.GeoQuiz = api;
})(typeof globalThis!=="undefined" ? globalThis : this);
