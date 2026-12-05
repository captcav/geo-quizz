// La table des modes : chaque mode est complet et cohérent.
import { test } from "node:test";
import assert from "node:assert/strict";
import core from "../../jeu/core.js";

const { C, byId, MODES, check, otherOf, poolFor } = core;
const FR = byId.get("250"), DE = byId.get("276");

test("les 4 modes, dans l'ordre des boutons", () => {
  assert.deepEqual(Object.keys(MODES), ["pays", "cap", "shape", "flag"]);
  assert.deepEqual(Object.values(MODES).map(m => m.label), ["Pays", "Capitales", "Formes", "Drapeaux"]);
});

for (const [kind, M] of Object.entries(MODES)) {
  test(`mode ${kind} : tous les champs sont présents et du bon type`, () => {
    for (const k of ["label", "title", "lead", "placeholder", "empty", "foundLabel"]) assert.equal(typeof M[k], "string", k);
    for (const k of ["answers", "prompt", "sub", "ok", "other", "reveal", "missed"]) assert.equal(typeof M[k], "function", k);
    assert.ok(["map", "shape", "flag"].includes(M.view), "view");
    assert.ok(["names", "caps"].includes(M.lookup), "lookup");
    assert.ok(M.wrongType === null || typeof M.wrongType === "string", "wrongType");
    assert.ok(Array.isArray(M.excludes) && M.excludes.every(id => byId.has(id)), "excludes");
    assert.ok(Array.isArray(M.hints) && M.hints.length >= 1, "hints");
  });

  test(`mode ${kind} : la réponse révélée par « Passer » est acceptée, pour chaque pays de la série`, () => {
    for (const id of poolFor("all", kind)) {
      const c = byId.get(id);
      assert.equal(check(M.reveal(c), c, kind), "ok", `${kind} ${c.name}`);
      for (const a of M.answers(c)) assert.equal(check(a, c, kind), "ok", `${kind} ${a}`);
    }
  });

  test(`mode ${kind} : textes produits non vides, indices qui ne donnent pas la réponse entière`, () => {
    for (const id of poolFor("all", kind)) {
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
    }
  });
}

test("seul le mode Capitales signale un nom de pays tapé par erreur", () => {
  assert.equal(check("France", FR, "cap"), "country");
  for (const kind of ["pays", "shape", "flag"]) assert.equal(MODES[kind].wrongType, null);
});

test("otherOf retrouve le pays d'une réponse exacte d'un autre pays", () => {
  assert.equal(otherOf("allemagne", "pays"), DE);
  assert.equal(otherOf("Berlin", "cap"), DE);
  assert.equal(otherOf("Berlin", "pays"), null);
  assert.equal(otherOf("xyz", "flag"), null);
});

test("un mode inconnu se comporte comme le mode Pays", () => {
  assert.equal(check("France", FR, "inconnu"), "ok");
  assert.equal(poolFor("all", "inconnu").length, 47);
});
