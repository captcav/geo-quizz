// geo-quizz, interface 5/6 : les actions du joueur (répondre, cliquer, indice, passer).
// ---------- actions ----------
function start(){
  save(); tick(); run(); feedback("","info"); $("answer").value="";
  if(!ready()){ render(); loadData(); }
  else if(drawnProj!==projOf(S.set) || drawnDs!==dsOf(S.set)) drawMap(); else { render(); focusTarget(); }
}

function next(){
  S.idx++; S.hint=0;
  if(!current()){ pause(); recordScore(); }
  save(); tick(); render(); focusTarget();
  $("answer").value="";
  // téléphone : le clavier se referme et la page remonte, pour voir toute la carte et le pays suivant
  if(narrow.matches){ document.activeElement?.blur(); window.scrollTo({top:0, behavior:"smooth"}); }
  else if(current() && mode().input==="text") $("answer").focus({preventScroll:true});
}

// la croix vide le champ et y laisse le curseur (sur téléphone, le clavier reste ouvert)
$("clear").addEventListener("pointerdown", e => e.preventDefault());   // le champ ne perd pas le focus
$("clear").onclick = () => { $("answer").value = ""; $("answer").focus({preventScroll:true}); };
// de même, appuyer sur Indice ne retire pas le curseur du champ (le clavier ne se ferme pas pour se rouvrir)
$("hint").addEventListener("pointerdown", e => e.preventDefault());

function submit(e){
  e.preventDefault();
  const cur = current(); if(!cur) return;
  const M = mode(), v = $("answer").value, r = check(v,cur,S.kind);
  if(r==="empty"){ feedback(M.empty,"info"); return; }
  if(r==="ok"||r==="typo"){
    S.found.push(cur.id);
    feedback(M.ok(cur) + (r==="ok" ? " !" : " (attention à l'orthographe)."),"good");
    next();
    return;
  }
  S.errors++; save(); renderScore();
  const other = otherOf(v,S.kind);
  const why = r==="trap" ? trapOf(v,S.kind) : r==="country" ? M.wrongType : other ? M.other(other) : "Ce n'est pas ça.";
  feedback(`${why} Réessayez.`,"bad");
  const inp = $("answer"); inp.classList.remove("shake"); void inp.offsetWidth; inp.classList.add("shake"); inp.select();
}

// mode Localiser : le joueur clique un pays sur la carte (un glisser pour déplacer la carte n'est pas un clic)
function pick(d, el){
  const cur = current();
  if(!cur || mode().input!=="click") return;
  const c = d.item; if(!c) return;
  const M = mode();
  if(c===cur){
    S.found.push(cur.id);
    feedback(M.ok(cur)+" !","good");
    next();
    return;
  }
  S.errors++; save(); renderScore();
  feedback(`${M.other(c)} Réessayez.`,"bad");
  d3.select(el).classed("miss",true).transition().delay(500).on("end",function(){ d3.select(this).classed("miss",false); });
}

function hint(){
  const cur = current(); if(!cur) return;
  const M = mode(), before = [M.showTarget(S.hint), M.zoomToTarget(S.hint)];
  S.hint = Math.min(S.hint+1, M.hints.length); save();
  feedback(`Indice : ${M.hints[S.hint-1](cur)}.`,"info");
  // l'indice peut montrer le pays ou rapprocher la carte (mode Localiser)
  if(before[0]!==M.showTarget(S.hint) || before[1]!==M.zoomToTarget(S.hint)){ renderView(); focusTarget(); }
  // sur ordinateur, le curseur revient dans le champ ; sur téléphone, le clavier reste comme il était
  // (ouvert si le joueur tapait, fermé sinon : l'indice se lit sur la carte, que le clavier cacherait)
  if(M.input==="text" && !narrow.matches) $("answer").focus({preventScroll:true});
}

function skip(){
  const cur = current(); if(!cur) return;
  S.skipped.push(cur.id);
  feedback(`C'était ${mode().reveal(cur)}.`,"info");
  next();
}
