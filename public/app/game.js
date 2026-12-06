// geo-quizz, interface 1/6 : l'état de la partie (S), son enregistrement et le chronomètre.
// Les scripts de app/ sont des scripts classiques chargés dans l'ordre par index.html : ils partagent
// leurs déclarations (const, let, function), et chacun n'utilise au chargement que ceux d'avant.
const {byId,ALIAS,REGIONS,DATASETS,ALL_MODES,isInset,check,otherOf,trapOf,poolFor,projOf,dsOf,modesOf,modeOf,kindFor,tipOf,cropFor,countryIdOf,mainPolygons,fmtT} = GeoQuiz;
// partie en cours, enregistrée dans le localStorage du navigateur sous cette clé (voir save et boot)
const SAVE_KEY = "geo-quizz", SAVE_VERSION = 2;
const $ = s=>document.getElementById(s);
const svg = d3.select("#map"), fig = $("fig"), tip = $("tip");

// ---------- partie ----------
// S : {v, set, kind, order, idx, found, skipped, errors, hint, elapsed}
let S = null;
const mode = () => modeOf(S.kind);
const current = () => S.idx<S.order.length ? byId.get(S.order[S.idx]) : null;
const shuffle = a => { for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; };

function newGame(set = S?.set || "europe", kind = S?.kind || "pays"){
  kind = kindFor(set, kind);   // en changeant de région, on garde le mode équivalent
  S = {v:SAVE_VERSION, set, kind, order:shuffle(poolFor(set,kind)), idx:0, found:[], skipped:[], errors:0, hint:0, elapsed:0};
  runStart = null;
}
function restore(saved){
  const ok = saved && typeof saved==="object" && saved.kind in ALL_MODES && saved.set in REGIONS
    && modeOf(saved.kind).ds===dsOf(saved.set)
    && Array.isArray(saved.order) && saved.order.every(id=>byId.has(id));
  if(!ok) return false;
  S = {v:SAVE_VERSION, found:[], skipped:[], errors:0, hint:0, idx:0, ...saved, elapsed:+saved.elapsed||0};
  return true;
}
function save(){ try{ localStorage.setItem(SAVE_KEY,JSON.stringify({...S,elapsed:elapsed()})); }catch(e){} }

// ---------- chronomètre : temps cumulé, en pause quand l'onglet est caché ou la partie finie ----------
let runStart = null;
const elapsed = () => S.elapsed + (runStart!=null ? performance.now()-runStart : 0);
const run = () => { if(runStart==null && ready() && current() && !document.hidden && !onStart()) runStart = performance.now(); };
const pause = () => { if(runStart!=null){ S.elapsed += performance.now()-runStart; runStart = null; } };
const tick = () => { $("s-time").textContent = $("pill-t").textContent = fmtT(elapsed()); };
