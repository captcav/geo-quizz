# geo-quizz

Quiz de géographie sur les pays du monde, continent par continent, sur les départements français,
sur les États des États-Unis et sur les grands fleuves du monde.
Une page web statique en D3.js : pas de serveur ni de dépendance externe, rien à installer pour jouer.

**Jouer : https://captcav.github.io/geo-quizz/** — ou scanner ce QR code avec un téléphone, puis
installer le jeu sur l'écran d'accueil (voir « Installer comme une app »).

<img src="docs/qr-code.svg" width="180" height="180" alt="QR code de https://captcav.github.io/geo-quizz/">

## Contenu

```
public/   le quiz : 5 modes (Pays, Capitales, Formes, Drapeaux, Localiser)
scripts/  génération des fichiers de public/ marqués « généré » ci-dessous (npm run build)
docs/     le QR code du README (généré avec segno, en bleu du jeu sur blanc)
```

Le dossier `public/` est autonome :

- `index.html` contient le HTML de la page, `style.css` sa mise en page, et `app/` le code de
  l'interface en six scripts (partie, carte D3, panneau, téléphone, actions, démarrage).
- `fonts/` contient la police Hanken Grotesk.
- `scores.html` et `scores.js` : la page des meilleurs scores.
- `data.js` contient la liste des pays (noms, capitales, continents…), celle des départements, celle des États des États-Unis et celle des fleuves. Il est **généré** :
  ne pas le modifier à la main (voir « Données des pays »).
- `core.js` contient la logique pure (régions, vérification des réponses, séries, découpage
  des silhouettes), sans DOM : il est chargé par la page et par les tests.
- `countries.json` contient les frontières des pays (TopoJSON). Il est **généré** (voir « Fichiers générés »).
- `departements.json` contient celles des départements, chargées seulement si l'on choisit la France. Il est **généré**.
- `us-states.json` contient celles des États-Unis, chargées seulement si l'on choisit les États-Unis. Il est **généré**.
- `rivers.json` contient les tracés des fleuves, chargés seulement si l'on choisit « Fleuves du monde ». Il est **généré**.
- `lib.js` contient la partie de D3 et de topojson-client dont la page se sert. Il est **généré**.
- `public/flags/` contient les drapeaux, un SVG par code ISO alpha-2 (`FR.svg`, `DE.svg`…), dans leurs vraies proportions. Il est **généré** (voir « Fichiers générés »).
- `public/licenses/` contient les licences des données redistribuées (frontières, drapeaux, liste des pays).
- `manifest.webmanifest`, `icons/` et `sw.js` font du jeu une app installable qui marche hors ligne
  (voir « Installer comme une app »). La liste des fichiers de `sw.js` est **générée**, les icônes aussi.

## Lancer en local

La page charge ses fichiers avec `fetch`, ce qui ne fonctionne pas en `file://`.
Il faut donc passer par un petit serveur :

```bash
cd public
python3 -m http.server 8000
# puis ouvrir http://localhost:8000
```

Le service worker (`sw.js`) s'installe aussi en local. En local, il passe toujours d'abord par le
réseau : une modification se voit au rechargement, et ce qu'il garde ne sert que sans réseau.

## Installer comme une app

Le jeu s'installe sur l'écran d'accueil d'un téléphone et s'ouvre alors en plein écran, sans la
barre d'adresse du navigateur, avec le globe pour icône. Il marche ensuite sans réseau.

- **iPhone (Safari)** : bouton Partager, puis « Sur l'écran d'accueil ».
- **Android (Chrome)** : menu ⋮, puis « Installer l'application » (ou « Ajouter à l'écran d'accueil »).
- **Ordinateur (Chrome, Edge)** : l'icône d'installation à droite de la barre d'adresse.

Ce qui le permet :

