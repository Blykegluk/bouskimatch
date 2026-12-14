# Bouskimatch

Petit jeu de foot rigolo pour enfants (6-12 ans), jouable dans le navigateur sur téléphone et ordinateur.

## Où on en est

**V1 en ligne** : https://blykegluk.github.io/bouskimatch/

Les cinq étapes prévues sont faites : prototype, match 3 contre 3, jeu à deux en ligne,
personnages et rendu, finitions.

La suite suit `docs/PROGRESSION.md`. Le lot C (rendu) est fait en partie : les
personnages ont une tête, un maillot, des bras et des jambes au lieu d'être des
boules, quatre terrains au choix (stade, château, arc-en-ciel, plage) et des buts
plus grands avec un gardien moins infaillible — `node tools/balance.ts` rejoue des
matchs entiers sans navigateur pour mesurer ça (un enfant marquait 0,9 but par
match en facile, il en marque 3,1).

Le lot A est en place : chaque match rapporte des
ballons d’or (partie jouée, victoire, buts, but au canon, arrêts, première partie du jour),
l’écran de fin les égrène un par un, et la barre de niveau se remplit — 30 niveaux, rien ne
se perd jamais, et rien de tout ça ne rend plus fort contre un copain. Le niveau et le total
sont affichés au menu, gardés dans le navigateur.

Le lot B est en place : un bouton « 🎁 Mon album » au menu ouvre la collection —
13 tenues et 9 ballons, les gagnés en couleur, les autres derrière un voile avec le
nombre de ballons d'or qui manquent. On touche une case pour la porter : la tenue
se dessine par-dessus le maillot de l'équipe (jamais à la place, pour que les deux
camps restent reconnaissables) et le ballon change d'allure sans rien changer au jeu.
L'écran de fin annonce ce que le match vient de débloquer. Tout est dans
`src/collection.ts`, en données : en ajouter d'autres ne demande pas de code.

Le lot D suit : six personnages de plus (Pingo, Bzz, Rrroar, Bouh, Flocon, Zorg),
gagnés entre 65 et 1160 ballons d'or, soit douze en tout. Ils sont dessinés par le
code comme les autres, donc ils ne pèsent rien à télécharger. Le menu ne montre que
ceux qu'on a gagnés ; l'album a maintenant trois onglets (Tenues, Ballons, Persos).

Le lot E a apporté les quatre pouvoirs à gagner (voir « Les aptitudes »).

Le lot F est en place : **trois défis** au menu (bouton « 🎯 Mes défis »), **six
célébrations** après un but, **trois stades de plus** et **dix trophées**. L'album
a maintenant sept rayons, un par bouton : 👕 tenues · ⚽ ballons · 🙂 persos ·
⚡ pouvoirs · 🎉 célébrations · 🏟️ stades · 🏅 trophées.

- **Les défis** (`src/quests.ts`) : trois à la fois, tirés d'une liste de douze
  (« marque 2 buts au canon », « gagne un match en Champion », « fais 3 tacles »…),
  15 à 30 ballons d'or chacun. Jamais de chronomètre, jamais de perte : un défi
  avance match après match, même perdu, et celui qui est réussi est remplacé
  aussitôt par un nouveau. Tous sont faisables tout seul contre l'ordinateur.
- **Les célébrations** (`src/collection.ts`) : confettis (au départ), saut
  périlleux, danse, pluie de cœurs, feu d'artifice, glissade sur les genoux —
  de 190 à 1300 ballons d'or. Elles ne changent rien au jeu.
- **Les stades** : 🌙 Nuit (260 ⚽, projecteurs et tribunes allumées), ❄️ Neige
  (580, sapins et bonhomme de neige), 🌋 Volcan (1040, coulées de lave sous la
  pelouse), en plus des quatre offerts. Le menu n'affiche que ceux qu'on a gagnés.
