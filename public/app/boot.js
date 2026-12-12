// geo-quizz, interface 6/6 : le chargement des frontières, le démarrage et les boutons.
// ---------- démarrage ----------
async function fetchTopo({file:url, object}){
  const res = await fetch(url);
  if(!res.ok) throw new Error("HTTP "+res.status);
  const reader = res.body.getReader(); const chunks=[]; let n=0;
  for(;;){ const {done,value} = await reader.read(); if(done) break; chunks.push(value); n+=value.length; $("load").textContent = `Chargement des frontières… ${Math.round(n/1024)} Ko`; }
  const topo = JSON.parse(new TextDecoder().decode(await new Blob(chunks).arrayBuffer()));
  return topojson.feature(topo, topo.objects[object]).features;
}
// charge ce qui manque pour la région en cours (les pays servent aussi de décor aux départements)
let loading = null;
function loadData(){
  if(loading) return loading;
  $("load").hidden = false; $("load").textContent = "Chargement des frontières…";
  loading = (async()=>{
    for(const ds of ["pays", dsOf(S.set)]) if(!geoData[ds]) geoData[ds] = await fetchTopo(DATASETS[ds]);
  })().then(()=>{
    loading = null;
    if(!ready()) return loadData();   // la région a changé pendant le chargement
    $("load").hidden = true;
    drawMap(); run();
  }, err=>{ loading = null; $("load").textContent = "Impossible de charger les frontières ("+err.message+")."; });
  return loading;
}

// reprend la partie en cours (rechargement à chaud, sinon localStorage), ou en démarre une
function boot(data){
  let saved = data && data.order ? data : null;
  if(!saved){ try{ saved = JSON.parse(localStorage.getItem(SAVE_KEY)); }catch(e){} }
  if(!restore(saved)) newGame();
  if(narrow.matches) showStart();
  render(); tick();
  setInterval(tick,250);
  // redessine quand la largeur de la carte change. On compare à la largeur du dernier dessin (drawnW) :
  // le premier appel, que le navigateur fait toujours, et celui qui suit « Jouer » sur téléphone
  // trouvent la carte déjà dessinée à la bonne largeur, et ne la redessinent pas une seconde fois.
  const ro = new ResizeObserver(()=>{ if(Math.abs(fig.clientWidth-drawnW)>2) drawMap(); });
  ro.observe(fig);
  loadData();
}

$("kinds").addEventListener("click",e=>{ const k = e.target.closest("[data-kind]")?.dataset.kind; if(k && k!==S.kind){ newGame(undefined,k); start(); } });
$("region").addEventListener("change",e=>{ const s = e.target.value; if(s in REGIONS && s!==S.set){ newGame(s); start(); } });
$("form").addEventListener("submit",submit);
$("hint").onclick = hint;
$("skip").onclick = skip;
$("restart").onclick = ()=>{ newGame(); start(); };
$("zin").onclick = ()=>zoom && svg.transition().duration(300).call(zoom.scaleBy,1.6);
$("zout").onclick = ()=>zoom && svg.transition().duration(300).call(zoom.scaleBy,1/1.6);
$("zfocus").onclick = ()=>focusTarget(500);
document.addEventListener("visibilitychange",()=>{ if(document.hidden){ pause(); save(); } else run(); });

// lecture seule pour les tests de bout en bout (pays à deviner, état de la partie)
window.__geoQuiz = { state: () => S, current: () => current() };
window.claude?.hot?.snapshot?.(()=>({...S,elapsed:elapsed()}));
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data ?? {});

// app installée et jeu hors ligne : le service worker garde les fichiers du jeu sur l'appareil (sw.js).
// Enregistré une fois la page chargée, pour ne pas ralentir son premier affichage. Certaines pages
// intégrées (cadre isolé) refusent les service workers : le jeu marche alors sans.
window.addEventListener("load", () => {
  try { navigator.serviceWorker?.register("sw.js").catch(() => {}); } catch (e) {}
});