- `manifest.webmanifest` : le nom, les couleurs, l'ouverture en plein écran dans le dossier du jeu
  (`./`, qui marche aussi bien en local qu'à `/geo-quizz/` sur GitHub Pages) et les icônes.
- `icons/` : le globe du favicon sur le fond de la page, en 192 et 512 px (Android, ordinateur)
  et en 180 px pour l'iPhone. Le globe tient dans le disque central qu'Android garde quand il
  découpe l'icône en rond. Régénérées par `npm run build:icons` si le favicon change.
- `sw.js`, le service worker : à la première visite, il garde sur l'appareil les pages, les
  scripts, la police, les frontières (pays, départements, États-Unis), les fleuves, puis les 202
  drapeaux, soit environ 3,4 Mo (1,2 Mo transférés, compressés). Le jeu, les drapeaux et les meilleurs
  scores s'ouvrent alors sans réseau.

**Mises à jour.** En ligne, les fichiers gardés servent d'abord : le jeu démarre tout de suite,
même sur un mauvais réseau. À chaque ouverture, le navigateur revérifie `sw.js`. La publication y
met le numéro du commit (voir « Publication »), donc après une publication il a changé : le
nouveau service worker télécharge la nouvelle version en arrière-plan, dans un nouveau cache, et
efface l'ancien. La partie ouverte garde sa version ; la nouvelle arrive à l'ouverture suivante.

## Le quiz

| Mode | Ce qui s'affiche | Ce qu'on tape |
|---|---|---|
| Pays | le pays en rose sur la carte | son nom |
| Capitales | le pays en rose et son nom | sa capitale |
| Formes | la silhouette seule du pays | son nom |
| Drapeaux | le drapeau | le nom du pays |
| Localiser | le nom d'un pays | on clique ce pays sur la carte |

Avec la région **France (départements)**, les modes deviennent :

| Mode | Ce qui s'affiche | Ce qu'on tape |
|---|---|---|
| Nom | le département en rose | son nom ou son numéro |
| Numéro | le département en rose et son nom | son numéro (« 33 », « 2A », « 1 » ou « 01 ») |
| Préfectures | le département en rose et son nom | sa préfecture |
| Formes | la silhouette seule du département | son nom ou son numéro |
| Localiser | le nom d'un département | on clique ce département sur la carte |

Les 101 départements sont joués : les 96 de métropole et les 5 d'outre-mer, dessinés en encarts
à gauche de la métropole (la carte ne zoome pas sur eux). En changeant de région, le mode
équivalent est gardé (Capitales ↔ Préfectures, Formes ↔ Formes…).

Avec la région **États-Unis (États)**, les modes sont Nom, Capitales, Formes et Localiser. Les
noms se tapent en français (Californie, Caroline du Nord) ou en anglais (California, North
Carolina). 56 entités sont jouées : les 50 États, Washington D.C. et les 5 territoires habités
(Porto Rico, îles Vierges, Guam, Mariannes du Nord, Samoa américaines), signalés « (territoire) ».
L'Alaska, Hawaï et les territoires sont dessinés en encarts sous la carte ; un encart se clique
en entier en mode Localiser, car Guam ou les Samoa n'y font que quelques pixels.

Avec la région **Fleuves du monde**, les modes sont Nom (le fleuve en rose, on tape son nom) et
Localiser (on clique le fleuve). 46 grands fleuves de tous les continents sont joués, sur la
carte du monde : un seul jeu, sans région par continent. Les fleuves sont tracés en lignes sur
le fond des pays. Un fleuve n'a que quelques pixels de large : en mode Localiser, un trait invisible
de 16 px le long du fleuve reçoit le clic. Les noms anglais ou locaux sont acceptés (Rhein, Yangtze,
fleuve Jaune). Le 1er indice donne les pays traversés (sans nommer ceux qui portent le nom du fleuve :
Niger, Congo, Sénégal), le 2e l'embouchure et les premières lettres. Le Saint-Laurent n'est pas
joué : Natural Earth n'en trace qu'un court tronçon.

- **Régions :** Europe (47 pays), Union européenne (27), Afrique (55), Asie (49), Amérique
  du Nord avec l'Amérique centrale et les Caraïbes (25), Amérique du Sud (13), Océanie (14)
  et Monde (201). Chaque région est une carte plate (Mercator) centrée sur elle ;
  les silhouettes du mode Formes restent dessinées sans déformation (projection centrée sur le pays). La Russie et la Turquie sont en Europe et en Asie.
- **Pays retenus :** les 193 membres de l'ONU, le Vatican, le Kosovo, la Palestine et Taïwan,
  et cinq grands territoires (Groenland, Sahara occidental, Porto Rico, Nouvelle-Calédonie,
  Malouines), soit 202. Tuvalu, absent des frontières à cette échelle, ne se joue qu'en mode
  Drapeaux.
- **Pays trop petits :** les modes Formes et Localiser excluent les pays de moins de 100 km²
  (Vatican, Monaco, Saint-Marin, Nauru, Tuvalu…).
- **Localiser :** aucun pays n'est en rose et la carte reste en vue d'ensemble. Le 1er indice
  rapproche la carte de la région, le 2e fait clignoter le pays.
- **Saisie tolérante :** les accents, majuscules, tirets et articles sont ignorés, une petite
  faute de frappe est acceptée (distance de Levenshtein), et les noms courants ou locaux sont
  reconnus (Hollande, Kiev, Wien, Pékin ou Beijing…). Une faute de frappe n'est pas acceptée
  si elle est aussi proche d'un autre pays (« Nigeri » : Niger ou Nigeria ?).
- **Aides :** indice, possibilité de passer, score, chronomètre (en pause quand l'onglet est
  caché) et bilan de fin.
- **Sauvegarde :** la partie en cours est enregistrée dans le `localStorage` du navigateur.
- **Meilleurs scores :** chaque partie terminée est classée avec celles de sa région et de son
  mode (le plus d'éléments trouvés, puis le moins d'erreurs, puis le temps le plus court). Les 5
  meilleures sont gardées dans le `localStorage` (clé `geo-quizz-scores`) : les scores restent
  sur l'appareil, il n'y a pas de classement partagé. Le bilan donne le rang de la partie
  (« Nouveau record ! », « 2e meilleur score ») ; la page `scores.html` montre tous les
  classements, avec la dernière partie en évidence. On y accède par le trophée de la barre du
  haut, « Meilleurs scores » sur l'écran de départ (téléphone) et dans le bilan.

### Organisation du code

**`core.js`** : données et logique pure, sans DOM.

- `C` : le tableau des pays, lu dans `data.js` (id ISO numérique, code alpha-2 qui nomme le
  drapeau, nom, capitale, noms alternatifs, continents, UE, présence sur la carte, taille).
- `D` : le tableau des départements, lu dans `data.js` (id `D` + code officiel : `D33`, `D2A`,
  `D971`). La préfecture y tient lieu de capitale.
- `U` : le tableau des États-Unis, lu dans `data.js` (id `U` + code FIPS : `U06` Californie).
- `R` : le tableau des fleuves, lu dans `data.js` (id `R` + code : `Rdanube`), avec les
  principaux pays traversés (codes ISO) et l'embouchure, pour les indices.
- `DATASETS` : pour chaque jeu de données, son fichier de frontières et ses encarts (côté de la
  carte, éléments, place de chacun).
- `REGIONS` : les régions du menu, avec leur jeu de données (`ds` : `"pays"` par défaut, `"dep"`
  pour la France, `"us"` pour les États-Unis, `"riv"` pour les fleuves), leur filtre (`has`) et
  leur projection (ou `projOf`, la région dont elle reprend la projection).
- `mainPolygons()` : le corps principal d'un pays, pour la silhouette et le cadrage (retire
  l'outre-mer, les Canaries, Hawaï, les Galápagos, le Svalbard…).
- `MODES`, `DEP_MODES`, `US_MODES` et `RIV_MODES` : les modes de jeu de chaque jeu de données. Chaque mode
  déclare tout ce qui le distingue : textes, vue (`map`, `shape` ou `flag`), éléments gardés
  (`keep`), réponses acceptées, messages, indices, réponse révélée, et son rôle (`role` : nom,
  capitale, forme, localiser…). `modesOf(set)` donne les modes d'une région, `kindFor(set, kind)`
  le mode de même rôle à garder en changeant de région.
- `check()` normalise la saisie et la compare aux réponses du mode ; `poolFor()` donne la série.
- `addScore()` classe une partie terminée parmi les meilleures de sa région et de son mode.
- `CAP_TRAPS` et `US_CAP_TRAPS` : les villes souvent prises pour une capitale (Sydney, Istanbul,
  Los Angeles…). Refusées, elles reçoivent un message qui explique sans donner la réponse
  (« Sydney est la plus grande ville d'Australie, pas sa capitale. »). Les tests vérifient
  qu'aucune n'est une vraie réponse et que le message ne contient pas la capitale.

**L'interface** : `index.html` (le HTML), `style.css` (la mise en page) et les scripts de
`app/`. Elle lit `modeOf(S.kind)` et ne teste jamais le mode. Les scripts de `app/` sont des
scripts classiques, chargés dans cet ordre par `index.html` : ils partagent leurs déclarations, et
chacun n'utilise au chargement que celles des précédents (`test/unit/lib.test.mjs` vérifie que
`index.html` les charge tous).

| Fichier | Rôle |
|---|---|
| `app/game.js` | état de la partie `S`, enregistrement (`save`, `restore`), chronomètre |
| `app/map.js` | carte D3 : projection, encarts, couleurs, cadrage sur le pays (`focusTarget`), calques Formes et Drapeaux |
| `app/panel.js` | panneau : boutons de mode, question, score, bilan, messages |
| `app/phone.js` | téléphone (sous 860 px) : message sur la carte, écran de départ |
| `app/actions.js` | actions du joueur : répondre, cliquer, indice, passer |
| `app/boot.js` | chargement des frontières, démarrage, branchement des boutons |

La page occupe la hauteur de l'écran sans défiler : une barre en haut (région, modes), puis la
carte et le panneau de jeu côte à côte ; les règles et les crédits sont repliés en bas du
panneau. Sous 860 px de large (téléphone), la page s'ouvre sur un écran de départ : régions en
cartes, modes en pastilles, bouton « Jouer » (et « Reprendre » si une partie est en cours). En jeu,
une barre « ‹ » (retour au départ, chronomètre en pause), région, mode, score et temps ; la carte,
de hauteur fixe (pas de redessin quand le clavier s'ouvre), le champ juste dessous, puis la question
avec Indice et Passer, puis les statistiques.
Le clavier se referme après chaque réponse et la page remonte pour montrer toute la carte.

- `S` : l'état de la partie, enregistré dans le `localStorage` (champ de version `v`).
- `renderModeButtons()`, `renderPrompt()`, `renderScore()`, `renderEnd()` : le panneau.
- `loadData()` charge les frontières qui manquent pour la région (départements, États-Unis et
  fleuves à la demande) ; `drawMap()` dessine la carte, et pour la France et les États-Unis la carte
  principale sur fond de pays voisins avec les encarts de `DATASETS` (`subLayout()`). Les pays de
  fond ont la classe `decor`. Les fleuves (`path.river`) sont des lignes colorées par leur trait,
  sous un trait invisible plus épais (`path.hit`) qui reçoit le survol et le clic. La carte est
  redessinée quand la projection ou le jeu de données change (Monde et Fleuves du monde ont la
  même projection).
- `renderView()` : le seul aiguillage d'affichage. La carte reste dessous ; le calque de la
  silhouette ou du drapeau la couvre selon la vue du mode.
- `submit()`, `hint()`, `skip()`, `next()` : les actions du joueur.

En ligne, le workflow ajoute le commit en suffixe à chaque script et à `style.css` (voir
Publication) : un nouveau script de `app/` y est pris automatiquement.

**Ajouter une région** : ajouter une entrée à `REGIONS` (libellé, filtre, projection, et `ds`
si elle porte sur un autre jeu de données que les pays).

**Ajouter un mode** : ajouter une entrée à `MODES`. Le bouton est généré automatiquement et
les tests de `test/unit/modes.test.mjs` vérifient qu'il est complet. Un mode avec une nouvelle
vue demande aussi son dessin dans `renderView()`.

Deux entités n'ont pas d'id numérique dans les données de frontières : elles sont reconnues
par leur nom (`BY_NAME`). Le Kosovo porte l'id `XK` dans le code, le nord de Chypre
(« N. Cyprus ») est rattaché à Chypre et le Somaliland à la Somalie.

## Fichiers générés

`npm run build` (après `npm install`) régénère les fichiers ci-dessous. Ils sont commités :
la page se publie telle quelle, sans étape de build.

### Frontières : `public/countries.json`

`node scripts/build-borders.mjs` part de `countries-50m.json` de world-atlas (Natural Earth),
retire ce que le jeu n'utilise pas (l'objet `land`, l'Antarctique, les propriétés autres que le
nom), simplifie les tracés puis arrondit les coordonnées : 99 Ko en gzip au lieu de 248.

La simplification dépend de la taille de chaque contour : un sommet n'est retiré que si le
triangle qu'il forme est petit à la fois dans l'absolu (`--weight`) et par rapport au contour
(`--rel`). Les grands pays sont simplifiés, mais les micro-États, les petites îles et les pays
moyens gardent leur forme, ce qui compte pour le mode Formes où chaque pays s'affiche en grand.
Un test limite le fichier à 110 Ko en gzip.

### Bibliothèques : `public/lib.js`

`node scripts/build-lib.mjs` assemble avec esbuild les seuls modules de D3 utilisés (géographie,
sélection, zoom et transitions) et `feature` de topojson-client : 29 Ko en gzip, contre 80 Ko
pour D3 entier et topojson-client depuis un CDN. Pour utiliser une nouvelle fonction de D3, il
faut l'ajouter à la liste du script ; le test `test/unit/lib.test.mjs` signale un oubli.

### Drapeaux : `public/flags/`

`node scripts/build-flags.mjs` copie depuis svg-country-flags (dessins de Wikipédia, domaine
public) le drapeau de chacun des 202 pays du quiz, l'allège avec svgo (titres et descriptions
compris) et lui donne une taille intrinsèque commune de 1000 px de large, la hauteur suivant ses
proportions. La page réduit l'image à la place disponible sans la déformer : la Suisse reste
carrée, le Népal garde sa forme, et l'ombre portée (`filter: drop-shadow`) suit le contour.
Chaque drapeau n'est chargé qu'à son tour (le suivant est préchargé) : 2,5 Mo en tout, de
quelques Ko pour la plupart à 230 Ko pour les plus chargés en armoiries (Salvador, Bolivie).
Le script écrit aussi `public/licenses/svg-country-flags.txt`. Un test vérifie qu'aucun
drapeau ne contient de script ni de référence externe.

