// geo-quizz : régions, modes de jeu et logique pure du quiz, sans DOM ni D3.
// Chargé par index.html (window.GeoQuiz, après data.js) et par les tests Node (require).
// Quatre jeux de données : les pays ("pays"), les départements français ("dep"), les États des
// États-Unis ("us") et les grands fleuves ("riv"). Une région désigne l'un d'eux, et chaque mode de
// jeu appartient à l'un d'eux.
(function(root){
"use strict";
const DATA = (typeof module==="object" && module.exports) ? require("./data.js") : root.GeoQuizData;
// Les pays : générés par scripts/build-data.mjs (id ISO numérique, code ISO alpha-2 du drapeau,
// nom, capitale, noms alternatifs, continents, UE, présence sur la carte, très petit, statut).
const C = DATA.countries.map(c=>({...c, ds:"pays"}));
// Les départements : id "D" + code officiel (D01, D2A, D971), la préfecture tient lieu de capitale.
const D = DATA.departements.map(d=>({...d, id:"D"+d.code, ds:"dep", onMap:true, tiny:false}));
// Les États des États-Unis : id "U" + code FIPS (U06 Californie), avec D.C. et 5 territoires.
const U = DATA.usStates.map(s=>({...s, id:"U"+s.code, ds:"us", onMap:true, tiny:false}));
// Les grands fleuves : id "R" + code (Rdanube), tracés en lignes. countries : codes ISO des
// principaux pays traversés, mouth : où il se jette (pour l'indice et le survol).
const R = DATA.rivers.map(r=>({...r, id:"R"+r.code, ds:"riv", onMap:true, tiny:false}));
const ITEMS = {pays: C, dep: D, us: U, riv: R};
const byId = new Map([...C,...D,...U,...R].map(c=>[c.id,c]));
// Les fichiers de frontières et l'outre-mer de chaque jeu de données. prefix : ajouté à l'id du
// tracé pour retrouver l'élément. insets : encarts dessinés à côté de la carte principale, sur le
// côté side ; chaque encart réunit un ou plusieurs éléments et prend une place proportionnelle à w.
const DATASETS = {
  pays: {file:"countries.json", object:"countries", grat:10},
  dep:  {file:"departements.json", object:"departements", prefix:"D", grat:2,
         side:"left", insets:[["971"],["972"],["973"],["974"],["976"]].map(ids=>({ids, w:1}))},
  us:   {file:"us-states.json", object:"states", prefix:"U", grat:5,
         side:"bottom", insets:[["02",1.8],["15",1.3],["72",1],["78",.6],["66",.6],["69",.6],["60",.6]].map(([id,w])=>({ids:[id], w}))},
  // les fleuves : des lignes, dessinées sur le fond des pays
  riv:  {file:"rivers.json", object:"rivers", prefix:"R", grat:10},
};
for(const k in DATASETS){ const X = DATASETS[k]; for(const b of X.insets||[]) b.ids = b.ids.map(code=>X.prefix+code); }
// éléments dessinés en encart, par jeu de données
const INSETS = Object.fromEntries(Object.entries(DATASETS).map(([k,X])=>[k,(X.insets||[]).flatMap(b=>b.ids)]));
const isInset = id => Object.values(INSETS).some(l=>l.includes(id));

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
  france:   {label:"France (départements)", ds:"dep", has: () => true,
             proj: merc(2.5, [[-4.8,48.4],[2.5,51.1],[8.2,49],[7.6,43.7],[9.6,41.4],[3.1,42.4],[-1.8,43.4]])},
  usa:      {label:"États-Unis (États)", ds:"us", has: () => true,
             proj: merc(-96, [[-124.7,48.4],[-95,49.4],[-67,44.8],[-80,25],[-97.4,25.9],[-117,32.5]])},
  // les grands fleuves, sur la carte du monde
  rworld:   {label:"Fleuves du monde", ds:"riv", has: () => true, projOf:"world"},
};
const regionOf = set => REGIONS[set] || REGIONS.europe;
const dsOf = set => regionOf(set).ds || "pays";
const projOf = set => { const R = regionOf(set); return R.proj || REGIONS[R.projOf].proj; };
// en Europe, la Russie et la Turquie sont cadrées sur leur partie européenne
const EUROPE_CROP = {"643":[[27,41],[60,70]],"792":[[26,36],[44,42]]};
const cropFor = (set,id) => (set==="europe" || set==="eu") ? EUROPE_CROP[id] : undefined;

// les chiffres sont gardés pour les numéros de département (« 2A », « 971 »)
const norm = s => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim().replace(/^(la|le|l|les) /,"");
const table = (items, keys) => { const m = new Map(); for(const c of items) for(const n of keys(c)) m.set(norm(n),c); return m; };
// numéros acceptés : « 01 » et « 1 »
const codes = d => d.code.startsWith("0") ? [d.code, d.code.slice(1)] : [d.code];
const names = table(C, c=>[c.name,...c.alt]);
const caps = table(C, c=>[c.cap,...c.capAlt]);
const depNames = table(D, d=>[d.name,...d.alt]);
const depNums = table(D, codes);
const depAny = new Map([...depNames,...depNums]);   // mode Nom : le nom ou le numéro
const prefs = table(D, d=>[d.cap,...d.capAlt]);
const usNames = table(U, s=>[s.name,...s.alt]);
const usCaps = table(U, s=>[s.cap,...s.capAlt]);
const rivNames = table(R, r=>[r.name,...r.alt]);
function lev(a,b){
  const d = Array.from({length:a.length+1},(_,i)=>[i]);
  for(let j=1;j<=b.length;j++) d[0][j]=j;
  for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++)
    d[i][j] = Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return d[a.length][b.length];
}

