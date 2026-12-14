# Bouskimatch — plan de progression (à revoir avant de coder)

Objectif : plus on joue, plus on gagne des choses. Des skins, des pouvoirs,
des personnages. Pour des enfants de 6 à 12 ans, sur un jeu qui doit rester
léger (pas d’images à télécharger, pas de compte à créer).

## 1. Les quatre règles que je me fixe

1. **On ne perd jamais rien.** Pas de vies, pas de monnaie qu’on dépense, pas
   de défi qui expire. Un enfant qui joue mal gagne moins vite, jamais rien de
   négatif. Sinon le petit de 6 ans arrête.
2. **Une récompense dès la première partie, et à chaque partie.** L’écran de
   fin montre toujours quelque chose qui avance.
3. **Rien de gagné ne rend plus fort contre un copain.** Les débloquages sont
   de l’apparence et de la variété, pas de la puissance : celui qui joue depuis
   trois semaines ne doit pas écraser celui qui découvre. En match à deux, les
   deux joueurs ont accès aux mêmes pouvoirs (ceux de l’hôte).
4. **Zéro inscription.** Tout est gardé dans le navigateur de l’enfant. Un
   « code de sauvegarde » à recopier permettra de retrouver sa collection sur
   un autre appareil.

## 2. Ce qu’on gagne

**Les ballons d’or** (la monnaie, uniquement pour mesurer la progression) :

| Action | Ballons |
|---|---|
| Partie jouée jusqu’au bout | 3 |
| Match gagné | +5 |
| Match nul | +3 |
| Chaque but marqué | +2 |
| But au boulet de canon | +1 de plus |
| Arrêt du gardien géant | +1 |
| Premier match du jour | +5 |

Une partie rapporte donc 10 à 25 ballons. Les premiers débloquages arrivent
vers 20, les suivants s’espacent doucement : quelque chose de neuf toutes les
2-3 parties au début, toutes les 5-6 parties plus tard.

**Les niveaux** : un niveau tous les 60 ballons, 30 niveaux. Le niveau est le
grand chiffre affiché à côté du nom. C’est la fierté.

## 3. L’album

Un écran « Mon album » depuis le menu : des cases, les gagnées en couleur, les
autres en silhouette avec le nombre de ballons manquants. Voir ce qui vient
est la moitié du plaisir.

Contenu, par ordre d’arrivée :

- **12 tenues** (rayures, flammes, étoiles, camouflage, doré…) — purement
  décoratives, appliquées sur n’importe quel personnage.
- **8 ballons** (ballon de feu, melon, ballon de plage, boule de bowling, œuf…)
  — l’apparence change, le jeu non.
- **6 nouveaux personnages** en plus des 6 actuels : un pingouin, un fantôme,
  un lion, une abeille, un yéti, un extraterrestre. Comme les personnages sont
  dessinés par le code, chacun ne coûte rien à télécharger.
- **4 nouveaux pouvoirs** (voir §4).
- **6 célébrations** après un but : saut périlleux, danse, pluie de confettis,
  cœurs, feu d’artifice, glissade sur les genoux.
- **3 stades** : nuit sous les projecteurs, plage, stade de neige.
- **10 trophées** à collectionner (« 10 buts au canon », « gagner sans
  encaisser », « 5 victoires en champion »…), affichés dans l’album.

Soit une soixantaine de cases : de quoi tenir plusieurs semaines sans jamais
avoir fini.

## 4. Les pouvoirs

Aujourd’hui il y a quatre pouvoirs, choisis automatiquement selon la situation
(canon, tacle, gardien géant, turbo) — je garde ce principe, c’est ce qui rend
le jeu jouable à 6 ans avec un seul bouton.

Les quatre nouveaux pouvoirs **remplacent** un pouvoir existant au choix de
l’enfant, ils ne s’ajoutent pas :