- **Les trophées** (`src/trophies.ts`) : dix, gagnés en jouant et pas avec des
  ballons d'or (premier but, 10 buts au canon, 25 arrêts, 30 tacles, triplé,
  cage inviolée, 5 victoires en Champion, 25 matchs, 3 buts en banane, niveau 15).
  Ils ne rapportent rien et ne rendent pas plus fort : ils se collectionnent.

`node tools/lot-f.ts` rejoue tout ça sans navigateur : les défis avancent, paient
et sont remplacés, les trophées ne sont annoncés qu'une fois, et rien n'est gagné
par erreur.

## Le son

`public/music.mp3` est la bande son jouée pendant les matchs (en boucle), et
`public/goal.mp3` le cri du stade sur un but : il prend la place de la musique
le temps qu'il dure, puis la musique repart où elle s'était arrêtée. Les deux
viennent d'Anthony. Le bouton 🔊 à côté de la pause coupe **tout le son** —
bruitages, bande son et cri du stade — et le réglage est retenu. Dans l'écran de
pause, « Son » fait la même chose, et « Musique » ne coupe que la bande son pour
qui veut garder les bruitages. Les fichiers ne sont chargés qu'au premier match,
donc le jeu s'ouvre toujours aussi vite.

## Sur le téléphone

Ouvre le lien, tourne le téléphone en paysage, et touche le bouton ⛶ pour le plein écran.
Pour l'avoir comme une appli : menu du navigateur → « Ajouter à l'écran d'accueil ».

Pendant un match, le bouton ⏸ en haut à gauche (ou Échap) ouvre la pause : reprendre,
couper le son, ou revenir au menu. Un match solo se met en pause tout seul si le téléphone
se verrouille. Le mode d'emploi s'affiche à la première partie, et le « ? » du menu le rouvre.

## Les personnages

Chaque personnage est entièrement dessiné par le code, à partir de la fiche dans
`src/characters.ts` : couleur, oreilles (chat, antenne, cornes, grenouille, tentacules, crête),
yeux, motif, et deux petits réglages de vitesse et de puissance. Ajouter un personnage, c'est
ajouter une ligne : aucune image à télécharger, et le dessin reste net à toutes les tailles —
le gardien géant est le même dessin, en plus gros.

Ils courent (les pieds bougent), clignent des yeux, ouvrent la bouche en sprintant, tournent
la tête vers là où ils vont, voient trente-six chandelles quand ils sont renversés et sautent
de joie après un but.

## Jouer à deux

Un enfant touche « Jouer à deux », puis « Créer une partie » : il obtient un code de 4 lettres et un
lien à envoyer. L'autre ouvre le lien, ou tape le code dans « Rejoindre », et le match démarre.

Les deux téléphones se parlent directement (WebRTC, via le serveur d'annuaire gratuit de PeerJS) :
aucun compte, aucun serveur à nous, aucune donnée gardée. Le téléphone qui a créé la partie fait
l'arbitre : il calcule tout le match et envoie l'image aux deux. Si un joueur se déconnecte,
l'ordinateur reprend son personnage et le match continue.

## Le placement des joueurs

Les joueurs tenus par l'ordinateur ne courent plus tous vers le ballon. À chaque instant,
un seul va le chercher, un seul se propose pour recevoir la passe, et les autres tiennent
leur place : les attaquants devant, les défenseurs derrière, chacun sur son côté du terrain.
Toute l'équipe monte et descend avec le ballon, mais à moitié seulement, ce qui garde deux
lignes et de la largeur au lieu d'un paquet de joueurs autour du ballon. Un joueur qui vise
la même place qu'un coéquipier se décale tout seul.

En 4 contre 4, le nombre de joueurs agglutinés autour du ballon est passé de 4,9 à 3,4 sur
huit, et la distance au coéquipier le plus proche de 165 à 219 pixels (`node tools/spread.ts 4`).
Les niveaux ont été réglés à nouveau pour que l'échelle reste la même : facile se gagne
toujours à tous les coups, normal se joue, champion fait mal.

Le lot G termine le plan : un **code de sauvegarde** pour emporter sa collection
sur un autre appareil. Bouton « 🔑 Mon code » dans l'album : il affiche un code
de 48 caractères (groupes de quatre), avec « Copier le code » et « Copier le
lien ». Sur l'autre appareil, on colle le code et on touche « Récupérer cette
collection » — ou on ouvre le lien, qui pré-remplit la case. Le code contient les
ballons d'or, les totaux (donc les trophées), ce qui est porté (tenue, ballon,
perso, célébration, stade), les quatre pouvoirs choisis et où en sont les trois
défis. Il ne part sur aucun serveur, il n'y a toujours aucun compte à créer.

