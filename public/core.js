// geo-quizz : régions, modes de jeu et logique pure du quiz, sans DOM ni D3.
// Chargé par index.html (window.GeoQuiz, après data.js) et par les tests Node (require).
(function(root){
"use strict";
// Les pays : généré par scripts/build-data.mjs (id ISO numérique, code ISO alpha-2 du drapeau,
// nom, capitale, noms alternatifs, continents, UE, présence sur la carte, très petit, statut).
const C = (typeof module==="object" && module.exports) ? require("./data.js") : root.GeoQuizData;
const byId = new Map(C.map(c=>[c.id,c]));

// territoires dessinés avec la couleur de leur pays (Jersey, Guernesey, île de Man, Gibraltar, Åland, Féroé)
const ALIAS = {"831":"826","832":"826","833":"826","292":"826","248":"246","234":"208"};
// entités sans id numérique dans Natural Earth : le Kosovo ; le nord de Chypre et le Somaliland,
// rattachés au pays dont ils font partie selon l'ONU
const BY_NAME = {"Kosovo":"XK","N. Cyprus":"196","Somaliland":"706"};
// id de pays du quiz pour une entité de la carte (id numérique et nom Natural Earth), ou undefined
function countryIdOf(id, name){
  const k = ALIAS[id] || id;
  if(byId.has(k)) return k;
  return BY_NAME[name];
}

// Régions jouables. proj : carte plate (Mercator) centrée sur la longitude lon et cadrée sur les
// points donnés (lon, lat). Le centrage évite de couper l'Océanie ou l'Alaska à l'antiméridien.
const merc = (lon, points) => ({type:"mercator", lon, points});
const REGIONS = {
  europe:   {label:"Europe", has: c=>c.continents.includes("eu"),
             proj: merc(14, [[-24,64],[-10,36],[30,35],[45,39],[42,48],[33,70],[10,71],[-10,52]])},
  eu:       {label:"Union européenne", has: c=>c.eu, projOf:"europe"},
  africa:   {label:"Afrique", has: c=>c.continents.includes("af"),
             proj: merc(18, [[-17.5,21],[-24,16],[10,37.3],[32,31.5],[51.3,11.8],[55.5,-4.6],[57.5,-20],[20,-34.8]])},
  asia:     {label:"Asie", has: c=>c.continents.includes("as"),
             proj: merc(90, [[26,40],[35,30],[44,13],[60,22],[73,4],[95,6],[125,-9],[145,43],[100,72],[60,55]])},
  namerica: {label:"Amérique du Nord", has: c=>c.continents.includes("na"),
             proj: merc(-100, [[-168,66],[-40,83],[-20,70],[-52,47],[-60,12],[-80,7],[-118,32],[-125,49]])},
  samerica: {label:"Amérique du Sud", has: c=>c.continents.includes("sa"),
             proj: merc(-60, [[-81.5,-4],[-78,8],[-60,11],[-50,4],[-34.8,-7],[-57.5,-51.7],[-68,-55.9],[-75,-53]])},
  oceania:  {label:"Océanie", has: c=>c.continents.includes("oc"),
             proj: merc(160, [[113,-22],[153.6,-28],[146,-43.6],[166,-46],[178.5,-37.6],[-172,-13.8],[-175,-21],[173,1.4],[171.4,7.1],[134.5,7.5]])},
  world:    {label:"Monde", has: () => true, proj: merc(10, [[-169,-56],[189,83]])},
};
const projOf = set => { const R = REGIONS[set] || REGIONS.europe; return R.proj || REGIONS[R.projOf].proj; };
// en Europe, la Russie et la Turquie sont cadrées sur leur partie européenne
const EUROPE_CROP = {"643":[[27,41],[60,70]],"792":[[26,36],[44,42]]};
const cropFor = (set,id) => (set==="europe" || set==="eu") ? EUROPE_CROP[id] : undefined;

const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z]+/g," ").trim().replace(/^(la|le|l|les) /,"");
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