- **L’aimant** (à la place du turbo) : attire le ballon pendant 2 secondes.
- **Le mur de glace** (à la place du gardien géant) : bloque un couloir devant
  son but pendant 3 secondes.
- **La tornade** (à la place du tacle) : fait tourner les adversaires proches
  sur eux-mêmes au lieu de les faire tomber.
- **La banane** (à la place du canon) : un tir moins fort mais qui tourne et
  contourne le gardien.

Un petit écran avant le match (quatre cases, des images, pas de texte) permet
de choisir sa combinaison. Chaque nouveau pouvoir est aussi fort que celui
qu’il remplace : c’est un goût, pas un avantage.

## 5. Les défis

Trois défis affichés au menu, renouvelés quand ils sont finis (pas par
chronomètre, pour qu’un enfant qui joue le mercredi ne rate rien) :
« marque 2 buts au canon », « gagne un match en champion », « fais 3 tacles ».
15 à 30 ballons chacun. Jamais de défi impossible en solo.

## 6. Le rendu, en même temps

Tu m’as dit que c’est très basique et qu’il faut de vrais personnages et un
meilleur rendu, tout en gardant le jeu léger. Ça va avec la progression :
plus il y a de choses à gagner, plus elles doivent être jolies.

- Personnages plus détaillés : corps, bras et jambes séparés, ombres douces,
  expressions du visage, maillot qui bouge. Toujours dessinés par le code.
- Terrain : pelouse tondue en bandes, ombres des joueurs, traces de glissade,
  filets qui bougent quand le ballon rentre.
- Effets : traînée derrière le ballon rapide, poussière au tacle, éclair au
  canon, ralenti d’une demi-seconde sur un but.
- Et une mesure de vitesse sur un vieux téléphone à chaque lot : si on
  descend sous 50 images par seconde, je recule.

Fait le 14/11 : personnages avec tête, maillot, bras, jambes et chaussures, qui
regardent dans la direction où ils courent ; quatre terrains au choix dans le
menu (stade, château fort, arc-en-ciel, plage), le même pour les deux joueurs en
ligne. Buts élargis et gardien moins infaillible : en facile un enfant passe
d'environ un but par match à trois.

Deuxième passe le 14/11 : chaque personnage a sa silhouette (fin, costaud, tête
carrée pour le robot), de l'ombre et de la lumière sur le maillot et la tête, des
sourcils qui froncent quand on charge un tir, et il se penche dans sa course. Le
ballon s'étire quand il file et laisse une traînée, les glissades laissent des
traces sur l'herbe, le filet se déforme sur un but, et la pelouse a de la texture
et des flaques de lumière. Coût mesuré : 3,5 ms par image au lieu de 3,2.

Troisième passe le 14/11 : la course a du rebond, le joueur arme la jambe après un tir, les bras se lèvent pour célébrer, et on respire à l'arrêt. Tableau de score en panneau avec les couleurs des deux équipes, chrono dans sa pastille qui bat la mesure dans les quinze dernières secondes, jauge de pouvoir plus lisible, et le nom du buteur s'affiche sous le BUT !

Quatrième passe le 14/11 : le menu montre le terrain choisi en fond, donc on voit le château ou l'arc-en-ciel avant de jouer ; manette et boutons tactiles avec ombre et reflet ; fondu à l'ouverture du menu et du match ; traits de vitesse derrière un turbo, halo pulsant autour du gardien géant et éclair d'écran sur le boulet de canon. Coût mesuré : nul.

Fait le 29/11 (lot B) : « Mon album » depuis le menu, 13 tenues et 9 ballons (la
tenue et le ballon de départ comptés), débloqués de 20 à 1240 ballons d'or, en
alternance pour que quelque chose de neuf arrive toutes les deux ou trois parties
au début. Une tenue se dessine **par-dessus** le maillot de l'équipe, jamais à la
place : un enfant en doré reste visiblement dans l'équipe bleue. Les cases non
gagnées sont montrées derrière un voile avec ce qui manque, et l'écran de fin
annonce chaque débloquage. Coût mesuré : +0,03 ms par image à dix joueurs tous
habillés (0,27 contre 0,24).

