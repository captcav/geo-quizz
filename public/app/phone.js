// geo-quizz, interface 4/6 : le téléphone (sous 860 px) : message sur la carte, écran de départ.
// ---------- téléphone ----------
// Sous 860 px, le message de réponse passe en bandeau sur la carte : la carte ne bouge pas quand il change.
const narrow = matchMedia("(max-width:860px)");
const placeFeedback = () => { if(narrow.matches) fig.append($("fb")); else $("form").after($("fb")); };
narrow.addEventListener("change", placeFeedback); placeFeedback();

// Écran de départ : sous 860 px, la page s'ouvre sur le choix de la région et du mode ; « Jouer » lance
// la partie, « ‹ » y revient (le chronomètre est alors en pause). Au-dessus, cet écran n'existe pas.
const onStart = () => narrow.matches && document.body.classList.contains("on-start");
const shortLabel = set => REGIONS[set].label.replace(/ \(.*\)$/,"");
const UNITS = {pays:["pays","pays"], dep:["département","départements"], us:["État","États"], riv:["fleuve","fleuves"]};
let pick0 = null;   // choix en cours sur l'écran de départ : {set, kind}
let played = false; // une partie a été ouverte depuis le chargement : « Reprendre » la propose même sans réponse
function renderStart(){
  const {set, kind} = pick0;
  $("start-regions").innerHTML = Object.keys(REGIONS).map(k=>{
    const n = poolFor(k, kindFor(k, kind)).length, u = UNITS[dsOf(k)][n>1?1:0];
    return `<button type="button" data-set="${k}" aria-pressed="${k===set}"><b>${shortLabel(k)}</b><span>${n} ${u}</span></button>`;
  }).join("");
  const kinds = Object.keys(modesOf(set)), cur = kindFor(set, kind);
  $("start-kinds").innerHTML = kinds.map(k=>`<button type="button" data-pick="${k}" aria-pressed="${k===cur}">${modeOf(k).label}</button>`).join("");
  $("play").textContent = `Jouer : ${shortLabel(set)}, ${modeOf(cur).label}`;
  const done = S.found.length + S.skipped.length;
  $("resume").hidden = !current() || !(done || played);
  $("resume").textContent = `Reprendre : ${shortLabel(S.set)}, ${modeOf(S.kind).label} (${S.found.length} / ${S.order.length})`;
}
function showStart(){
  pause(); save();
  pick0 = {set:S.set, kind:S.kind};
  document.body.classList.add("on-start");
  renderStart(); window.scrollTo(0,0);
}
function showGame(){ played = true; document.body.classList.remove("on-start"); window.scrollTo(0,0); tick(); run(); }
$("start-regions").addEventListener("click",e=>{ const k = e.target.closest("[data-set]")?.dataset.set; if(k){ pick0 = {set:k, kind:kindFor(k, pick0.kind)}; renderStart(); } });
$("start-kinds").addEventListener("click",e=>{ const k = e.target.closest("[data-pick]")?.dataset.pick; if(k){ pick0.kind = k; renderStart(); } });
$("play").onclick = ()=>{ newGame(pick0.set, pick0.kind); showGame(); start(); };
$("resume").onclick = ()=>{ showGame(); render(); focusTarget(0); };
$("back").onclick = showStart;
$("start").append(document.querySelector("aside .credits").cloneNode(true));   // règles et crédits, aussi au départ
narrow.addEventListener("change",()=>{ if(onStart()) pause(); else run(); });
