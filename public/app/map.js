// geo-quizz, interface 2/6 : la carte D3 (projection, encarts, couleurs, cadrage) et les calques
// des modes Formes et Drapeaux.
// ---------- carte (D3) ----------
// frontières chargées : pays (toujours), départements, États et fleuves (à la demande, avec leur région)
const geoData = {pays:null, dep:null, us:null, riv:null};
const ready = () => !!geoData.pays && !!geoData[dsOf(S.set)];
// ce qui est dessiné : {geo, item (élément du quiz, ou null pour le décor), alias, path (son geoPath)}
// drawnProj, drawnDs : projection et jeu de données du dernier dessin (Monde et Fleuves du monde ont
// la même projection, mais pas la même carte)
let drawn = [], zoom, gRoot, projection, drawnProj = null, drawnDs = null;
let drawnW = 0;   // largeur de la carte au dernier dessin : boot.js ne redessine que si elle change
const countryOf = f => byId.get(countryIdOf(f.id, f.properties.name)) || null;
const featuresOf = c => drawn.filter(d=>d.item===c && !d.alias);
const GEO = {area:d3.geoArea, centroid:d3.geoCentroid, distance:d3.geoDistance};
const isLine = g => g && (g.type==="LineString" || g.type==="MultiLineString");
// corps principal (sans l'outre-mer ni les îles lointaines), pour la silhouette et le cadrage :
// {shape, path}, path étant le geoPath avec lequel il est dessiné (encart ou carte principale).
// Un fleuve est gardé en entier.
function mainShape(c){
  const ds = featuresOf(c), polys = [];
  if(ds.length && isLine(ds[0].geo.geometry)) return {shape:ds[0].geo, path:ds[0].path, line:true};
  for(const d of ds){
    const g = d.geo.geometry; if(!g) continue;
    polys.push(...(g.type==="Polygon" ? [g.coordinates] : g.type==="MultiPolygon" ? g.coordinates : []));
  }
  const kept = mainPolygons(polys, GEO, c.id);
  return kept.length ? {shape:{type:"Feature",geometry:{type:"MultiPolygon",coordinates:kept}}, path:ds[0].path} : null;
}
// projection de la région, cadrée sur la carte
function makeProjection(W,H, extent = [[16,16],[W-16,H-16]]){
  const P = projOf(S.set);
  return d3.geoMercator().rotate([-P.lon,0]).fitExtent(extent,{type:"MultiPoint",coordinates:P.points});
}

function fill(d){
  const c = d.item;
  if(!c || !S.order.includes(c.id)) return "var(--far)";
  if(S.found.includes(c.id)) return "var(--sky)";
  if(S.skipped.includes(c.id)) return "var(--skip)";
  return c.ds==="riv" ? "var(--river)" : "var(--non)";
}

