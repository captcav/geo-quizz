// geo-quizz : la page des meilleurs scores (scores.html). Lit le classement enregistré par le jeu
// (app/game.js, recordScore) dans le localStorage ; ?last=<date> met en avant la partie qui vient de finir.
{
const {REGIONS, modesOf, modeOf, SCORES_KEY, scoreKey, fmtT} = GeoQuiz;
const $ = s=>document.getElementById(s);
const last = new URLSearchParams(location.search).get("last");
const shortLabel = set => REGIONS[set].label.replace(/ \(.*\)$/,"");
const day = iso => new Date(iso).toLocaleDateString("fr-FR", {day:"numeric", month:"short", year:"numeric"});
const load = () => { try{ const t = JSON.parse(localStorage.getItem(SCORES_KEY)); return t && typeof t==="object" ? t : {}; }catch(e){ return {}; } };

function render(){
  const table = load();
  const sections = Object.keys(REGIONS).map(set=>{
    const modes = Object.keys(modesOf(set)).map(kind=>[kind, table[scoreKey(set,kind)]]).filter(([,l])=>Array.isArray(l) && l.length);
    if(!modes.length) return "";
    return `<section class="region-scores"><h2>${shortLabel(set)}</h2>` + modes.map(([kind,list])=>
      `<h3 id="${scoreKey(set,kind)}">${modeOf(kind).label}</h3>
      <table class="scores-table"><thead><tr><th>#</th><th>Trouvés</th><th>Erreurs</th><th>Temps</th><th>Date</th></tr></thead><tbody>` +
      list.map((e,i)=>`<tr${e.date===last?' class="last"':""}><td>${i+1}</td><td>${e.found} / ${e.total} (${Math.round(e.found/e.total*100)} %)</td><td>${e.errors}</td><td>${fmtT(e.time)}</td><td>${day(e.date)}</td></tr>`).join("") +
      `</tbody></table>`).join("") + `</section>`;
  }).join("");
  $("list").innerHTML = sections || `<p class="empty">Aucune partie terminée pour l'instant. Terminez une partie pour la voir ici.</p>`;
  $("reset").hidden = !sections;
  // ancre de la région et du mode de la dernière partie (le lien du bilan) : on y descend
  // (sans ancre, location.hash vaut "" : il faut null, et non cette chaîne vide, pour ne rien faire)
  const target = location.hash ? document.getElementById(decodeURIComponent(location.hash.slice(1))) : null;
  target?.scrollIntoView({block:"start"});
}
$("reset").onclick = ()=>{ if(confirm("Effacer tous les meilleurs scores de ce navigateur ?")){ localStorage.removeItem(SCORES_KEY); render(); } };
render();
}
