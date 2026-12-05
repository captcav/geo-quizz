# geo-quizz

Quiz de géographie sur les pays d'Europe.
Une page web statique en D3.js : pas de serveur, pas de build, rien à installer.

## Contenu

```
jeu/      le quiz : 5 modes (Pays, Capitales, Formes, Drapeaux, Localiser)
```

Le dossier `jeu/` est autonome :

- `index.html` contient le HTML, le CSS et le code de l'interface (carte D3, partie, affichage).
- `core.js` contient les données des pays et la logique pure (vérification des réponses,
  séries, découpage des silhouettes), sans DOM : il est chargé par la page et par les tests.
- `countries-50m.json` contient les frontières (TopoJSON).
- `jeu/flags/` contient les drapeaux, un SVG par code ISO alpha-2 (`FR.svg`, `DE.svg`…).
- `jeu/licenses/` contient les licences des données redistribuées (frontières, drapeaux).

## Lancer en local

La page charge ses fichiers avec `fetch`, ce qui ne fonctionne pas en `file://`.
Il faut donc passer par un petit serveur :

```bash
cd jeu
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

## Le quiz

| Mode | Ce qui s'affiche | Ce qu'on tape |
|---|---|---|
| Pays | le pays en rose sur la carte | son nom |
| Capitales | le pays en rose et son nom | sa capitale |
| Formes | la silhouette seule du pays | son nom |
| Drapeaux | le drapeau | le nom du pays |
| Localiser | le nom d'un pays | on clique ce pays sur la carte |

- **Séries :** toute l'Europe (47 pays) ou l'Union européenne (27). Les modes Formes et
  Localiser excluent le Vatican, Monaco et Saint-Marin, trop petits à cette échelle.
- **Localiser :** aucun pays n'est en rose et la carte reste en vue d'ensemble. Le 1er indice
  rapproche la carte de la région, le 2e fait clignoter le pays.
- **Saisie tolérante :** les accents, majuscules, tirets et articles sont ignorés, une petite
  faute de frappe est acceptée (distance de Levenshtein), et les noms courants ou locaux sont
  reconnus (Hollande, Kiev, Wien…).
- **Aides :** indice, possibilité de passer, score, chronomètre (en pause quand l'onglet est
  caché) et bilan de fin.
- **Sauvegarde :** la partie en cours est enregistrée dans le `localStorage` du navigateur.

### Organisation du code

**`core.js`** : données et logique pure, sans DOM.

- `C` : le tableau des pays (id ISO numérique, nom, capitale, UE, noms alternatifs). Il est
  complété par `CAPALT` (autres noms des capitales) et `ISO2` (fichier du drapeau).
- `MODES` : la table des modes de jeu. Chaque mode déclare tout ce qui le distingue : textes,
  vue (`map`, `shape` ou `flag`), pays exclus, réponses acceptées, messages, indices, réponse
  révélée.
- `check()` normalise la saisie et la compare aux réponses du mode ; `poolFor()` donne la série.

**`index.html`** : l'interface. Elle lit `MODES[S.kind]` et ne teste jamais le mode.

- `S` : l'état de la partie, enregistré dans le `localStorage` (champ de version `v`).
- `renderModeButtons()`, `renderPrompt()`, `renderScore()`, `renderEnd()` : le panneau.
- `renderView()` : le seul aiguillage d'affichage. La carte reste dessous ; le calque de la
  silhouette ou du drapeau la couvre selon la vue du mode.
- `submit()`, `hint()`, `skip()`, `next()` : les actions du joueur.

**Ajouter un mode** : ajouter une entrée à `MODES`. Le bouton est généré automatiquement et
les tests de `test/unit/modes.test.mjs` vérifient qu'il est complet. Un mode avec une nouvelle
vue demande aussi son dessin dans `renderView()`.

Deux entités n'ont pas d'id numérique dans les données de frontières : elles sont reconnues
par leur nom (`BY_NAME`). Le Kosovo porte l'id `XK` dans le code, et le nord de Chypre
(« N. Cyprus ») est rattaché à Chypre.

## Tests

```bash
npm install          # une fois : Playwright, d3-geo, topojson-client
npm test             # tout
npm run test:unit    # tests unitaires (node --test), sans navigateur
npm run test:e2e     # tests de bout en bout (Playwright, dans le Chrome installé)
```

- `test/unit/` : vérification des réponses (`check`, `norm`, `lev`), table des modes, cohérence des données
  (noms, alias, drapeaux, séries) et silhouettes calculées sur les vraies frontières
  (Chypre entière, outre-mer retiré…).
- `test/e2e/` : joue une partie dans chacun des 5 modes. Les tests vérifient que le pays à
  deviner est visible au premier plan, testent les messages, l'indice et « Passer », la reprise
  après rechargement, une partie complète jusqu'au bilan, et l'absence de défilement horizontal
  sur téléphone.

Les tests e2e servent `jeu/` sur `localhost:4173`, et la page charge D3 depuis jsDelivr : il
faut une connexion réseau. La page expose `window.__geoQuiz` (lecture seule : état de la partie
et pays à deviner) pour que les tests sachent quoi répondre.

## Publication

**GitHub Pages** : https://captcav.github.io/geo-quizz/

À chaque push sur `main`, le workflow `.github/workflows/pages.yml` lance les tests unitaires
et de bout en bout, puis publie le dossier `jeu/` s'ils passent. Si un test échoue, rien
n'est publié et la version en ligne reste la précédente. Les pull requests sont testées mais
pas publiées.

**Artifact Claude** : le dossier `jeu/` y est aussi publié tel quel, JSON et drapeaux compris,
parce que la page ne peut charger que ses propres fichiers et quelques CDN.
https://claude.ai/artifact/Ajy4acPXxhPNbUjX35xnLo

## Sources et licences

Le code du projet est sous licence MIT (voir `LICENSE`). Les données et bibliothèques
tierces gardent leur propre licence.

Les textes des licences des fichiers redistribués sont dans `jeu/licenses/`, publiés avec la page.

- Frontières : [Natural Earth](https://www.naturalearthdata.com/) (domaine public), via
  [world-atlas 2.0.2](https://github.com/topojson/world-atlas) (ISC).
- Drapeaux : [country-flag-icons 1.5.13](https://gitlab.com/catamphetamine/country-flag-icons)
  (MIT). Les emblèmes y sont simplifiés.
- Bibliothèques, chargées depuis jsDelivr : [D3.js 7.9.0](https://d3js.org/) (ISC) et
  [topojson-client 3.1.0](https://github.com/topojson/topojson-client) (ISC).