// carte d'un jeu à encarts (départements, États-Unis) : la carte principale sur fond de pays voisins,
// l'outre-mer en encarts sur un côté (à gauche, ou en bande du bas), chacun cadré sur ses éléments
function subLayout(ds,W,H){
  const X = DATASETS[ds], feats = geoData[ds], gap = 8, B = X.insets, sum = B.reduce((a,b)=>a+b.w,0);
  const idOf = f => X.prefix+f.id, left = X.side==="left";
  // largeur de la colonne de gauche, ou hauteur de la bande du bas
  const t = left ? Math.min(150, Math.max(70, W*.2)) : Math.min(140, Math.max(70, H*.2));
  const free = (left ? H : W) - 32 - gap*(B.length-1);
  projection = makeProjection(W,H, left ? [[t+32,16],[W-16,H-16]] : [[16,16],[W-16,H-t-32]]);
  const main = d3.geoPath(projection);
  let at = 16;
  const insets = B.map(b=>{
    const len = free*b.w/sum;
    const box = left ? [[16,at],[16+t,at+len]] : [[at,H-16-t],[at+len,H-16]];
    at += len+gap;
    const fs = b.ids.map(id=>feats.find(f=>idOf(f)===id));
    // cadré sur le corps principal (sans les atolls lointains d'Hawaï), centré sur lui (l'Alaska
    // traverse l'antiméridien), et coupé au bord de l'encart
    const polys = fs.flatMap(f=>{ const g = f.geometry; return mainPolygons(g.type==="Polygon" ? [g.coordinates] : g.coordinates, GEO, idOf(f)); });
    const body = {type:"MultiPolygon", coordinates:polys};
    const pr = d3.geoMercator().rotate([-d3.geoCentroid(body)[0],0]).fitExtent([[box[0][0]+6,box[0][1]+6],[box[1][0]-6,box[1][1]-6]],body).clipExtent(box);
    const path = d3.geoPath(pr);
    const ds = fs.map(f=>({geo:f, item:byId.get(idOf(f)), path}));
    return {box, ds, d: ds.length===1 ? ds[0] : null};
  });
  return {
    path: main, boxes: insets.map(x=>({box:x.box, d:x.d})),
    drawn: [
      ...geoData.pays.map(f=>({geo:f, item:null, path:main})),   // décor : les pays voisins
      ...feats.filter(f=>!isInset(idOf(f))).map(f=>({geo:f, item:byId.get(idOf(f)), path:main})),
      ...insets.flatMap(x=>x.ds),
    ],
  };
}
function drawMap(){
  if(!ready() || !fig.clientWidth || !fig.clientHeight) return;   // carte cachée (écran de départ sur téléphone)
  const W = fig.clientWidth, H = fig.clientHeight, ds = dsOf(S.set), X = DATASETS[ds];
  drawnW = W;
  let path, boxes = [];
  if(X.insets) ({path, boxes, drawn} = subLayout(ds,W,H));
  else {
    projection = makeProjection(W,H); path = d3.geoPath(projection);
    drawn = ds==="pays" ? geoData.pays.map(f=>({geo:f, item:countryOf(f), alias:!!ALIAS[f.id], path}))
      // fleuves : les pays en décor, les fleuves par-dessus
      : [...geoData.pays.map(f=>({geo:f, item:null, path})), ...geoData[ds].map(f=>({geo:f, item:byId.get(X.prefix+f.id), path}))];
  }
  drawnProj = projOf(S.set); drawnDs = ds;
  svg.selectAll("*").remove();
  gRoot = svg.append("g");
  gRoot.append("path").attr("class","grat").attr("d",path(d3.geoGraticule().step([DATASETS[ds].grat,DATASETS[ds].grat])()));
  // un encart d'un seul élément se clique en entier : Guam ou les Samoa n'y font que quelques pixels
  gRoot.selectAll("rect.inset").data(boxes).join("rect").attr("class","inset")
    .attr("x",({box})=>box[0][0]).attr("y",({box})=>box[0][1]).attr("width",({box})=>box[1][0]-box[0][0]).attr("height",({box})=>box[1][1]-box[0][1])
    .on("click",(e,b)=>{ if(b.d) pick(b.d, gRoot.selectAll("path.land").filter(d=>d===b.d).node()); });
  // survol d'un élément déjà trouvé ou passé : son nom
  const tipOn = sel => sel.on("pointermove",(e,d)=>{
      const c = d.item;
      const known = c && (S.found.includes(c.id)||S.skipped.includes(c.id));
      if(!known){ tip.style.opacity=0; return; }
      const [x,y] = d3.pointer(e,fig);
      tip.textContent = tipOf(c); tip.style.left=x+"px"; tip.style.top=y+"px"; tip.style.opacity=1;
    })
    .on("pointerleave",()=>tip.style.opacity=0);
  const cls = d => !d.item && ds!=="pays" ? "land decor" : isLine(d.geo.geometry) ? "land river" : "land";
  tipOn(gRoot.selectAll("path.land").data(drawn).join("path").attr("class",cls).attr("d",d=>d.path(d.geo))
    .on("click",(e,d)=>pick(d,e.currentTarget)));
  // un fleuve n'a que quelques pixels de large : un trait invisible plus épais reçoit le survol et le clic
  const rivers = gRoot.selectAll("path.river");
  tipOn(gRoot.selectAll("path.hit").data(rivers.data()).join("path").attr("class","hit").attr("d",d=>d.path(d.geo))
    .on("click",(e,d)=>pick(d, rivers.filter(r=>r===d).node())));
  // les encarts couvrent le décor (pays voisins), les départements passent au-dessus, puis les fleuves
  gRoot.selectAll("rect.inset").raise();
  gRoot.selectAll("path.land:not(.decor)").raise();
  gRoot.selectAll("path.hit").raise();
  zoom = d3.zoom().scaleExtent([1,60]).translateExtent([[-W,-H],[2*W,2*H]])
    .on("zoom",e=>{ gRoot.attr("transform",e.transform); tip.style.opacity=0; gRoot.select("circle.ring").attr("r",d=>ringRadius(d,e.transform.k)); });
  svg.call(zoom).on("dblclick.zoom",null);
  render(); focusTarget(0);
}

