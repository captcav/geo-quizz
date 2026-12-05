# geo-quizz

Quiz de géographie sur les pays d'Europe.
Une page web statique en D3.js : pas de serveur, pas de build, rien à installer.

## Contenu

```
jeu/      le quiz : 4 modes (Pays, Capitales, Formes, Drapeaux)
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

- **Séries :** toute l'Europe (47 pays) ou l'Union européenne (27). Le mode Formes exclut
  le Vatican, Monaco et Saint-Marin, trop petits à cette échelle.
- **Saisie tolérante :** les accents, majuscules, tirets et articles sont ignorés, une petite
  faute de frappe est acceptée (distance de Levenshtein), et les noms courants ou locaux sont
  reconnus (Hollande, Kiev, Wien…).
- **Aides :** indice, possibilité de passer, score, chronomètre (en pause quand l'onglet est
  caché) et bilan de fin.
- **Sauvegarde :** la partie en cours est enregistrée dans le `localStorage` du navigateur.

### Organisation du code

- `C` (dans `core.js`) est le tableau des pays : id ISO numérique, nom, capitale, UE, noms alternatifs. Il est
  complété par `CAPALT` (autres noms des capitales) et `ISO2` (fichier du drapeau).
- `S` contient l'état de la partie (mode, série, ordre, trouvés, passés, erreurs, temps).
- `check()` (dans `core.js`) normalise la saisie et la compare aux noms acceptés.
- `paint()` colore la carte, `ui()` met à jour le panneau, `drawShape()` / `drawFlag()`
  affichent le calque des modes Formes et Drapeaux.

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

- `test/unit/` : vérification des réponses (`check`, `norm`, `lev`), cohérence des données
  (noms, alias, drapeaux, séries) et silhouettes calculées sur les vraies frontières
  (Chypre entière, outre-mer retiré…).
- `test/e2e/` : joue une partie dans chacun des 4 modes. Les tests vérifient que le pays à
  deviner est visible au premier plan, testent les messages, l'indice et « Passer », la reprise
  après rechargement, une partie complète jusqu'au bilan, et l'absence de défilement horizontal
  sur téléphone.

Les tests e2e servent `jeu/` sur `localhost:4173`, et la page charge D3 depuis jsDelivr : il
faut une connexion réseau. La page expose `window.__geoQuiz` (lecture seule : état de la partie
et pays à deviner) pour que les tests sachent quoi répondre.

## Publication

Le quiz est publié comme artifact Claude. Le dossier `jeu/` est publié tel quel, JSON et
drapeaux compris, parce que la page ne peut charger que ses propres fichiers et quelques CDN.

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