### Frontières des départements : `public/departements.json`

`node scripts/build-departements.mjs` part de `departements-avec-outre-mer.geojson` du projet
[france-geojson](https://github.com/gregoiredavid/france-geojson) (tracés IGN Admin Express
COG 2018), figé à un commit et contrôlé par son empreinte SHA-256. Le fichier est téléchargé
une fois puis gardé dans `node_modules/.cache/`. Le script garde le seul code du département
et simplifie comme pour les pays : 37 Ko en gzip. Il échoue si un département de la liste n'a
pas de tracé.

### Frontières des États-Unis : `public/us-states.json`

`node scripts/build-us.mjs` part de `states-10m.json` de
[us-atlas 3.0.1](https://github.com/topojson/us-atlas) (Census Bureau, domaine public), garde
le seul code FIPS et simplifie comme pour les pays : 34 Ko en gzip. Il échoue si une entité
de la liste n'a pas de tracé.

### Fleuves : `public/rivers.json`

`node scripts/build-rivers.mjs` part de `ne_10m_rivers_lake_centerlines` de
[Natural Earth](https://github.com/nvkelso/natural-earth-vector) (domaine public), figé à un commit
et contrôlé par son empreinte SHA-256, téléchargé une fois puis gardé dans `node_modules/.cache/`.
Un fleuve y change souvent de nom en chemin (le Yangzi est d'abord la Tuotuo, la Tongtian, la
Jinsha…) : `scripts/data/rivers.mjs` liste pour chacun les tronçons qui le forment, avec leur
numéro quand un nom sert à deux cours d'eau (deux Colorado, deux Mackenzie) ou les lignes gardées
quand un tronçon contient un affluent (le Paraná et le Paraguay). Le script réunit les tronçons,
simplifie, et échoue si un tronçon manque : 41 Ko en gzip. Les tests vérifient qu'un point connu de
chaque fleuve tombe dans son tracé.

### Fichiers gardés par le service worker : `public/sw.js`

`node scripts/build-sw.mjs` réécrit, entre les marqueurs `BEGIN fichiers` et `END fichiers` de
`sw.js`, la liste des fichiers à garder sur l'appareil : `SHELL` (pages, scripts, style, police,
frontières, icônes, manifeste) et `FLAGS` (les drapeaux). À relancer quand un fichier s'ajoute à
`public/` ; un test unitaire signale un fichier chargé par une page mais absent de la liste.

Les icônes (`public/icons/`) se régénèrent à part, avec `npm run build:icons` : elles sont
dessinées par le navigateur de Playwright, dont le rendu varie un peu d'un système à l'autre, et
la vérification des fichiers générés de la CI les verrait changer.

### Liste des pays, des départements et des États : `public/data.js`

`node scripts/build-data.mjs` génère la liste à partir de :

- [world-countries](https://github.com/mledoze/countries) : codes, noms français, continents,
  superficies ;
- `scripts/data/fr.mjs`, saisi à la main : capitales en français et leurs variantes acceptées,
  noms alternatifs, noms corrigés, pays hors ONU retenus, UE, statuts (territoire,
  reconnaissance partielle) ;
- `public/countries.json` : le pays est-il dessiné sur la carte ?
- `scripts/data/departements.mjs`, saisi à la main : code, nom, préfecture et variantes
  acceptées de chaque département ;
- `scripts/data/us-states.mjs`, saisi à la main : code FIPS, nom français, capitale, noms
  anglais et variantes acceptées de chaque État ou territoire ;
- `scripts/data/rivers.mjs`, saisi à la main : nom français et noms acceptés,
  principaux pays traversés et embouchure de chaque fleuve (ses tronçons ne servent qu'aux tracés).

Le script échoue s'il manque une capitale. Pour corriger un nom ou une capitale, modifier
`scripts/data/fr.mjs` puis relancer le script.

## Tests

```bash
npm install          # une fois : Playwright, D3, outils de génération
npx playwright install webkit   # une fois : le moteur de Safari
npm test             # tout
npm run test:unit    # tests unitaires (node --test), sans navigateur
npm run test:e2e     # tests de bout en bout (Playwright), dans trois navigateurs
npx playwright test --project=chrome   # un seul : chrome, safari ou iphone
```

Les tests de bout en bout tournent dans trois navigateurs (`playwright.config.mjs`) :
`chrome` (toute la suite, le Chrome installé en local), `safari` (toute la suite dans WebKit,
le moteur de Safari) et `iphone` (les tests marqués `@phone`, dans WebKit avec un profil d'iPhone :
écran, tactile, navigateur mobile). Le vrai clavier d'un téléphone ne se simule pas : la
disposition avec clavier ouvert reste à vérifier à la main.

- `test/unit/` : vérification des réponses (`check`, `norm`, `lev`), table des modes, cohérence des données
  (noms, alias, drapeaux, nombre de pays par région) et silhouettes calculées sur les vraies
  frontières (Chypre entière, outre-mer retiré, Russie avec Kaliningrad…). Les départements, les États-Unis et les fleuves ont leurs propres tests (`departements.test.mjs`, `us.test.mjs`, `rivers.test.mjs`) : réponses acceptées, modes, tracés (et pour les fleuves, des indices qui ne donnent pas la réponse).
- `test/e2e/` : joue une partie dans chacun des 5 modes, dans plusieurs régions, avec les départements, les États-Unis (encarts compris) et les fleuves. Les tests vérifient que le pays à
  deviner est visible au premier plan, testent les messages, l'indice et « Passer », la reprise
  après rechargement, une partie complète jusqu'au bilan, et sur téléphone l'écran de départ,
  la disposition (carte puis champ, sans redessin), le clavier refermé et l'absence de défilement horizontal.
  Ils comptent aussi les dessins de la carte : un seul au chargement (et après « Jouer » sur téléphone),
  un nouveau seulement si la largeur change.
- `test/unit/pwa.test.mjs` et `test/e2e/pwa.spec.mjs` : l'app installable. Le manifeste et les
  icônes ; la liste de `sw.js` couvre tout ce que chargent les pages ; le jeu, un drapeau et les
  meilleurs scores s'ouvrent réseau coupé ; et deux publications simulées par un petit serveur
  de test : la seconde n'est servie qu'à l'ouverture suivante, et l'ancien cache est effacé. Ces
  deux tests de bout en bout tournent dans Chrome seulement, car Playwright ne coupe le réseau
  du service worker que dans Chromium. Les autres tests bloquent le service worker
  (`serviceWorkers: "block"`), qui sinon téléchargerait tous les drapeaux à chaque test.

Les tests e2e servent `public/` sur `localhost:4173`. La page ne charge rien depuis un autre site,
police comprise (un test le vérifie). La page expose `window.__geoQuiz` (lecture seule : état de la partie
et pays à deviner) pour que les tests sachent quoi répondre.

## Publication

**GitHub Pages** : https://captcav.github.io/geo-quizz/

À chaque push sur `main`, le workflow `.github/workflows/pages.yml` lance les tests unitaires
et de bout en bout, puis publie le dossier `public/` s'ils passent. Si un test échoue, rien
n'est publié et la version en ligne reste la précédente. Au moment de publier, les scripts, la feuille de style et
les frontières sont appelés avec le commit en suffixe (`core.js?v=<sha>`) : le navigateur garde les
fichiers 10 minutes en cache, et sans ce suffixe une nouvelle page pourrait tourner avec un
ancien script. Le service worker reçoit le même commit comme version (`VERSION` dans `sw.js`,
« dev » dans le dépôt) : c'est ce qui fait télécharger la nouvelle version aux appareils qui ont
gardé le jeu. La version publiée s'affiche sous « Règles, sources et licences » (sur
téléphone, en bas de l'écran de départ) : la date du commit et son début, par exemple
« version du 28/12/2026 · 4770963 », « version dev » en local. On voit ainsi si un appareil a
déjà reçu la dernière publication. Les pull requests sont testées mais pas publiées.

## Sources et licences

Le code du projet est sous licence MIT (voir `LICENSE`). Les données et bibliothèques
tierces gardent leur propre licence.

Les textes des licences des fichiers redistribués sont dans `public/licenses/`, publiés avec la page.

- Frontières : [Natural Earth](https://www.naturalearthdata.com/) (domaine public), via
  [world-atlas 2.0.2](https://github.com/topojson/world-atlas) (ISC), simplifiées par le projet.
- Départements : tracés [IGN Admin Express COG 2018](https://geoservices.ign.fr/adminexpress)
  via [france-geojson](https://github.com/gregoiredavid/france-geojson), sous
  [Licence ouverte](https://www.etalab.gouv.fr/licence-ouverte-open-licence), simplifiés par
  le projet. Noms et préfectures saisis par le projet.
- États-Unis : tracés du [Census Bureau](https://www.census.gov/geographies/mapping-files.html)
  (domaine public) via [us-atlas 3.0.1](https://github.com/topojson/us-atlas) (ISC), simplifiés
  par le projet. Noms français et capitales saisis par le projet.
- Fleuves : tracés de [Natural Earth](https://www.naturalearthdata.com/) 1:10m (domaine public),
  assemblés et simplifiés par le projet. Noms, pays traversés et embouchures saisis par le projet.
- Liste des pays (`public/data.js`) : dérivée de
  [world-countries 5.1.0](https://github.com/mledoze/countries), sous licence
  [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) ; `data.js` est donc lui aussi
  sous ODbL. Capitales et noms alternatifs ajoutés par le projet.
- Drapeaux : dessins de Wikipédia, domaine public, via
  [svg-country-flags 1.2.10](https://github.com/hjnilsson/country-flags), allégés par svgo
  (voir « Fichiers générés »).
- Police : [Hanken Grotesk](https://github.com/marcologous/hanken-grotesk) (SIL OFL 1.1), version
  variable de [@fontsource-variable/hanken-grotesk 5.3.1](https://fontsource.org/fonts/hanken-grotesk),
  dans `public/fonts/` (sous-ensembles latin et latin étendu).
- Bibliothèques, embarquées dans `public/lib.js` : modules de [D3.js](https://d3js.org/) (ISC) et
  [topojson-client 3.1.0](https://github.com/topojson/topojson-client) (ISC).