// couleurs de la carte, pays à deviner en rose, cercle autour des tout petits pays
function paintMap(){
  if(!gRoot) return;
  const cur = current(), show = cur && mode().showTarget(S.hint);
  gRoot.selectAll("path.land").attr("fill",fill).classed("target",d=>show && d.item===cur).classed("dot",false);
  gRoot.selectAll("path.river").style("stroke",fill);   // un fleuve se colore par son trait
  gRoot.selectAll("path.target").raise();
  gRoot.selectAll("path.hit").raise();
  gRoot.selectAll("circle.ring").remove();
  const main = show && mainShape(cur);
  if(!main) return;
  const {shape, path} = main;
  const [[x0,y0],[x1,y1]] = path.bounds(shape);
  // petit pays, ou archipel étendu fait d'îles minuscules (Kiribati, îles Marshall…) : on l'entoure
  const k = d3.zoomTransform(svg.node()).k;
  const tiny = Math.max(x1-x0,y1-y0)<14 || (!main.line && path.area(shape)*k*k<RING_AREA);
  gRoot.selectAll("path.target").classed("dot",tiny);
  if(tiny){
    gRoot.append("circle").attr("class","ring").datum(Math.hypot(x1-x0,y1-y0)/2)
      .attr("cx",(x0+x1)/2).attr("cy",(y0+y1)/2).attr("r",d=>ringRadius(d,k));
  }
}
// en dessous de cette surface à l'écran (en px², au zoom courant), un pays rose ne se voit pas
const RING_AREA = 40;
// rayon du cercle : au moins 14 px à l'écran, et assez grand pour englober tout l'archipel
const ringRadius = (halfDiag,k) => Math.max(14/k, halfDiag + 8/k);

function focusTarget(dur=750){
  if(!zoom) return;
  const cur = current();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(!cur || !mode().zoomToTarget(S.hint)){ svg.transition().duration(reduce?0:dur).call(zoom.transform,d3.zoomIdentity); return; }
  const main = mainShape(cur); if(!main) return;
  // un élément en encart le remplit déjà : zoomer dessus masquerait la carte
  if(isInset(cur.id)){ svg.transition().duration(reduce?0:dur).call(zoom.transform,d3.zoomIdentity).on("end",paintMap); return; }
  const W = fig.clientWidth, H = fig.clientHeight, crop = cropFor(S.set, cur.id);
  let x0,y0,x1,y1;
  if(crop){ const p=crop.map(projection); [x0,x1]=d3.extent(p,d=>d[0]); [y0,y1]=d3.extent(p,d=>d[1]); }
  else [[x0,y0],[x1,y1]] = main.path.bounds(main.shape);
  // zoom modéré : le pays reste entouré de ses voisins
  const k = Math.max(mode().minZoom, Math.min(2.5, 0.18/Math.max((x1-x0)/W,(y1-y0)/H)));
  // sur téléphone, l'élément est cadré un peu au-dessus du milieu : il reste visible au-dessus du clavier
  const t = d3.zoomIdentity.translate(W/2, narrow.matches ? H*.62 : H/2).scale(k).translate(-(x0+x1)/2,-(y0+y1)/2);
  svg.transition().duration(reduce?0:dur).call(zoom.transform,t).on("end",paintMap);
}

// ---------- calques des modes Formes et Drapeaux ----------
function drawShape(cur){
  const sh = d3.select("#shape"); sh.selectAll("*").remove();
  const geo = cur && ready() && mainShape(cur)?.shape; if(!geo) return;
  const W = fig.clientWidth, H = fig.clientHeight, pad = Math.max(24, Math.min(W,H)*.1);
  const [cx,cy] = d3.geoCentroid(geo);
  const pr = d3.geoAzimuthalEqualArea().rotate([-cx,-cy]).fitExtent([[pad,pad],[W-pad,H-pad]],geo);
  const d = d3.geoPath(pr)(geo);
  sh.append("path").attr("class","shadow").attr("d",d).attr("transform","translate(6,8)");
  sh.append("path").attr("class","sil").attr("d",d);
}
function drawFlag(cur){
  const img = $("flag-img");
  if(cur){ const src = `flags/${cur.iso}.svg`; if(img.getAttribute("src")!==src) img.setAttribute("src",src); img.style.visibility = ""; }
  else img.style.visibility = "hidden";
  const nx = S.order[S.idx+1]; if(nx) new Image().src = `flags/${byId.get(nx).iso}.svg`; // précharge le suivant
}

// le seul aiguillage d'affichage : la carte reste dessous, un calque la couvre selon la vue du mode
function renderView(){
  const view = mode().view, cur = current();
  $("shape").style.display = view==="shape" ? "" : "none";
  $("flag").style.display = view==="flag" ? "" : "none";
  document.querySelector(".tools").style.display = view==="map" ? "" : "none";
  fig.classList.toggle("pick", mode().input==="click");
  if(view==="shape") drawShape(cur);
  if(view==="flag") drawFlag(cur);
  paintMap();
}
