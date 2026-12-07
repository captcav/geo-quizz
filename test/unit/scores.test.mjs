// Meilleurs scores : classement des parties terminées (core.js, addScore).
import { test } from "node:test";
import assert from "node:assert/strict";
import core from "../../public/core.js";

const { addScore, scoreKey, SCORES_MAX } = core;
const game = (found, errors, time, date = String(Math.random())) => ({ found, total: 10, errors, skipped: 10 - found, time, date });

test("classement : plus trouvés, puis moins d'erreurs, puis plus rapide", () => {
  let t = {};
  for (const g of [game(8, 0, 60000), game(10, 3, 90000), game(10, 1, 120000), game(10, 1, 100000)]) t = addScore(t, "europe", "pays", g).table;
  assert.deepEqual(t["europe|pays"].map(g => [g.found, g.errors, g.time]),
    [[10, 1, 100000], [10, 1, 120000], [10, 3, 90000], [8, 0, 60000]]);
});

test("rang renvoyé : 0 pour un record, -1 hors classement ; au plus SCORES_MAX parties gardées", () => {
  let t = {};
  for (let i = 0; i < SCORES_MAX; i++) t = addScore(t, "eu", "cap", game(10, 0, 1000 * (i + 1))).table;
  let r = addScore(t, "eu", "cap", game(10, 0, 500));
  assert.equal(r.rank, 0);
  assert.equal(r.table["eu|cap"].length, SCORES_MAX);
  r = addScore(r.table, "eu", "cap", game(2, 9, 999999));
  assert.equal(r.rank, -1);
  r = addScore(r.table, "eu", "cap", game(10, 0, 2500));
  assert.equal(r.rank, 3);
});

test("chaque région et mode a son propre classement, un tableau abîmé ne casse rien", () => {
  const t = addScore({ "europe|pays": "abîmé" }, "europe", "pays", game(5, 0, 1)).table;
  assert.equal(t["europe|pays"].length, 1);
  assert.equal(scoreKey("france", "dnom"), "france|dnom");
  assert.equal(addScore(null, "us", "unom", game(1, 0, 1)).rank, 0);
});
