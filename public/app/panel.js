// geo-quizz, interface 3/6 : le panneau (boutons de mode, question, score, bilan, messages).
// ---------- panneau ----------
// boutons de mode, générés depuis la table des modes de la région
function renderModeButtons(){
  const kinds = Object.keys(modesOf(S.set));
  if($("kinds").dataset.ds!==dsOf(S.set)){
    $("kinds").dataset.ds = dsOf(S.set);
    $("kinds").innerHTML = kinds.map(k=>`<button id="kind-${k}" data-kind="${k}" aria-pressed="false">${modeOf(k).label}</button>`).join("");
  }
  for(const b of document.querySelectorAll("[data-kind]")) b.setAttribute("aria-pressed", b.dataset.kind===S.kind);
  const sel = $("region");
  sel.innerHTML = Object.entries(REGIONS).map(([k,R])=>`<option value="${k}">${R.label} (${poolFor(k,S.kind).length})</option>`).join("");
  sel.value = S.set;
}
function renderPrompt(){
  const M = mode(), cur = current(), n = S.order.length, i = S.idx+1;
  $("title").textContent = M.title;
  $("lead").textContent = M.lead;
  $("answer").placeholder = M.placeholder;
  $("answer").setAttribute("aria-label", M.placeholder);
  $("prompt").textContent = cur ? M.prompt(cur,i,n) : "Partie terminée";
  const sub = cur && M.sub(cur,i,n);
  $("sub").hidden = !sub;
  if(sub) $("sub").textContent = sub;
  $("form").style.display = M.input==="text" ? "" : "none";
  for(const id of ["answer","hint","skip"]) $(id).disabled = !cur;
  $("form").querySelector(".submit").disabled = !cur;   // « Valider » (« Jouer » et « Rejouer » ont aussi la classe .submit)
}
function renderScore(){
  const n = S.order.length;
  $("ctx-region").textContent = shortLabel(S.set);
  $("ctx-mode").textContent = modeOf(S.kind).label;
  $("pill-n").textContent = `${S.found.length} / ${n}`;
  $("s-found").textContent = S.found.length;
  $("s-err").textContent = S.errors;
  $("s-left").textContent = n - S.found.length - S.skipped.length;
  $("bar").innerHTML = `<i style="width:${S.found.length/n*100}%;background:var(--sky)"></i><i style="width:${S.skipped.length/n*100}%;background:var(--skip)"></i>`;
}
function renderEnd(){
  const end = $("end");
  if(current()){ end.hidden = true; return; }
  const M = mode(), n = S.order.length, pct = Math.round(S.found.length/n*100);
  const missed = S.skipped.map(id=>M.missed(byId.get(id)));
  const rank = S.scoredAt ? scoreRank() : -1, key = scoreKey(S.set,S.kind);
  const best = rank===0 ? (loadScores()[key].length>1 ? "Nouveau record !" : "Premier score enregistré pour cette région et ce mode.")
             : rank>0 ? `${rank+1}<sup>e</sup> meilleur score.` : "";
  const link = `scores.html${S.scoredAt?`?last=${encodeURIComponent(S.scoredAt)}`:""}#${encodeURIComponent(key)}`;
  end.innerHTML = `<h2>${pct===100&&!S.errors?"Sans faute !":"Bravo !"}</h2><p>${S.found.length} ${M.foundLabel} sur ${n} (${pct} %), ${S.errors} erreur${S.errors>1?"s":""}, en ${fmtT(elapsed())}.</p>${best?`<p class="best">${best}</p>`:""}${missed.length?`<p class="missed">Passés : ${missed.map(t=>t.replace(/[&<>]/g,"")).join(", ")}</p>`:""}<div class="row" style="margin-top:12px"><button id="again" class="submit">Rejouer</button><a class="btn" id="to-scores" href="${link}">Meilleurs scores</a></div>`;
  end.hidden = false;
  $("again").onclick = ()=>{ newGame(); start(); };
}
function render(){ renderModeButtons(); renderPrompt(); renderScore(); renderEnd(); renderView(); }

function feedback(text,kind){ const fb=$("fb"); fb.textContent=text; fb.className="fb "+kind; }