// Les modes de jeu. Tout ce qui distingue un mode est ici ; le reste du code ne teste jamais le mode.
//   ds         jeu de données du mode ("pays", "dep" ou "us")
//   role       ce que demande le mode (name, cap, shape, where, flag, num) : en changeant de région,
//              on garde le mode de même rôle, sinon le premier
//   view       ce que montre le cadre : "map" (pays en rose), "shape" (silhouette), "flag" (drapeau)
//   keep(c)    le pays peut-il être joué dans ce mode ?
//   answers    réponses acceptées pour un pays ; lookup : table où reconnaître une autre réponse exacte
//   wrongType  message si la saisie est dans la table wrongTable alors qu'on attend autre chose (sinon null)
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
  ds: "pays", view: "map", keep: onMap, input: "text",
  showTarget: () => true, zoomToTarget: () => true, minZoom: 1,
  placeholder: "Nom du pays",
  answers: c => [c.name, ...c.alt], lookup: "names", wrongType: null, wrongTable: "names",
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
// Villes souvent prises pour une capitale : refusées avec un message qui explique, sans donner la
// réponse. [noms acceptés pour la ville, lieu dont il s'agit (code ISO alpha-2 du pays, ou id U + code
// FIPS de l'État), message]. Les tests vérifient qu'aucune n'est une vraie réponse et que le message
// ne contient pas la capitale du lieu.
const trapsOf = rows => rows.map(([names, at, text]) => ({names, at, text}));
const CAP_TRAPS = trapsOf([
  [["Abidjan"], "CI", "Abidjan est la capitale économique de la Côte d'Ivoire, pas sa capitale."],
  [["Sydney"], "AU", "Sydney est la plus grande ville d'Australie, pas sa capitale."],
  [["Melbourne"], "AU", "Melbourne a été la capitale provisoire de l'Australie, ce n'est plus le cas."],
  [["Istanbul"], "TR", "Istanbul est la plus grande ville de Turquie, pas sa capitale."],
  [["Rio de Janeiro", "Rio"], "BR", "Rio de Janeiro a été la capitale du Brésil jusqu'en 1960, ce n'est plus le cas."],
  [["São Paulo"], "BR", "São Paulo est la plus grande ville du Brésil, pas sa capitale."],
  [["Lagos"], "NG", "Lagos est la plus grande ville du Nigeria et son ancienne capitale."],
  [["Dar es Salaam"], "TZ", "Dar es Salaam est la plus grande ville de Tanzanie, pas sa capitale."],
  [["Zurich"], "CH", "Zurich est la plus grande ville de Suisse, pas sa capitale."],
  [["Genève"], "CH", "Genève accueille l'ONU et de nombreuses organisations internationales, mais ce n'est pas la capitale de la Suisse."],
  [["Almaty", "Alma-Ata"], "KZ", "Almaty est la plus grande ville du Kazakhstan et son ancienne capitale."],
  [["Karachi"], "PK", "Karachi est la plus grande ville du Pakistan et son ancienne capitale."],
  [["Toronto"], "CA", "Toronto est la plus grande ville du Canada, pas sa capitale."],
  [["Montréal"], "CA", "Montréal est la plus grande ville du Québec, pas la capitale du Canada."],
  [["New York", "New York City"], "US", "New York est la plus grande ville des États-Unis, pas leur capitale."],
  [["Auckland"], "NZ", "Auckland est la plus grande ville de Nouvelle-Zélande et son ancienne capitale."],
  [["Casablanca"], "MA", "Casablanca est la plus grande ville du Maroc, pas sa capitale."],
  [["Dubaï"], "AE", "Dubaï est la plus grande ville des Émirats arabes unis, pas leur capitale."],
  [["Shanghai"], "CN", "Shanghai est la plus grande ville de Chine, pas sa capitale."],
  [["Bombay", "Mumbai"], "IN", "Bombay (Mumbai) est la capitale économique de l'Inde, pas sa capitale."],
  [["Saint-Pétersbourg", "Saint Petersburg", "St Petersburg"], "RU", "Saint-Pétersbourg a été la capitale de la Russie jusqu'en 1918, ce n'est plus le cas."],
  [["Hô Chi Minh-Ville", "Ho Chi Minh", "Saïgon"], "VN", "Hô Chi Minh-Ville (Saïgon) est la plus grande ville du Viêt Nam, pas sa capitale."],
  [["Rangoun", "Yangon"], "MM", "Rangoun (Yangon) est la plus grande ville de Birmanie et son ancienne capitale."],
  [["Douala"], "CM", "Douala est la plus grande ville du Cameroun, pas sa capitale."],
  [["Johannesburg"], "ZA", "Johannesburg est la plus grande ville d'Afrique du Sud, mais aucune de ses trois capitales."],
  [["Belize City"], "BZ", "Belize City est la plus grande ville du Belize et son ancienne capitale."],
  [["Bonn"], "DE", "Bonn a été la capitale de l'Allemagne de l'Ouest, ce n'est plus le cas."],
]);
const US_CAP_TRAPS = trapsOf([
  [["Los Angeles"], "U06", "Los Angeles est la plus grande ville de Californie, pas sa capitale."],
  [["San Francisco"], "U06", "San Francisco est une grande ville de Californie, pas sa capitale."],
  [["Chicago"], "U17", "Chicago est la plus grande ville de l'Illinois, pas sa capitale."],
  [["Miami"], "U12", "Miami est une grande ville de Floride, pas sa capitale."],
  [["Seattle"], "U53", "Seattle est la plus grande ville de l'État de Washington, pas sa capitale."],
  [["Houston"], "U48", "Houston est la plus grande ville du Texas, pas sa capitale."],
  [["Dallas"], "U48", "Dallas est une grande ville du Texas, pas sa capitale."],
  [["Philadelphie", "Philadelphia"], "U42", "Philadelphie est la plus grande ville de Pennsylvanie, pas sa capitale."],
  [["Las Vegas"], "U32", "Las Vegas est la plus grande ville du Nevada, pas sa capitale."],
  [["Detroit"], "U26", "Detroit est la plus grande ville du Michigan, pas sa capitale."],
  [["La Nouvelle-Orléans", "Nouvelle-Orléans", "New Orleans"], "U22", "La Nouvelle-Orléans est la plus grande ville de Louisiane, pas sa capitale."],
  [["Portland"], "U41", "Portland est la plus grande ville de l'Oregon et du Maine, mais la capitale d'aucun des deux."],
  [["Anchorage"], "U02", "Anchorage est la plus grande ville de l'Alaska, pas sa capitale."],
  [["Baltimore"], "U24", "Baltimore est la plus grande ville du Maryland, pas sa capitale."],
  [["Milwaukee"], "U55", "Milwaukee est la plus grande ville du Wisconsin, pas sa capitale."],
  [["Louisville"], "U21", "Louisville est la plus grande ville du Kentucky, pas sa capitale."],
  [["Charlotte"], "U37", "Charlotte est la plus grande ville de Caroline du Nord, pas sa capitale."],
  [["Kansas City"], "U29", "Kansas City est la plus grande ville du Missouri, pas sa capitale."],
  // « New York » seul est le nom de l'État : il garde le message « C'est un nom d'État »
  [["New York City"], "U36", "New York City est la plus grande ville de l'État de New York, pas sa capitale."],
]);