Fait le 29/11 (lot D) : six personnages de plus — Pingo le pingouin (65 ⚽),
Bzz l'abeille (175), Rrroar le lion (320), Bouh le fantôme (540), Flocon le yéti
(830) et Zorg l'extraterrestre (1160). Chacun a sa silhouette : bec et face
blanche, ailes qui vibrent et antennes, crinière, traîne de fantôme, touffes de
fourrure, yeux sur tiges. Le menu n'affiche que ceux qu'on a gagnés (la rangée
s'allonge de 6 à 12 et se resserre pour tenir sur un téléphone), mais un
personnage pas encore gagné peut apparaître comme coéquipier ou adversaire : on
le rencontre avant de l'avoir. L'album est passé à trois onglets (Tenues,
Ballons, Persos) avec le compte de chacun. Leurs vitesses et puissances restent
dans la même fourchette que les six premiers : `node tools/balance.ts` donne la
même échelle qu'avant (facile 4,8 - 0,3 · normal 2,65 - 1,15 · champion 2,1 - 2,2).

## 7. Les lots, dans l’ordre

| Lot | Contenu | Ce que tu verras |
|---|---|---|
| A ✅ | Ballons d’or, niveaux, écran de fin qui récompense, sauvegarde | Chaque partie fait avancer une barre |
| B ✅ | L’album + 12 tenues + 8 ballons | Un écran de collection qui se remplit |
| C ⏳ | Rendu des personnages et du terrain (§6) | Le jeu ne ressemble plus à un prototype |
| D ✅ | 6 nouveaux personnages | 12 personnages au total |
| E ✅ | 4 nouveaux pouvoirs + écran de choix | Des façons de jouer différentes |
| F ✅ | Défis, célébrations, stades, trophées | De quoi revenir longtemps |
| G ✅ | Code de sauvegarde pour changer d’appareil | La collection suit l’enfant |

Je te montre le résultat en ligne à la fin de chaque lot, tu testes avec les
enfants, et on corrige avant de passer au suivant. Si un lot ne te plaît pas,
on le refait sans toucher au reste.

### Placement des joueurs — 12/12

Demande d'Anthony : en 2 contre 2 et 4 contre 4, les joueurs tenus par l'ordinateur
allaient tous vers le ballon. Ils ont maintenant un rôle à chaque instant — un chasseur,
un qui se propose pour la passe, le reste qui tient sa place — et une formation accrochée
au terrain plutôt qu'au ballon (`formationSpot`), qui monte et descend avec le jeu à
moitié seulement. Les lignes sont réparties en largeur dès la composition de l'équipe, et
un joueur qui viserait la place d'un coéquipier se décale (`spreadOut`).

Mesuré avec le nouvel outil `tools/spread.ts` (matchs 100 % ordinateur) :

| | avant | après |
|---|---|---|
| 4v4, joueurs serrés autour du ballon (sur 8) | 4,87 | 3,38 |
| 4v4, coéquipier le plus proche | 165 px | 219 px |
| 2v2, joueurs serrés autour du ballon (sur 4) | 2,75 | 2,38 |
| 2v2, coéquipier le plus proche | 220 px | 286 px |

Des joueurs mieux placés jouent mieux : les niveaux ont été réglés à nouveau pour garder
l'échelle d'avant (`node tools/balance.ts 24 <taille>`, victoires du bot « enfant ») —
1v1 : 75 / 29 / 25 %, 2v2 : 100 / 54 / 46 %, 4v4 : 96 / 63 / 8 %. Sur les niveaux faciles
le placement se relâche volontairement, pour que l'équipe ne soit pas une machine.

### Lot E — 12/12

Les quatre pouvoirs promis au §4 sont là, chacun à la place d'un pouvoir de
départ : 🧲 l'aimant (150 ⚽) à la place du turbo, 🌀 la tornade (350) à la place
du super tacle, 🧊 le mur de glace (620) à la place du gardien géant, 🍌 le tir
banane (950) à la place du boulet de canon.

Le choix se fait dans un quatrième onglet de l'album, « ⚡ Pouvoirs » : quatre
colonnes, une par situation, le pouvoir de départ en haut et celui qui le
remplace en bas, avec son icône. Plutôt qu'un écran de plus avant chaque match
— quatre questions à chaque partie pour un enfant de 6 ans — le choix est
retenu et s'applique à tous les matchs suivants. Le bouton reste unique et
continue de choisir selon la situation.

Chiffres (`node tools/balance.ts 40 2 <pouvoir>`, victoires du bot « enfant »,
facile / normal / champion) : départ 98 / 48 / 38 %, aimant et mur de glace
identiques (l'ordinateur s'en sert trop rarement pour que cela se voie), tir
banane 98 / 65 / 35 %, tornade 93 / 55 / 23 %. Aucun pouvoir ne change l'échelle
des niveaux. `node tools/powers.ts` vérifie les quatre effets : la banane plie
de 112 px sur 440, l'aimant ramène le ballon de 300 à 139 px, la tornade sonne
l'adversaire 0,63 s et libère le ballon, le mur renvoie le ballon à 610 px/s.

En ligne, la combinaison de l'hôte voyage dans le message de départ et les deux
appareils jouent avec, comme prévu au §8. Les deux équipes utilisent la même
combinaison : personne n'a un pouvoir que l'autre n'a pas.

## 8. Côté technique (pour mémoire)

- Un seul fichier `src/progress.ts` : les gains, les paliers, la liste des
  débloquables, la sauvegarde. Rien dans les règles du jeu.
- `src/sim.ts` ne lit jamais la progression : l’appareil hôte reste le seul
  juge du match. La combinaison de pouvoirs choisie voyage avec le message
  d’arrivée du deuxième joueur.
- Les tenues, ballons, personnages, stades et célébrations sont des fiches de
  données comme `src/characters.ts` l’est déjà : en ajouter d’autres plus tard
  ne demandera pas de code.
- Sauvegarde dans le navigateur, avec une version pour pouvoir faire évoluer
  le format sans effacer la collection d’un enfant.

### Lot F — 12/12

Les quatre morceaux du §3 et du §5 sont là.

**Les défis** (`src/quests.ts`) : trois affichés derrière le bouton « 🎯 Mes défis »
du menu, tirés d'une liste de douze, 15 à 30 ballons d'or chacun. Ils n'expirent
jamais, ne reculent jamais (un match perdu fait avancer aussi), et celui qui est
réussi est remplacé aussitôt — la liste montre toujours trois défis. Tous sont
faisables seul contre l'ordinateur. J'ai préféré un écran à part à trois lignes de
plus dans le menu : le menu est déjà chargé, et un enfant de 6 ans lit mal une
liste coincée entre deux rangées de boutons. Le défi réussi s'annonce là où ça
compte, sur l'écran de fin de match, avec les ballons qu'il paie.

**Les célébrations** : six, de 0 à 1300 ⚽ — confettis (au départ), saut périlleux,
danse, pluie de cœurs, feu d'artifice, glissade sur les genoux. Trois sont jouées
par le buteur lui-même (il tourne, se déhanche, glisse en laissant des traces),
trois sont des effets sur le terrain. Tout est dessiné par le code, rien à
télécharger.

**Les stades** : 🌙 Nuit (260), ❄️ Neige (580), 🌋 Volcan (1040), en plus des
quatre offerts — sept au total. Le menu n'affiche que ceux qu'on a gagnés et la
rangée se resserre pour tenir sur un téléphone, comme la rangée des persos. Le
choix est gardé dans la collection, donc l'album peut le changer lui aussi.

**Les trophées** (`src/trophies.ts`) : dix, gagnés en jouant et pas avec des
ballons d'or, donc ils ne se « débloquent » pas, ils se méritent : premier but,
10 buts au canon, 3 buts en banane, 25 arrêts, 30 tacles, triplé, cage inviolée,
5 victoires en Champion, 25 matchs, niveau 15. Ils ne paient rien et ne changent
rien dans un match : c'est de la fierté, affichée dans l'album, annoncée une fois
sur l'écran de fin.

L'album est passé à sept rayons. Les boutons ne portent plus qu'une icône et un
compte (👕 13/13, 🏅 7/10…) avec le nom du rayon écrit juste en dessous : sept
étiquettes complètes ne tiendraient pas sur un téléphone.

Mesuré avec `node tools/lot-f.ts` (sans navigateur) : trois défis au départ sans
doublon, un défi fini en trois matchs paie bien ses ballons et quitte la liste,
un match perdu fait quand même avancer, un gros match donne sept trophées d'un
coup et ne les annonce qu'une fois. L'écran de fin se resserre tout seul quand il
y a trop à annoncer (au-delà de quatre nouveautés : « … et 3 autres dans ton
album ! »). L'album compte maintenant 55 cases plus 10 trophées.

### Durée d'un match — 14/12

Anthony a demandé si les matchs finissaient : ils duraient deux minutes, et ça
paraissait long. Un match dure maintenant **1 min 30**. L'échelle des niveaux ne
bouge pas (`node tools/balance.ts 40 2`, victoires du bot « enfant » : 100 / 50 /
33 % contre 98 / 48 / 38 %) et un enfant marque encore 3,5 buts par match en
facile au lieu de 4,7. Comme l'essentiel des ballons d'or est payé par match (3
jouée + 5 victoire + 5 première du jour) et pas par but, des matchs plus courts
font monter de niveau **plus vite** : un niveau tous les trois ou quatre matchs.

### Lot G — 14/12

Le plan est fini. Bouton « 🔑 Mon code » dans l'album : un code de 48 caractères
en groupes de quatre, avec « Copier le code » et « Copier le lien ». Sur l'autre
appareil on colle et on touche « Récupérer cette collection », ou on ouvre le
lien (`…/?s=CODE`), qui remplit la case tout seul.

Ce que le code porte : les ballons d'or, les douze totaux que lisent les trophées
(donc les trophées suivent sans être encodés, et ils ne sont pas réannoncés à la
fin du match suivant), ce qui est porté (tenue, ballon, perso, célébration,
stade), les quatre pouvoirs choisis et où en sont les trois défis. Rien ne part
sur un serveur et il n'y a toujours aucun compte : le code **est** la collection.

Choix de format : chiffres et majuscules sans les lettres qui se ressemblent
(pas de I, L, O ni U — alphabet de Crockford), donc un enfant qui recopie à la
main peut écrire O pour 0 ou L pour 1, c'est pardonné à la lecture. Une somme de
contrôle en fin de code fait qu'un code abîmé est refusé **avant** que quoi que
ce soit soit écrit : la collection de l'appareil n'est jamais à moitié remplacée.
Et une tenue n'est portée que si les ballons d'or du code la paient, pour qu'un
code bricolé à la main ne donne rien de plus.

Mesuré avec `node tools/save-code.ts` : une collection complète (1320 ⚽, tout
gagné, défis en cours) part et revient entière sur un appareil vide, et quatre
codes abîmés (vide, n'importe quoi, une lettre changée, coupé en deux) sont
refusés sans toucher aux 500 ballons d'or déjà là. Essayé aussi à la main dans le
navigateur, par le lien.

Au passage : un défi qui vient d'être réussi n'est plus retiré au sort tout de
suite — il arrivait qu'il revienne aussitôt, ce qui donnait l'impression que rien
ne s'était passé.
