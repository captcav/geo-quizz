// La table des modes : chaque mode est complet et cohérent.
import { test } from "node:test";
import assert from "node:assert/strict";
import core from "../../public/core.js";

const { C, byId, MODES, check, otherOf, trapOf, poolFor } = core;
const FR = byId.get("250"), DE = byId.get("276");

test("les 5 modes, dans l'ordre des boutons", () => {
  assert.deepEqual(Object.keys(MODES), ["pays", "cap", "shape", "flag", "where"]);
  assert.deepEqual(Object.values(MODES).map(m => m.label), ["Pays", "Capitales", "Formes", "Drapeaux", "Localiser"]);
});

for (const [kind, M] of Object.entries(MODES)) {
  test(`mode ${kind} : tous les champs sont présents et du bon type`, () => {
    for (const k of ["label", "title", "lead", "placeholder", "empty", "foundLabel"]) assert.equal(typeof M[k], "string", k);
    for (const k of ["answers", "prompt", "sub", "ok", "other", "reveal", "missed", "showTarget", "zoomToTarget"]) assert.equal(typeof M[k], "function", k);
    assert.ok(["text", "click"].includes(M.input), "input");
    assert.ok(M.minZoom >= 1 && M.minZoom <= 2.5, "minZoom (le zoom est plafonné à 2,5)");
    // on ne clique que sur la carte
    if (M.input === "click") assert.equal(M.view, "map");
    assert.ok(["map", "shape", "flag"].includes(M.view), "view");
    assert.ok(["names", "caps"].includes(M.lookup), "lookup");
    assert.ok(M.wrongType === null || typeof M.wrongType === "string", "wrongType");
    assert.equal(typeof M.keep, "function", "keep");
    assert.ok(Array.isArray(M.hints) && M.hints.length >= 1, "hints");
  });

  test(`mode ${kind} : la réponse révélée par « Passer » est acceptée, pour chaque pays du monde`, () => {
    for (const id of poolFor("world", kind)) {
      const c = byId.get(id);
      assert.equal(check(M.reveal(c), c, kind), "ok", `${kind} ${c.name}`);
      for (const a of M.answers(c)) assert.equal(check(a, c, kind), "ok", `${kind} ${a}`);
    }
  });

  test(`mode ${kind} : textes produits non vides, indices qui ne donnent pas la réponse entière`, () => {
    for (const id of poolFor("world", kind)) {
      const c = byId.get(id);
      assert.ok(M.prompt(c, 1, 47).length > 0);
      const sub = M.sub(c, 1, 47);
      assert.ok(sub === null || sub.length > 0);
      for (const h of M.hints) assert.ok(h(c).length > 0);
    }
    // le premier indice ne contient jamais la réponse attendue (le second peut en donner le début)
    for (const c of C) {
      const first = M.hints[0](c).toLowerCase(), answer = M.reveal(c).toLowerCase();
      if (answer.length > 3) assert.ok(!first.includes(answer), `${kind} : le 1er indice donne « ${M.reveal(c)} »`);
      // ni la capitale quand elle forme le début du nom (Tunis / Tunisie, Sao Tomé / Sao Tomé-et-Principe)
      if (kind !== "cap" && kind !== "where" && c.name.toLowerCase().startsWith(c.cap.toLowerCase()))
        assert.ok(!first.includes(c.cap.toLowerCase()), `${kind} : le 1er indice donne le début de « ${c.name} »`);
    }
  });
}

test("seul le mode Capitales signale un nom de pays tapé par erreur", () => {
  assert.equal(check("France", FR, "cap"), "country");
  for (const kind of ["pays", "shape", "flag"]) assert.equal(MODES[kind].wrongType, null);
});

test("modes à saisie : le pays est montré tout de suite ; Localiser : seulement après 2 indices", () => {
  for (const kind of ["pays", "cap"]) {
    assert.equal(MODES[kind].showTarget(0), true);
    assert.equal(MODES[kind].zoomToTarget(0), true);
  }
  const W = MODES.where;
  assert.deepEqual([0, 1, 2].map(W.showTarget), [false, false, true]);
  assert.deepEqual([0, 1, 2].map(W.zoomToTarget), [false, true, true]);
  assert.equal(W.hints.length, 2);
  // micro-États exclus : impossibles à cliquer à cette échelle
  assert.equal(poolFor("europe", "where").length, 44);
});

test("Abidjan est refusée pour la Côte d'Ivoire, avec un message qui ne donne pas la réponse", () => {
  const CI = C.find(c => c.iso === "CI");
  assert.equal(check("Yamoussoukro", CI, "cap"), "ok");
  assert.equal(check("abidjan", CI, "cap"), "trap");
  assert.equal(check("Abidjan", byId.get("276"), "cap"), "trap");   // aussi pour un autre pays
  assert.match(trapOf("ABIDJAN", "cap"), /capitale économique/);
  assert.equal(trapOf("Abidjan", "pays"), null);
});

// villes piège des modes Capitales (pays, États-Unis)
for (const [kind, placeOf] of [["cap", at => C.find(c => c.iso === at)], ["ucap", at => byId.get(at)]]) {
  const M = MODES[kind] ?? core.US_MODES[kind], table = core[M.lookup];
  test(`villes piège (${kind}) : jamais une vraie réponse, reconnues pour tout élément, sans trahir la capitale`, () => {
    assert.ok(M.traps.length > 10);
    for (const t of M.traps) {
      const place = placeOf(t.at);
      assert.ok(place, `${t.names[0]} : lieu ${t.at} introuvable`);
      for (const n of t.names) {
        assert.equal(table.get(core.norm(n)), undefined, `${n} est une vraie réponse`);
        assert.equal(check(n, place, kind), "trap", `${n} pour ${place.name}`);
        assert.equal(trapOf(n, kind), t.text);
        // une faute de frappe sur la vraie capitale n'est jamais prise pour une ville piège
        for (const a of M.answers(place)) assert.ok(core.lev(core.norm(n), core.norm(a)) > 2, `${n} trop proche de ${a}`);
      }
      assert.match(t.text, new RegExp("^" + t.names[0].replace(/[()]/g, "\\$&")));
      const words = ` ${core.norm(t.text)} `;   // mots entiers : « Le Cap » devient « cap », présent dans « capitales »
      for (const a of M.answers(place)) assert.ok(!words.includes(` ${core.norm(a)} `), `le message de ${t.names[0]} contient ${a}`);
    }
  });
}

test("« New York » reste un nom d'État en mode Capitales des États-Unis, une ville piège pour les pays", () => {
  assert.equal(check("New York", byId.get("U36"), "ucap"), "country");
  assert.equal(check("New York City", byId.get("U36"), "ucap"), "trap");
  assert.equal(check("New York", C.find(c => c.iso === "US"), "cap"), "trap");
});

test("otherOf retrouve le pays d'une réponse exacte d'un autre pays", () => {
  assert.equal(otherOf("allemagne", "pays"), DE);
  assert.equal(otherOf("Berlin", "cap"), DE);
  assert.equal(otherOf("Berlin", "pays"), null);
  assert.equal(otherOf("xyz", "flag"), null);
});

test("un mode inconnu se comporte comme le mode Pays", () => {
  assert.equal(check("France", FR, "inconnu"), "ok");
  assert.equal(poolFor("europe", "inconnu").length, 47);
  assert.equal(poolFor("inconnue", "pays").length, 47);   // région inconnue : l'Europe
});