// Les modes de jeu. Tout ce qui distingue un mode est ici ; le reste du code ne teste jamais le mode.
//   view       ce que montre le cadre : "map" (pays en rose), "shape" (silhouette), "flag" (drapeau)
//   keep(c)    le pays peut-il être joué dans ce mode ?
//   answers    réponses acceptées pour un pays ; lookup : table où reconnaître une autre réponse exacte
//   wrongType  message si l'on tape un nom de pays alors qu'on attend autre chose (sinon null)
//   prompt/sub texte de la question (sub : ligne sous la question, ou null), i et n comptés à partir de 1
//   hints      indices successifs ; reveal : la réponse montrée par « Passer »
//   input      "text" (on tape la réponse) ou "click" (on clique le pays sur la carte)
//   showTarget(h)   le pays à deviner est-il en rose, après h indices ?
//   zoomToTarget(h) la carte se rapproche-t-elle de lui, après h indices ? minZoom : zoom minimal alors
// la capitale et le nom se contiennent l'un l'autre (Luxembourg, Andorre-la-Vieille, Tunis / Tunisie…)
const capGivesName = c => { const a = norm(c.cap), b = norm(c.name); return a.includes(b) || b.includes(a); };
const onMap = c => c.onMap;
const visible = c => c.onMap && !c.tiny;   // assez grand pour une forme ou un clic
const askCountry = {
  view: "map", keep: onMap, input: "text",
  showTarget: () => true, zoomToTarget: () => true, minZoom: 1,
  placeholder: "Nom du pays",
  answers: c => [c.name, ...c.alt], lookup: "names", wrongType: null,
  sub: () => null,
  ok: c => `Oui, c'est ${c.name}`,
  other: o => `Non, ce n'est pas ${o.name}.`,
  empty: "Tapez un nom de pays.",
  reveal: c => c.name,
  // la capitale sert d'indice, sauf si elle trahit le nom du pays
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
  shape: { ...askCountry, label: "Formes", view: "shape", keep: visible,
    title: "À qui est cette forme ?",
    lead: "La forme d'un pays s'affiche seule, sans ses voisins : tapez son nom en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Forme ${i} sur ${n}` },
  flag: { ...askCountry, label: "Drapeaux", view: "flag", keep: () => true,
    title: "À qui est ce drapeau ?",
    lead: "Un drapeau s'affiche : tapez le nom du pays en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Drapeau ${i} sur ${n}` },
  where: { ...askCountry, label: "Localiser", input: "click", keep: visible,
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
// Une faute de frappe n'est acceptée que si la saisie n'est pas au moins aussi proche d'un autre pays
// (« Nigeri » est plus proche de Nigeria que de Niger : refusé pour le Niger).
function check(guess,c,kind){
  const M = modeOf(kind), g = norm(guess);
  if(!g) return "empty";
  const table = LOOKUP[M.lookup], exact = table.get(g);
  if(exact===c) return "ok";
  if(exact) return "other";
  if(M.wrongType && names.has(g)) return "country";
  let best = Infinity;
  for(const n of M.answers(c)){
    const t = norm(n), d = lev(g,t), tol = t.length>=10?2:t.length>=5?1:0;
    if(d<=tol) best = Math.min(best,d);
  }
  if(best===Infinity) return "bad";
  for(const [k,o] of table) if(o!==c && lev(g,k)<=best) return "bad";
  return "typo";
}
// l'autre pays dont la réponse exacte a été tapée (pour « Non, ce n'est pas … »)
const otherOf = (guess,kind) => LOOKUP[modeOf(kind).lookup].get(norm(guess)) || null;

// la série : les pays de la région jouables dans le mode
const poolFor = (set,kind) => { const R = REGIONS[set] || REGIONS.europe, M = modeOf(kind); return C.filter(c=>R.has(c) && M.keep(c)).map(c=>c.id); };

// Corps principal d'un pays, pour sa silhouette et le cadrage de la carte : le plus grand polygone,
// et les autres s'ils sont assez proches de lui (îles côtières). Retire l'outre-mer, les Açores,
// les Canaries, Hawaï, les Galápagos… La Russie garde Kaliningrad : la distance tolérée grandit
// avec la taille du pays. geo : {area, centroid, distance} de d3-geo. id : pays, pour OUTLYING.
// Exceptions que la règle ne voit pas : la Norvège est si allongée que le Svalbard passe le seuil.
// Kiribati : sa plus grande île (Kiritimati) est dans les îles de la Ligne, à 3 000 km de la
// capitale ; on garde les îles Gilbert (Tarawa) et on écarte les îles Phoenix et de la Ligne.
const OUTLYING = {
  "578": ([lon,lat]) => lat > 70.5 || lon < 0,   // Norvège : Svalbard, Jan Mayen
  "296": ([lon]) => lon < 0,                     // Kiribati : îles Phoenix et de la Ligne
};
function mainPolygons(polys, geo, id){
  const poly = p => ({type:"Polygon",coordinates:p});
  const far = OUTLYING[id];
  if(far) polys = polys.filter(p => !far(geo.centroid(poly(p))));
  if(polys.length<=1) return polys;
  const main = polys.reduce((a,b)=>geo.area(poly(b))>geo.area(poly(a))?b:a);
  const c0 = geo.centroid(poly(main));
  const radius = Math.max(...main[0].map(v=>geo.distance(c0,v)));
  const limit = Math.max(800/6371, 1.5*radius);   // en radians
  return polys.filter(p => p===main || geo.distance(c0, geo.centroid(poly(p)))<=limit);
}

function fmtT(ms){ const t=Math.floor(ms/1000), h=Math.floor(t/3600), m=Math.floor(t/60)%60, s=String(t%60).padStart(2,'0'); return h ? `${h}:${String(m).padStart(2,'0')}:${s}` : `${m}:${s}`; }

const TINY = C.filter(c=>c.tiny).map(c=>c.id);
const api = {C,byId,ALIAS,BY_NAME,REGIONS,MODES,TINY,names,caps,norm,lev,check,otherOf,poolFor,projOf,cropFor,countryIdOf,mainPolygons,fmtT};
if(typeof module==="object" && module.exports) module.exports = api; else root.GeoQuiz = api;
})(typeof globalThis!=="undefined" ? globalThis : this);