const MODES = {
  pays: { ...askCountry, label: "Pays", role: "name",
    title: "Quel est ce pays ?",
    lead: "Un pays s'allume en rose : tapez son nom en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Pays ${i} sur ${n}` },
  cap: { ...askCountry, label: "Capitales", role: "cap",
    title: "Quelle est cette capitale ?",
    lead: "Un pays s'allume en rose : tapez le nom de sa capitale en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    placeholder: "Nom de la capitale",
    answers: c => [c.cap, ...c.capAlt], lookup: "caps",
    wrongType: "C'est un nom de pays : on cherche sa capitale.",
    traps: CAP_TRAPS,
    prompt: c => c.name,
    sub: (c,i,n) => `Quelle est sa capitale ? (${i} sur ${n})`,
    ok: c => `Oui, la capitale de ${c.name} est ${c.cap}`,
    other: o => `Non, ${o.cap} est la capitale de ${o.name}.`,
    empty: "Tapez un nom de capitale.",
    reveal: c => c.cap,
    hints: [c => `elle commence par « ${c.cap.slice(0,1)} »`, c => `elle commence par « ${c.cap.slice(0,3)} »`],
    foundLabel: "capitales trouvées",
    missed: c => `${c.cap} (${c.name})` },
  shape: { ...askCountry, label: "Formes", role: "shape", view: "shape", keep: visible,
    title: "À qui est cette forme ?",
    lead: "La forme d'un pays s'affiche seule, sans ses voisins : tapez son nom en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Forme ${i} sur ${n}` },
  flag: { ...askCountry, label: "Drapeaux", role: "flag", view: "flag", keep: () => true,
    title: "À qui est ce drapeau ?",
    lead: "Un drapeau s'affiche : tapez le nom du pays en français. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (c,i,n) => `Drapeau ${i} sur ${n}` },
  where: { ...askCountry, label: "Localiser", role: "where", input: "click", keep: visible,
    showTarget: h => h>=2, zoomToTarget: h => h>=1, minZoom: 2,
    title: "Où est ce pays ?",
    lead: "Un nom de pays s'affiche : cliquez sur ce pays sur la carte. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: c => c.name,
    sub: (c,i,n) => `Cliquez sur ce pays sur la carte (${i} sur ${n})`,
    ok: c => `Oui, c'est bien ${c.name}`,
    other: o => `Non, ça c'est ${o.name}.`,
    hints: [() => "la carte se rapproche de sa région", () => "il clignote en rose sur la carte"] },
};
// Les départements. Le mode Nom accepte aussi le numéro ; les indices ne le donnent donc jamais.
const parity = d => /^\d+$/.test(d.code) ? (+d.code%2 ? "impair" : "pair") : null;
const askDep = {
  ds: "dep", view: "map", keep: () => true, input: "text",
  showTarget: () => true, zoomToTarget: () => true, minZoom: 1,
  placeholder: "Nom ou numéro du département",
  answers: d => [d.name, ...d.alt, ...codes(d)], lookup: "depAny", wrongType: null, wrongTable: "depNames",
  sub: () => null,
  ok: d => `Oui : ${d.name} (${d.code})`,
  other: o => `Non, ça c'est ${o.name} (${o.code}).`,
  empty: "Tapez un nom ou un numéro de département.",
  reveal: d => `${d.name} (${d.code})`,
  hints: [
    d => capGivesName(d) ? `son nom commence par « ${d.name.slice(0,1)} »` : `sa préfecture est ${d.cap}`,
    d => capGivesName(d) ? `son nom commence par « ${d.name.slice(0,3)} »` : `sa préfecture est ${d.cap}, son nom commence par « ${d.name.slice(0,2)} »`,
  ],
  foundLabel: "départements trouvés",
  missed: d => `${d.name} (${d.code})`,
};
const DEP_MODES = {
  dnom: { ...askDep, label: "Nom", role: "name",
    title: "Quel est ce département ?",
    lead: "Un département s'allume en rose : tapez son nom ou son numéro. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (d,i,n) => `Département ${i} sur ${n}` },
  dnum: { ...askDep, label: "Numéro", role: "num",
    title: "Quel est son numéro ?",
    lead: "Un département s'allume en rose avec son nom : tapez son numéro. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    placeholder: "Numéro du département",
    answers: d => codes(d), lookup: "depNums",
    wrongType: "C'est un nom de département : on cherche son numéro.",
    prompt: d => d.name,
    sub: (d,i,n) => `Quel est son numéro ? (${i} sur ${n})`,
    ok: d => `Oui, ${d.name} porte le numéro ${d.code}`,
    other: o => `Non, le ${o.code} est ${o.name}.`,
    empty: "Tapez un numéro de département.",
    reveal: d => d.code,
    hints: [
      d => d.code.startsWith("2") && !/^\d+$/.test(d.code) ? "c'est l'un des deux départements de Corse"
         : d.code.length===3 ? `il commence par « ${d.code.slice(0,2)} »` : `il commence par « ${d.code[0]} »`,
      d => !/^\d+$/.test(d.code) ? `il commence par « 2 » et finit par une lettre`
         : d.code.length===3 ? `il commence par « ${d.code.slice(0,2)} » et il est ${parity(d)}` : `il commence par « ${d.code[0]} » et il est ${parity(d)}`,
    ],
    foundLabel: "numéros trouvés",
    missed: d => `${d.code} (${d.name})` },
  dpref: { ...askDep, label: "Préfectures", role: "cap",
    title: "Quelle est cette préfecture ?",
    lead: "Un département s'allume en rose avec son nom : tapez sa préfecture. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    placeholder: "Nom de la préfecture",
    answers: d => [d.cap, ...d.capAlt], lookup: "prefs",
    wrongType: "C'est un nom de département : on cherche sa préfecture.",
    prompt: d => `${d.name} (${d.code})`,
    sub: (d,i,n) => `Quelle est sa préfecture ? (${i} sur ${n})`,
    ok: d => `Oui, la préfecture de ${d.name} est ${d.cap}`,
    other: o => `Non, ${o.cap} est la préfecture de ${o.name}.`,
    empty: "Tapez un nom de préfecture.",
    reveal: d => d.cap,
    hints: [d => `elle commence par « ${d.cap.slice(0,1)} »`, d => `elle commence par « ${d.cap.slice(0,3)} »`],
    foundLabel: "préfectures trouvées",
    missed: d => `${d.cap} (${d.name})` },
  dshape: { ...askDep, label: "Formes", role: "shape", view: "shape",
    title: "À qui est cette forme ?",
    lead: "La forme d'un département s'affiche seule, sans ses voisins : tapez son nom ou son numéro. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (d,i,n) => `Forme ${i} sur ${n}` },
  dwhere: { ...askDep, label: "Localiser", role: "where", input: "click",
    showTarget: h => h>=2, zoomToTarget: h => h>=1, minZoom: 2,
    title: "Où est ce département ?",
    lead: "Un nom de département s'affiche : cliquez sur ce département sur la carte. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: d => `${d.name} (${d.code})`,
    sub: (d,i,n) => `Cliquez sur ce département sur la carte (${i} sur ${n})`,
    ok: d => `Oui, c'est bien ${d.name}`,
    other: o => `Non, ça c'est ${o.name} (${o.code}).`,
    hints: [() => "la carte se rapproche de sa région", () => "il clignote en rose sur la carte"] },
};
// Les États des États-Unis : noms en français, l'anglais est accepté. Les territoires sont signalés.
const terr = s => s.status ? ` (${s.status})` : "";
const askState = {
  ds: "us", view: "map", keep: () => true, input: "text",
  showTarget: () => true, zoomToTarget: () => true, minZoom: 1,
  placeholder: "Nom de l'État",
  answers: s => [s.name, ...s.alt], lookup: "usNames", wrongType: null, wrongTable: "usNames",
  sub: () => null,
  ok: s => `Oui, c'est ${s.name}${terr(s)}`,
  other: o => `Non, ce n'est pas ${o.name}.`,
  empty: "Tapez un nom d'État.",
  reveal: s => s.name + terr(s),
  hints: [
    s => capGivesName(s) ? `son nom commence par « ${s.name.slice(0,1)} »` : `sa capitale est ${s.cap}`,
    s => capGivesName(s) ? `son nom commence par « ${s.name.slice(0,3)} »` : `sa capitale est ${s.cap}, son nom commence par « ${s.name.slice(0,2)} »`,
  ],
  foundLabel: "États trouvés",
  missed: s => s.name,
};
const US_MODES = {
  unom: { ...askState, label: "Nom", role: "name",
    title: "Quel est cet État ?",
    lead: "Un État s'allume en rose : tapez son nom, en français ou en anglais. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (s,i,n) => `État ${i} sur ${n}` },
  ucap: { ...askState, label: "Capitales", role: "cap",
    title: "Quelle est cette capitale ?",
    lead: "Un État s'allume en rose avec son nom : tapez le nom de sa capitale. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    placeholder: "Nom de la capitale",
    answers: s => [s.cap, ...s.capAlt], lookup: "usCaps",
    wrongType: "C'est un nom d'État : on cherche sa capitale.",
    traps: US_CAP_TRAPS,
    prompt: s => s.name + terr(s),
    sub: (s,i,n) => `Quelle est sa capitale ? (${i} sur ${n})`,
    ok: s => `Oui, la capitale de ${s.name} est ${s.cap}`,
    other: o => `Non, ${o.cap} est la capitale de ${o.name}.`,
    empty: "Tapez un nom de capitale.",
    reveal: s => s.cap,
    hints: [s => `elle commence par « ${s.cap.slice(0,1)} »`, s => `elle commence par « ${s.cap.slice(0,3)} »`],
    foundLabel: "capitales trouvées",
    missed: s => `${s.cap} (${s.name})` },
  ushape: { ...askState, label: "Formes", role: "shape", view: "shape",
    title: "À qui est cette forme ?",
    lead: "La forme d'un État s'affiche seule, sans ses voisins : tapez son nom, en français ou en anglais. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (s,i,n) => `Forme ${i} sur ${n}` },
  uwhere: { ...askState, label: "Localiser", role: "where", input: "click",
    showTarget: h => h>=2, zoomToTarget: h => h>=1, minZoom: 2,
    title: "Où est cet État ?",
    lead: "Un nom d'État s'affiche : cliquez sur cet État sur la carte. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: s => s.name + terr(s),
    sub: (s,i,n) => `Cliquez sur cet État sur la carte (${i} sur ${n})`,
    ok: s => `Oui, c'est bien ${s.name}`,
    other: o => `Non, ça c'est ${o.name}.`,
    hints: [() => "la carte se rapproche de sa région", () => "il clignote en rose sur la carte"] },
};
// Les grands fleuves : dessinés en lignes ; pas de forme (un trait seul ne se reconnaît pas).
// L'indice nomme les pays traversés, sauf ceux qui portent le nom du fleuve (Niger, Congo, Sénégal).
const countryName = iso => C.find(c=>c.iso===iso).name;
function crossed(r){
  const same = r.countries.filter(iso=>norm(countryName(iso)).includes(norm(r.name)));
  const list = r.countries.filter(iso=>!same.includes(iso)).map(countryName);
  if(same.length) list.push(same.length>1 ? "deux pays qui portent son nom" : "un pays qui porte son nom");
  return `${r.countries.length>1?"pays traversés":"pays traversé"} : ${list.join(", ")}`;
}
const askRiver = {
  ds: "riv", view: "map", keep: () => true, input: "text",
  showTarget: () => true, zoomToTarget: () => true, minZoom: 1,
  placeholder: "Nom du fleuve",
  answers: r => [r.name, ...r.alt], lookup: "rivNames", wrongType: null, wrongTable: "rivNames",
  sub: () => null,
  ok: r => `Oui, c'est ${r.name}`,
  other: o => `Non, ce n'est pas ${o.name}.`,
  empty: "Tapez un nom de fleuve.",
  reveal: r => r.name,
  hints: [crossed, r => `embouchure : ${r.mouth}, son nom commence par « ${r.name.slice(0, r.name.length>3 ? 2 : 1)} »`],   // Pô, Ob, Don : une lettre
  foundLabel: "fleuves trouvés",
  missed: r => r.name,
};
const RIV_MODES = {
  rnom: { ...askRiver, label: "Nom", role: "name",
    title: "Quel est ce fleuve ?",
    lead: "Un fleuve s'allume en rose : tapez son nom. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: (r,i,n) => `Fleuve ${i} sur ${n}` },
  rwhere: { ...askRiver, label: "Localiser", role: "where", input: "click",
    showTarget: h => h>=2, zoomToTarget: h => h>=1, minZoom: 2,
    title: "Où est ce fleuve ?",
    lead: "Un nom de fleuve s'affiche : cliquez sur ce fleuve sur la carte. Bonne réponse, on passe au suivant ; sinon, réessayez.",
    prompt: r => r.name,
    sub: (r,i,n) => `Cliquez sur ce fleuve sur la carte (${i} sur ${n})`,
    ok: r => `Oui, c'est bien ${r.name}`,
    other: o => `Non, ça c'est ${o.name}.`,
    hints: [() => "la carte se rapproche de sa région", () => "le fleuve clignote en rose sur la carte"] },
};
const MODES_OF = {pays: MODES, dep: DEP_MODES, us: US_MODES, riv: RIV_MODES};
const ALL_MODES = {...MODES, ...DEP_MODES, ...US_MODES, ...RIV_MODES};
const LOOKUP = { names, caps, depNames, depNums, depAny, prefs, usNames, usCaps, rivNames };
const modeOf = kind => ALL_MODES[kind] || MODES.pays;
// les modes proposés dans une région, et le mode à garder quand on change de région
const modesOf = set => MODES_OF[dsOf(set)];
const kindFor = (set, kind) => {
  const M = modeOf(kind), ds = dsOf(set);
  if(M.ds===ds) return kind;
  const modes = modesOf(set);
  return Object.keys(modes).find(k=>modes[k].role===M.role) || Object.keys(modes)[0];
};
// texte du survol d'un élément déjà trouvé
const tipOf = c => c.ds==="dep" ? `${c.code} ${c.name} · ${c.cap}` : c.ds==="riv" ? `${c.name} · se jette dans ${c.mouth}`
  : `${c.name}${c.ds==="us"?terr(c):""} · ${c.cap}`;

// Résultat : "empty", "ok", "typo" (acceptée avec une faute), "other" (réponse exacte d'un autre pays),
// "country" (nom de pays alors que le mode attend autre chose), "trap" (ville souvent prise pour
// la capitale, voir trapOf), "bad".
// Une faute de frappe n'est acceptée que si la saisie n'est pas au moins aussi proche d'un autre pays
// (« Nigeri » est plus proche de Nigeria que de Niger : refusé pour le Niger).
function check(guess,c,kind){
  const M = modeOf(kind), g = norm(guess);
  if(!g) return "empty";
  const table = LOOKUP[M.lookup], exact = table.get(g);
  if(exact===c) return "ok";
  if(exact) return "other";
  if(trapOf(guess,kind)) return "trap";
  if(M.wrongType && LOOKUP[M.wrongTable].has(g)) return "country";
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
// le message d'une ville piège du mode (traps), ou null
const trapOf = (guess,kind) => { const g = norm(guess);
  return (modeOf(kind).traps || []).find(t=>t.names.some(n=>norm(n)===g))?.text ?? null; };
const otherOf = (guess,kind) => LOOKUP[modeOf(kind).lookup].get(norm(guess)) || null;

// la série : les éléments de la région jouables dans le mode (le mode doit être celui de la région)
const poolFor = (set,kind) => { const R = regionOf(set), M = modeOf(kindFor(set,kind)); return ITEMS[dsOf(set)].filter(c=>R.has(c) && M.keep(c)).map(c=>c.id); };

// Corps principal d'un pays, pour sa silhouette et le cadrage de la carte : le plus grand polygone,
// et les autres s'ils sont assez proches de lui (îles côtières). Retire l'outre-mer, les Açores,
// les Canaries, Hawaï, les Galápagos… La Russie garde Kaliningrad : la distance tolérée grandit
// avec la taille du pays. geo : {area, centroid, distance} de d3-geo. id : pays, pour OUTLYING.
// Exceptions que la règle ne voit pas : la Norvège est si allongée que le Svalbard passe le seuil ;
// l'Alaska, cadré sans le chapelet des Aléoutiennes, garde une forme lisible.
// Kiribati : sa plus grande île (Kiritimati) est dans les îles de la Ligne, à 3 000 km de la
// capitale ; on garde les îles Gilbert (Tarawa) et on écarte les îles Phoenix et de la Ligne.
const OUTLYING = {
  "578": ([lon,lat]) => lat > 70.5 || lon < 0,   // Norvège : Svalbard, Jan Mayen
  "296": ([lon]) => lon < 0,                     // Kiribati : îles Phoenix et de la Ligne
  "U02": ([lon]) => lon > 0 || lon < -170,       // Alaska : les Aléoutiennes de l'ouest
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

// Meilleurs scores : pour chaque région et mode, les SCORES_MAX meilleures parties terminées,
// enregistrées dans le localStorage sous SCORES_KEY : {"europe|pays": [{found, total, errors,
// skipped, time (ms), date (ISO)}, …]}. Classement : plus d'éléments trouvés, puis moins
// d'erreurs, puis temps plus court.
const SCORES_KEY = "geo-quizz-scores", SCORES_MAX = 5;
const scoreKey = (set,kind) => `${set}|${kind}`;
const byRank = (a,b) => b.found-a.found || a.errors-b.errors || a.time-b.time;
// ajoute une partie terminée ; renvoie le nouveau tableau et son rang (0 : record, -1 : hors classement)
function addScore(table, set, kind, entry){
  const k = scoreKey(set,kind), list = [...(Array.isArray(table?.[k]) ? table[k] : []), entry].sort(byRank).slice(0,SCORES_MAX);
  return {table:{...table, [k]:list}, rank:list.indexOf(entry)};
}
function fmtT(ms){ const t=Math.floor(ms/1000), h=Math.floor(t/3600), m=Math.floor(t/60)%60, s=String(t%60).padStart(2,'0'); return h ? `${h}:${String(m).padStart(2,'0')}:${s}` : `${m}:${s}`; }

const TINY = C.filter(c=>c.tiny).map(c=>c.id);
const api = {C,D,U,R,byId,ALIAS,BY_NAME,REGIONS,DATASETS,MODES,DEP_MODES,US_MODES,RIV_MODES,ALL_MODES,INSETS,isInset,TINY,names,caps,depNames,depNums,prefs,usNames,usCaps,rivNames,norm,lev,check,otherOf,trapOf,poolFor,projOf,dsOf,modesOf,modeOf,kindFor,tipOf,cropFor,countryIdOf,mainPolygons,fmtT,SCORES_KEY,SCORES_MAX,scoreKey,addScore};
if(typeof module==="object" && module.exports) module.exports = api; else root.GeoQuiz = api;
})(typeof globalThis!=="undefined" ? globalThis : this);