Un code faux est refusé sans rien toucher (somme de contrôle), les lettres qu'un
enfant confond sont pardonnées (O pour 0, I ou L pour 1), et une case gagnée sur
l'autre appareil n'est portée que si le code la paie — on ne peut pas se dessiner
une tenue qu'on n'a pas. `node tools/save-code.ts` vérifie l'aller-retour complet
et les codes abîmés.

## La durée d'un match

Un match dure **1 min 30** (`MATCH_TIME` dans `src/sim.ts`), chrono affiché en haut
au milieu, qui bat la mesure dans les quinze dernières secondes. C'était deux
minutes jusqu'au 14/12 : à deux minutes, une partie paraissait longue. Mesuré avec
`node tools/balance.ts 40 2` : l'échelle des niveaux ne bouge pas (victoires du
bot « enfant » 100 / 50 / 33 % contre 98 / 48 / 38 % avant) et il reste largement
de quoi marquer (3,5 buts par match en facile au lieu de 4,7). Comme la plus grosse
part des ballons d'or est payée par match et non par but, des matchs plus courts
font monter de niveau plus vite.

## Commandes

- Téléphone : joystick à gauche, bouton ballon pour tirer, bouton nuage pour le tacle, bouton éclair pour l'aptitude.
- Ordinateur : flèches ou ZQSD pour bouger, Espace pour tirer, Maj pour le tacle, E pour l'aptitude.
- Appui bref sur le tir = passe au coéquipier, appui maintenu = tir puissant.

## Les aptitudes

Une jauge se remplit en jouant, et des bonus dorés apparaissent sur le terrain. Quand elle est pleine,
le bouton éclair déclenche l'aptitude qui convient à la situation :

| Situation | Au départ | À gagner, au choix |
|---|---|---|
| Tu as le ballon | 💣 Boulet de canon : tir enflammé qui renverse tout sur son passage | 🍌 Tir banane : moins fort, mais il tourne et contourne le gardien |
| Un adversaire avec le ballon est tout près | 🥾 Super tacle : longue glissade qui l'envoie valser | 🌀 Tornade : tous les adversaires autour tournent sur eux-mêmes et lâchent le ballon |
| L'adversaire attaque ton but | 🧤 Gardien géant : ton gardien grossit et bouche la cage | 🧊 Mur de glace : une barre de glace devant ton but pendant 3 secondes |
| Sinon | ⚡ Turbo : sprint de 3 secondes | 🧲 Aimant : le ballon vient à toi pendant 2 secondes |

Les quatre pouvoirs de droite se gagnent avec les ballons d'or (aimant 150, tornade 350, mur de glace 620,
tir banane 950) et **remplacent** celui de gauche, dans l'onglet « ⚡ Pouvoirs » de l'album : une case en
haut, une case en bas, on touche celle qu'on veut. Le bouton reste unique et choisit tout seul selon la
situation — c'est ce qui rend le jeu jouable à 6 ans. Aucun des quatre n'est plus fort que celui qu'il
remplace : c'est un goût, pas un avantage (vérifié avec `node tools/balance.ts 40 2 tornado`, et
`node tools/powers.ts` contrôle que chacun fait bien ce qu'il promet).

À deux, les deux téléphones jouent avec les pouvoirs et le stade choisis par celui qui a créé la partie.

## Développement

    npm install
    npm run dev

`src/sim.ts` contient toutes les règles du jeu, sans affichage : c'est ce fichier qui tournera sur le téléphone hôte en multijoueur. `src/scene.ts` affiche et lit les commandes.
