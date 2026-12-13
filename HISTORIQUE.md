# Historique de travail - Anime Tracker Continuum (ex-Esprit Donghua)

## Note importante

Ce fichier est un journal de suivi tenu au fil des sessions, pas un enregistrement
automatique des conversations. Il a déjà raté une journée entière de vrais commits
(voir 2026-09-26/27 ci-dessous) — **toujours croiser avec `git log`/`git log -p`**
avant de supposer qu'il est exhaustif. Compacté le 2026-09-29 (voir dernière section) :
la narration pas-à-pas des sessions résolues a été condensée, l'historique complet
reste dans `git log -p -- HISTORIQUE.md`.

## Fichiers actuels

- `esprit-donghua-suivi-progression-v6.user.js` (v6.14, affiché "Vidéo Continuum",
  `@name` inchangé) — script réellement utilisé au quotidien. Couvre
  esprit-donghua.xyz/Odysee, animoflix.to (sibnet), anime-sama.to (ansembed, sibnet
  en secours). Mise à jour auto via `@updateURL` (dépôt GitHub public).
- `anime-tracker-generique.user.js` (v1.0) — chantier parallèle : tracker générique
  par reconnaissance AniList, sans dépendance à la structure d'un site précis. Créé
  le 25/09, **jamais testé dans un vrai navigateur**.
- `installateur/Program.cs` + `guide/` — installateur WinForms illustré (v6.11),
  ouvre la page Tampermonkey du navigateur choisi puis l'URL raw GitHub du script.
  Exe propre (6.11.0.0) sur le Bureau, pas encore commité (voir "à reprendre").
- Anciens fichiers gardés intacts sur le disque comme filets de sécurité, désactivés
  dans Tampermonkey : `esprit-donghua-suivi-progression.user.js` (v2.6),
  `esprit-donghua-suivi-progression-v3.user.js`, `...-v4.user.js`.
- `odysee-referer-extension/` : extension Chrome MV3 (`declarativeNetRequest`) créée
  pendant le chantier v4 pour forcer le header `Referer` sur `player.odycdn.com` —
  plus nécessaire depuis le pivot d'architecture v4.13 (voir plus bas), reste dans
  le dépôt sans utilité active.
- Stockage : `GM_setValue`/`GM_getValue`, isolé par script (chaque fichier
  Tampermonkey a son propre namespace).

## Points non testés / non résolus à ce jour (priorité à la reprise)

- **Secours YouTube (v6.4/v6.5)** : la v6.5 a été utilisée en profondeur le 01/10,
  mais le lien YouTube manuel, l'association de chaîne/playlist et la clé API n'ont
  pas été explicitement validés — jugés "situationnels" par l'utilisateur, basse
  priorité.
- **Reprise de position (v6.14)** : vérifiée dans Chrome (Playwright) seulement, pas
  encore en usage réel dans Tampermonkey.
- **Installateur C#** : l'ajout d'Opera a été testé avec succès ; le flux complet
  avec les autres navigateurs (Chrome/Firefox/Edge) n'a pas été revérifié
  récemment.
- **`anime-tracker-generique.user.js` v1.0** : jamais testé dans un vrai navigateur.
  À valider dans l'ordre : 1) recherche/association AniList manuelle sur un
  épisode ; 2) `findMatchingTrackedSeries()` reconnaît bien la série sur une autre
  page du même site sans réassociation ; 3) devinette du numéro d'épisode par
  regex sur titre d'onglet, sur les 3 sites déjà connus + un 4e site jamais testé
  (validation de la généricité) ; 4) saut d'intro / sauvegarde à `ended`/outro sur
  une vraie balise `<video>` native (pas une iframe cross-origin, cas non géré
  volontairement) ; 5) "Choisir fichier sauvegarde" (piège `unsafeWindow` déjà
  appliqué mais jamais vérifié dans ce fichier) ; 6) "Vérifier nouveaux épisodes"
  et l'affichage du point "●".

## Leçons génériques de debug (valables pour toute future session)

- **Faux positif "ça ne marche pas" = souvent un bloqueur de pub/contenu**, pas un
  bug du script. Vu plusieurs fois : bruit `ERR_BLOCKED_BY_CLIENT` sur
  sentry/watchman/reports (Odysee) sans rapport avec le script ; iframe Odysee
  bloquée en `about:blank` par un niveau de blocage uBlock Origin Lite trop
  agressif (résolu en le baissant d'un cran) ; lecture Sibnet bloquée indéfiniment
  par un bloqueur de pub empêchant la réponse VAST d'arriver (résolu en ralentissant
  la cadence de clic auto). **Réflexe** : vérifier l'URL réelle du cadre iframe
  (`about:blank` = suspect) et les extensions actives avant de suspecter le script.
- **Éditer le fichier sur disque ne suffit pas** : il faut toujours recoller
  manuellement le contenu dans l'éditeur Tampermonkey pour qu'un changement prenne
  effet.
- **HISTORIQUE.md a déjà raté une journée entière de vrais commits** (le 26/09,
  rattrapée le 27/09 à partir des messages de commit/diffs) : toujours croiser avec
  `git log` avant de supposer que ce fichier est exhaustif.
- **Un filtre de recherche dans la console peut masquer une vraie erreur** : un
  filtre sur "esprit" a caché une erreur générique du navigateur (`document.body`
  null au run-at document-start) qui faisait planter le script en silence. Toujours
  faire effacer le filtre de recherche avant de conclure "pas d'erreur".
- **Piège de zone morte temporelle (TDZ) en JavaScript** : un `const`/`let`
  référencé avant sa ligne de déclaration lève un `ReferenceError` qui arrête TOUT
  le script dès le démarrage, sans aucun log — contrairement à une `function`
  (hissée entièrement). Repéré une fois (v6.0 : `detectSite()` appelé tout en haut
  du fichier alors qu'elle lisait `SITES`, déclaré en `const` bien plus bas) — a
  cassé silencieusement les 3 sites cibles simultanément. Corrigé en déplaçant
  l'appel après toutes les déclarations.
- **Tampermonkey exécute le script dans un `window` proxifié (sandbox)** dès qu'un
  `@grant` spécifique est déclaré — certaines méthodes natives "brandées"
  (`showSaveFilePicker`, `indexedDB.open`) rejettent l'appel via ce proxy
  (`Illegal invocation`). Solution : utiliser `unsafeWindow` pour ces appels
  précis.
- **`window.opener`/`postMessage` entre fenêtres cross-origin peut être cassé par
  `Cross-Origin-Opener-Policy`** (vu avec une popup Odysee) — préférer un canal
  indépendant de tout lien opener/COOP (`GM_setValue` + `GM_addValueChangeListener`)
  ou rester dans le même document/iframe plutôt qu'ouvrir une popup séparée.
- **Le son ne peut jamais être débloqué par script sur une origine cross-origin
  sans un vrai geste utilisateur** (`event.isTrusted`) sur CETTE origine —
  contrainte navigateur non contournable, revenue plusieurs fois dans ce projet.
- Un popup `about:blank` nommé n'est pas un contexte fiable pour l'injection
  Tampermonkey (`@match about:blank` peut simplement ne rien injecter selon le
  navigateur) — mieux vaut un calque plein écran sur la page elle-même.

## Journal des sessions

### 2026-09-15 à 2026-09-18 — de la v2.6 à la v4.36 (résolu, condensé)

Point de départ (v2.6, `esprit-donghua-suivi-progression.user.js`) : suivi de
progression par anime, panneau persistant, lecture continue avec compte à rebours,
saut d'intro/détection d'outro, iframe Odysee intégrée au site avec clic auto sur
"lecture" et tentative de réactivation du son. Trois refontes successives ont suivi
pour résoudre le son coupé et le plein écran limité par l'iframe cross-origin :

- **v3 (fenêtre séparée)** : ouverture d'odysee.com dans une vraie fenêtre nommée.
  Le lien `window.opener` s'est révélé cassé par `Cross-Origin-Opener-Policy` —
  corrigé (v3.1) en passant par le stockage partagé Tampermonkey au lieu
  d'opener/postMessage. Confirmé fonctionnel (son + navigation), mais le plein
  écran ne peut pas survivre à une vraie navigation de page (contrainte Fullscreen
  API : geste utilisateur exigé sur chaque nouveau document).
- **v4 (téléchargement Blob + calque plein écran)** : pour éviter toute navigation
  de document, calque `position:fixed` jamais recréé + téléchargement complet de
  chaque épisode en `Blob` via `GM_xmlhttpRequest` (contournement du contrôle
  `Referer` anti-hotlink d'Odysee). L'approche popup `about:blank` initiale a été
  abandonnée (Tampermonkey n'y injectait pas toujours le script) au profit du
  calque sur la page elle-même. Fonctionnel et validé sur plusieurs épisodes
  enchaînés, mais plombé par des **limitations de débit (HTTP 429) récurrentes et
  persistantes côté CDN Odysee** dès qu'on téléchargeait plusieurs épisodes complets
  rapprochés — de nombreux essais d'espacement du préchargement (moitié de la durée,
  puis début d'outro, puis suppression totale du préchargement en v4.8) n'ont jamais
  éliminé le problème, seulement des pauses de 30-60 min. Autres bugs réels
  rencontrés et corrigés sur cette branche : double-téléchargement concurrent sur
  clic manuel pendant un chargement auto (verrou ajouté v4.3) ; `outroSignalSent`
  mal réinitialisé causant un double déclenchement d'épisode suivant après
  réouverture (v4.9) ; `showSaveFilePicker`/`indexedDB.open` rejetés par le sandbox
  Tampermonkey (`Illegal invocation`) — corrigé avec `unsafeWindow` (v4.11).
  Investigation réseau confirmant que le fichier vidéo n'est pas un MP4 fragmenté
  (donc MediaSource/streaming progressif par morceaux impossible côté script) a
  mené à une tentative d'extension navigateur (`declarativeNetRequest`) pour
  streamer directement — qui a buté sur le même 429 indépendant de la méthode.
- **v4.13 (pivot d'architecture, solution finale retenue)** : abandon complet du
  téléchargement/contournement Referer. À la place, la vraie iframe Odysee native
  (mêmes URLs d'embed que le site) est placée DANS le calque plein écran toujours
  présent, avec une deuxième instance du script injectée directement dans cette
  iframe (`@match https://odysee.com/*`) pour le clic auto sur "lecture", le saut
  d'intro/détection de fin/outro et la tentative de son. Changer d'épisode = changer
  le `src` de l'iframe, jamais recréer le calque parent — le plein écran et le son
  débloqué survivent sans rien redemander. **Validé en conditions réelles** :
  transition automatique en moins de 2 secondes entre épisodes, plus aucun 429.

Nombreux affinages UX ensuite (v4.14 à v4.36), tous testés et validés au fil de
l'eau sauf mention contraire : pourcentage de buffer pendant la transition, bouton
recharger la page, verrouillage de qualité 1080p/720p (sélecteurs DOM du menu
React Odysee), boutons Suivant/Précédent avec suspension de l'outro anticipé,
colonne de commandes dans le calque (affichable/masquable, dupliquant panneau du
haut passé lui aussi en colonne à droite puis à gauche), export/import de
sauvegarde avec fichier lié (`showSaveFilePicker`) et permission réautorisable,
saisie rapide de timecode ("0712" → 7m12s), détection et coloration des nouveaux
épisodes disponibles (avec bug de rafraîchissement tardif corrigé en v4.27), champ
"aller à l'épisode N°", alignement en colonne des listes déroulantes (piège :
espaces normaux fusionnés par le HTML, corrigé avec des espaces insécables),
panneau de configuration de masse porté depuis v2.6 (v4.33), suppression du doublon
`legacy:` créé par un ancien import (v4.22). **Bug réel trouvé le 18/09** : un
statut HTTP 500 transitoire sur `esprit-donghua.xyz` était affiché comme "épisode
introuvable" au lieu d'une erreur serveur passagère — corrigé (v4.36) avec un retry
automatique + messages d'erreur distincts. Revue du 21/09 : deux comportements
suspectés bugs confirmés **voulus** par l'utilisateur (suspension de l'outro
anticipé persistante après "Précédent" ; réapplication du saut d'intro à chaque
renvoi de config) — ne pas les re-signaler comme bugs.

**Version finale de cette branche : v4.36**, validée en usage réel.

### 2026-09-21 — extension à animoflix.to et anime-sama.to (v6.0)

Demande : étendre le principe à animoflix.to et anime-sama.to avec un suivi unifié
par site, dans un seul script (chaque script Tampermonkey a son propre stockage
isolé — pas d'agrégateur séparé). Périmètre réduit à l'hébergeur video.sibnet.ru
uniquement pour ces deux sites. Fichier créé : `esprit-donghua-suivi-progression-
v6.user.js`, architecture v4 généralisée via des adaptateurs par site
(`SITE_ESPRIT_DONGHUA`/`SITE_ANIMOFLIX`/`SITE_ANIME_SAMA`), stockage par
`site::seriesUrl`, tri/groupement par site.

- **Bug bloquant trouvé après un retour utilisateur ("rien ne se passe sur les 3
  sites")** : piège de TDZ JavaScript — voir la leçon générique ci-dessus
  (`detectSite()` appelé avant la déclaration de `SITES`). Corrigé en déplaçant
  l'appel en fin de fichier ; validé par un test Playwright réel.
- Bug secondaire trouvé et corrigé avant tout test : la détection "nouvel épisode"
  sur anime-sama pour une série non ouverte comparait un index reparti toujours à 0
  au lieu du vrai épisode suivi — corrigé par comparaison directe des numéros.
- Sibnet utilise un vrai lecteur Video.js où la balise `<video>` existe déjà au
  chargement (contrairement à Odysee) — le déclenchement basé sur la simple
  présence de la balise ne marchait donc pas ; corrigé en se basant sur
  l'événement `play` réel.
- Après correctif TDZ : panneau confirmé fonctionnel sur les 3 sites. Filtre par
  site ajouté au panneau/colonne. Lecture Sibnet bloquée sur anime-sama identifiée
  comme un bloqueur de pub (cf. leçons génériques) — cadence de clic ralentie.
  Bug réel corrigé : `tryAutoUnmute()` avalait une vraie pause volontaire
  (fenêtre de surveillance de 1.5s réduite à 350ms).

**Discussion "commercialiser le projet ?"** : déconseillé (risque juridique lié au
streaming non licencié des 3 sites cibles + fragilité technique/conflit d'intérêt)
— idée abandonnée par l'utilisateur.

**Décision actée à la place : réécriture en tracker générique + petit installeur**
(exécutable qui ouvre la page Tampermonkey du store puis le `.user.js` local, pas
d'installation silencieuse possible côté Chrome). Généricité prévue via l'API
publique AniList (recherche manuelle + calendrier de diffusion) au lieu du scraping
par site — plus de clic auto sur "lecture" ni de navigation auto vers l'épisode
suivant, seulement ce qui ne dépend d'aucun site (saut d'intro, fin réelle,
panneau, sauvegarde). **Pas commencé immédiatement** : l'utilisateur voulait
d'abord valider v6 en usage réel plusieurs jours.

### 2026-09-25 — faux positif uBlock + démarrage du tracker générique

- Signalement "l'épisode ne charge plus sur Chrome" : diagnostic console a montré
  l'iframe Odysee restée en `about:blank` — causé par uBlock Origin Lite trop
  agressif sur ce profil, résolu en baissant le niveau de blocage (cf. leçon
  générique ci-dessus). Pas un bug du script.
- **Démarrage du chantier tracker générique acté le 21/09**, 4 jours de v6 stable
  entre-temps. Fichier créé : `anime-tracker-generique.user.js` (v1.0), v6 laissé
  intact et désactivé (même principe que v4→v6). Voir "Fichiers actuels" et
  "Points non testés" en tête de fichier pour le détail de ce qui a été implémenté
  et reste à valider.

### 2026-09-26 et 27 — rattrapage du journal : git init + v6.2 à v6.5 (non testé)

**Note sur ce rattrapage** : les commits ci-dessous datent du 26/09 mais n'avaient
jamais été consignés ici — reconstitués le 27/09 à partir des messages de commit et
des diffs. Le chantier "tracker générique" (section précédente) est resté
strictement où il était (v1.0, jamais testé) — toute cette journée a en réalité
porté sur `esprit-donghua-suivi-progression-v6.user.js` (v6.1 → v6.5), qui reste le
script réellement utilisé au quotidien.

- **Git initialisé pour la première fois sur ce projet** (`043df06`) — jusque-là
  seul ce fichier servait de suivi, aucun dépôt. Remote créé :
  `github.com/Tryne-graphik/Vid-os-continuum` (nom corrigé dans `@updateURL`/
  `@downloadURL` 16 min après le premier commit, `2c7ec5a`).
- **v6.2** (`06ce6f4`) : bug réel corrigé — le bouton "Ouvrir sur Odysee" n'existait
  que dans le panneau hors lecteur, invisible dès qu'un épisode est lancé (calque
  plein écran par-dessus). Ajouté aussi au topbar du calque.
- **v6.3** (`1432f56`) : le calque plein écran affiche désormais "Video Continuum" +
  la version (lue via `GM_info.script.version`) au-dessus du nom de la série.
- **v6.4** (`e72555d`) : **lecteur YouTube de secours, par épisode.** Dépannage
  manuel quand l'hébergeur habituel (Odysee/Sibnet) d'un épisode précis est
  cassé/bloqué — l'utilisateur colle un lien YouTube (ID extrait par regex),
  stocké par `site+série+numéro d'épisode` (`youtubeOverrides`), appliqué à la
  place de l'embed habituel. Volontairement dégradé : pas de saut intro/outro ni
  d'enchaînement auto sur cette source (YouTube n'est pas piloté par le script
  injecté). UI ajoutée aux deux panneaux dès le départ (leçon retenue du bouton
  Odysee v6.2, ajouté à un seul panneau au départ).
- **v6.5** (`c8cb739`) : **playlist YouTube automatique par chaîne associée**,
  complément du lien manuel v6.4. Association unique (chaîne + mot-clé) par série,
  playlist mise en cache via l'API YouTube Data v3 (`playlistItems.list`), triée
  par numéro d'épisode détecté dans le titre. Bouton "Trouver sur YouTube (chaîne
  associée)" applique automatiquement le bon épisode. Nécessite une clé API
  YouTube gratuite, configurable via un menu Tampermonkey dédié.

**Aucune des fonctionnalités v6.2 à v6.5 n'a été testée dans un vrai navigateur**
depuis leur écriture — voir "Points non testés" en tête de fichier.

### 2026-09-27 — installateur découvert (jamais journalisé) + ajout d'Opera

En reprenant le projet, découverte d'un `installateur/EspritDonghuaInstaller.exe`
(+ source `Program.cs`) créé le 26/09 à 00:53, juste avant l'init de git (inclus
dans le premier commit), jamais mentionné ici. Console C# simple : demande le
navigateur, ouvre la page Tampermonkey correspondante, attend une touche, puis
ouvre le `.user.js` local pour déclencher la fenêtre de confirmation
d'installation de Tampermonkey. Cible en dur `esprit-donghua-suivi-progression-
v6.user.js` — un commentaire dans le code indique de le changer pour
`anime-tracker-generique.user.js` une fois cette version validée.

**Ajout demandé et testé** : Opera à la liste des navigateurs (menu 1-4 → 1-5,
"Autre" passe en position 5) — Opera a sa propre fiche Tampermonkey sur son propre
store (`addons.opera.com`), pas le Chrome Web Store. Recompilé avec `csc.exe`
(.NET Framework), même taille d'exe qu'avant (8704 octets). **Testé en conditions
réelles** : le menu affiche bien l'option Opera, et les deux étapes (page
Tampermonkey puis script local) se sont ouvertes dans Opera sur la machine de test.

### 2026-09-29 — compaction de ce fichier

Fichier réduit d'environ 1953 à ~450 lignes : narration pas-à-pas des sessions
2026-09-15 à 2026-09-18 (v2.6 → v4.36, 96 points numérotés) condensée en un
résumé par version avec bugs réels + causes racines + version finale atteinte ;
sections plus récentes (v6.0, tracker générique, v6.2-v6.5, installateur) gardées
en détail car non testées/en cours. Historique complet original récupérable via
`git log -p -- HISTORIQUE.md`.

### 2026-10-01 — v6.6 : anime-sama via ansembed + résumé/pop-up de suivi

Retour utilisateur après test approfondi de la v6.5 sur plusieurs sites/animes :
- **Bug anime-sama "la vidéo ne se lance pas"** : cause réelle trouvée en vrai
  navigateur (Playwright/Chrome) — `video.sibnet.ru/shell.php` répond **403**, y
  compris dans le lecteur du site lui-même ("Lecteur 2"). Le lecteur par défaut
  d'anime-sama est désormais **ansembed.net** (JW Player, vraie `<video>` dans le
  même document). Corrigé : `@match https://ansembed.net/*`, pilote in-iframe
  `runInsidePlayerFrame_ansembed()` (clic `.jw-icon-display`), `buildEmbedByIndex()`
  préfère ansembed puis sibnet en secours, origine `postMessage` tirée de la vraie
  src de l'iframe. **Testé** (script injecté avec shims GM dans Chrome) : épisode
  demandé chargé, lecture qui avance (muet tant qu'on n'a pas cliqué, comme sibnet).
- **Suivi des nouveaux épisodes peu clair** : ajout d'une ligne résumé par site
  sous "Vérifier les nouveaux épisodes" (panneau + calque) — "Site · N suivis · N
  nouveaux" ("?" avant la 1re vérification). Clic → pop-up de suivi du site
  (anime, vu, dispo, dernier visionnage, bouton Regarder/Reprendre, "Vérifier
  maintenant"). Pop-up insérée dans le calque quand il est affiché (sinon
  invisible en plein écran). **Testé** dans Chrome sur anime-sama.
- Lien YouTube jugé "situationnel" par l'utilisateur (un seul anime à problème) —
  laissé tel quel.

Non testé : saut d'intro/outro + enchaînement auto réels sur ansembed (seek
vérifié à la main uniquement), pop-up sur esprit-donghua/animoflix/odysee, et le
tout sous Tampermonkey réel (le banc Playwright simule GM_*).

### 2026-10-01 (suite) — v6.7 : bouton "Vérifier MAJ"

Demande : bouton de mise à jour comme sur l'assistant Diablo IV. Ajouté au
panneau et au calque ("🔄 Vérifier MAJ", après Configuration) : ouvre
`GM_info.script.downloadURL` (repli en dur sur l'URL raw GitHub `master`),
Tampermonkey intercepte et propose Mettre à jour/Réinstaller. Testé (Chrome,
banc Playwright) : les deux boutons ouvrent la bonne URL. **Le dépôt GitHub
était déjà poussé jusqu'à v6.5** (`c8cb739`) — contrairement à ce que disait la
note de session précédente. v6.6 + v6.7 poussées. Rappel : monter `@version`
avant chaque push destiné à l'usage réel, sinon Tampermonkey ne voit rien.

### 2026-10-01 (suite 2) — v6.8 : panneau allégé, signalement d'incidents, installateur GitHub

- **Lisibilité** (proposée puis validée par l'utilisateur) : liste "Nouveaux
  épisodes" supprimée (doublon de la pop-up de suivi) ; ligne résumé par site
  remontée en haut, plus visible, comptant les **animes à rattraper** (et non la
  somme d'épisodes, noyée par une série à 139 ép. de retard) ; actions rares
  repliées dans des sections `<details>` (Réglages / Lien YouTube de secours /
  Sauvegarde / Signaler un problème), état ouvert conservé entre reconstructions ;
  Exporter n'est plus en bleu vif. Même chose dans le calque (statut remonté sous
  l'épisode, Préc./Suiv. sur une ligne).
- **Bug "[ES] Big Brother"** sous le filtre Esprit Donghua : étiquette périmée
  stockée dans une vieille sauvegarde (aucun tag "ES" dans v6). `loadProgress()`
  réécrit désormais tag/libellé depuis `SITES`. Testé (entrée "ES" injectée →
  affichée "[ED]").
- **Signalement d'incidents** (comme l'assistant Diablo, déploiement Apps Script
  SÉPARÉ) : section "⚠ Signaler un problème" (type + description, envoie aussi
  site/anime/épisode/version/navigateur/état du lecteur) →
  `google-apps-script/incidents-collector.gs` → feuille "Incidents" avec colonne
  Statut à liste déroulante (Nouveau/En cours/Résolu/Ignoré) + Notes. Secret
  partagé + quota 200/jour. Copie `continuum-incidents-collector.txt` sur le
  Bureau. **En attente** : l'utilisateur doit créer la feuille + déployer et
  fournir l'URL `/exec` (`INCIDENTS_ENDPOINT_URL`) ; d'ici là, repli sur une issue
  GitHub pré-remplie (testé).
- **Installateur** renommé `VideoContinuum-Installateur.exe` : ouvre désormais
  l'URL brute GitHub (l'ami n'a besoin que de l'exe, mises à jour auto) au lieu
  d'un fichier local ; rappel "Autoriser les scripts utilisateur" pour Chrome.
  Recompilé (csc .NET Framework), démarrage vérifié.

### 2026-10-01 (suite 3) — v6.9 : signalement d'incidents branché

URL `/exec` fournie par l'utilisateur, collée dans `INCIDENTS_ENDPOINT_URL`.
Vérifié : GET → "endpoint incidents OK", mauvais secret → `unauthorized`, bon
secret → `{"status":"ok"}` ; puis envoi réel depuis le panneau (Chrome, banc
Playwright) → "Merci, envoyé !". **2 lignes `[TEST]` écrites dans la feuille
Incidents** (à supprimer à la main). Bug corrigé au passage : le message de
résultat était effacé par la reconstruction du panneau (1re vérification des
nouveaux épisodes 8 s après le chargement) — désormais gardé hors du DOM
(`setIncidentNote`). Leçon banc de test : le shim `GM_xmlhttpRequest` doit
transmettre `data`/`headers`, sinon faux "réponse serveur inattendue".

### 2026-10-01 (suite 4) — v6.10 : sécurisation avant partage avec des inconnus

Audit (demande : "sécuriser nos projets pour les partager avec des inconnus") :
- **Import de sauvegarde = vrai risque** : champs repris tels quels → un fichier
  partagé pouvait injecter du HTML/JS dans le panneau (nom d'anime) ou un lien
  `javascript:` (navigation via la liste). Corrigé : `sanitizeImportedEntry()`
  (liste blanche de champs, longueurs plafonnées, lien accepté seulement s'il
  pointe vers le site de l'entrée via `matchesUrl`) + `escapeHtml()` sur tous les
  noms/liens insérés en HTML (panneau, pop-up, Configuration, fichier exporté).
  **Testé** avec un fichier piégé (Chrome) : injection affichée en texte brut,
  lien `javascript:` et domaine étranger rejetés, aucune exécution.
  Cause racine du "[ES]" trouvée : repli `site.slice(0, 2)` à l'import.
- **Injection de formule Google Sheets** dans les collecteurs (ici ET dans
  l'assistant Diablo) : un texte commençant par `= + - @` était interprété comme
  formule (ex. IMPORTXML qui exfiltre des données). `cap()` préfixe désormais une
  apostrophe. Testé (assertions node). **À redéployer côté Apps Script** (les 2).
- `LICENSE` (tous droits réservés, usage perso libre, non-affiliation) + `README.md`
  (installation, empreinte SHA-256 de l'installateur, ce qui est envoyé par
  "Signaler un problème").
- Vérifié : aucun chemin local / e-mail / clé / ID de feuille dans les fichiers
  suivis ; `save/` (historique perso) bien ignoré. Reste visible : l'e-mail
  d'auteur des commits (métadonnées git publiques).

### 2026-10-01 (suite 5) — v6.11 : renommage Vidéo_Continuum + installateur illustré

- **Renommage** demandé : "Vidéo_Continuum" partout où le nom est AFFICHÉ (panneau,
  calque, fichier de sauvegarde exporté, README, Apps Script, installateur).
  **Volontairement inchangés** : `@name` (Tampermonkey identifie un script par
  nom+namespace → changer `@name` créerait un 2e script, double calque +
  progression vide), nom du fichier `.user.js` et dépôt GitHub (= `@updateURL`
  des installations existantes).
- **Installateur en fenêtre** (WinForms, `-target:winexe`) au lieu de la console :
  accueil + choix du navigateur, puis un écran illustré par manipulation
  (Ajouter Tampermonkey / Autoriser les scripts utilisateur / Installer), bouton
  "Rouvrir la page". Illustrations = schémas `installateur/guide/mockups.html`
  rendus en PNG (Playwright) et embarqués (`/resource`). Accents via
  `-codepage:65001`. Fiche d'identité de l'exe (AssemblyInfo). Option `--preview
  <dossier>` = rendu PNG de tous les écrans sans rien ouvrir ; `--detect` = dit si
  Tampermonkey est installé (Chrome/Edge, par dossier de profil).
- **Installation automatique de Tampermonkey tentée puis RETIRÉE** : clé HKLM
  "extensions externes" (méthode officielle Chrome/Edge, HKLM seulement d'après
  leurs docs) + relance de l'exe en administrateur. **Bitdefender bloquait l'exe
  dès sa compilation** (verrou, impossible à lancer/supprimer). Prouvé par
  élimination : même exe sans `runas` ni écriture registre → lancé sans souci.
  Schéma typique d'adware → aurait été bloqué chez les testeurs aussi. Remplacé
  par la page du store + écran illustré.
- Build compilé : `csc -codepage:65001 -target:winexe -r:System.Windows.Forms.dll
  -r:System.Drawing.dll -resource:guide/store.png,store.png
  -resource:guide/userscripts.png,userscripts.png
  -resource:guide/install.png,install.png -out:"Vidéo_Continuum-Installateur.exe" Program.cs`

### 2026-10-01 (suite 6) — v6.12 : nouvelle adresse du collecteur d'incidents

L'utilisateur a redéployé les 2 Apps Script (anti-injection de formule). Pour
Vidéo_Continuum, 1er essai = code modifié sans "Nouvelle version" (l'URL servait
encore l'ancien texte "Video Continuum") ; 2e essai = **nouveau déploiement →
nouvelle URL** `.../AKfycbyhbP6z.../exec`. Vérifié : GET renvoie le nouveau texte
"Vidéo_Continuum - endpoint incidents OK", mauvais secret → `unauthorized`.
`INCIDENTS_ENDPOINT_URL` mis à jour. L'ancien déploiement (AKfycbyoNp...) sert
toujours l'ancien code sans la protection : à archiver une fois les installations
passées en 6.12.

### 2026-10-01 — fin de séance : à reprendre

État : v6.12 en ligne et installée chez l'utilisateur ; phase de test avec un ami
(installateur envoyé depuis le Bureau). Les 2 Apps Script sont redéployés.

À faire / vérifier à la reprise :
- **Retours de l'ami** : regarder la feuille "Incidents" (statut "Nouveau").
- Supprimer l'ancien `installateur/Vidéo_Continuum-Installateur.exe` (version
  0.0.0.0, verrouillé par Bitdefender) puis committer la version propre (6.11.0.0,
  sha c6eeb62a…, copie sur le Bureau).
- Archiver l'ancien déploiement Apps Script (`AKfycbyoNp…`) si pas encore fait ;
  supprimer les 2 lignes `[TEST]` de la feuille.
- Non testé en conditions réelles : saut d'intro/outro + enchaînement sur ansembed,
  pop-up de suivi sur esprit-donghua/animoflix/odysee, parcours complet de
  l'installateur chez quelqu'un d'autre.
- Plus tard : version générique (`anime-tracker-generique.user.js`, v1.0 non
  testée) avant toute présentation publique ; vitrine GitHub Pages ; double
  authentification GitHub avant partage public.

### 2026-10-01 (suite 7) — v6.13 : plus de lecture en double sur anime-sama (`f45c55c`)

Rattrapé le 02/10 depuis `git log` (non journalisé sur le moment).
- anime-sama charge désormais lui-même ansembed dans `#playerDF` → notre clic auto
  y lançait une **2e lecture en arrière-plan**. Le script injecté ne s'active plus
  que si `window.name === 'continuum-player'` (notre iframe) ; `#playerDF` vidé au
  lancement comme les autres lecteurs natifs.
- Signalement d'incident : requête `anonymous: true` (sans cookies Google), erreur
  détaillée affichée + log console. **Vraie cause du "réponse serveur inattendue"** :
  l'Apps Script redéployé contenait `SHEET_ID = "PASTE_YOUR_GOOGLE_SHEET_ID_HERE"`
  (copie avec le marqueur collée). Une erreur Apps Script = page HTML en HTTP 200 →
  diagnostiquer par un vrai POST (bon secret) et chercher "Exception:" dans le HTML.
  Les copies `.gs` du dépôt/Bureau gardent le marqueur exprès (dépôt public) :
  **toujours rappeler de remettre l'ID à chaque redéploiement.**

### 2026-10-01 (suite 8) — v6.14 : reprise à la position où on s'était arrêté (`21f8fb9`)

Rattrapé le 02/10 depuis `git log` (non journalisé sur le moment).
- Le lecteur injecté envoie sa position (`position`, t + durée) toutes les 5 s.
- Stockage `resumePositions` : `{ [site::série]: { ep, t } }`, **une seule position
  par série** (écrasée d'un épisode à l'autre, ne grossit pas). Ignorée sous 30 s ;
  effacée dans les 2 dernières minutes, à l'outro et à `ended`.
- `resumeAt` transmis dans la config du lecteur si l'épisode correspond ; appliqué
  **une seule fois par chargement** (la config est renvoyée à chaque réaffichage du
  calque et ne doit pas faire reculer la lecture).
- `positionArmed` : faux entre le changement de `src` et le `ready` du nouveau
  lecteur, sinon l'ancien lecteur pouvait encore envoyer sa position, attribuée à
  tort au nouvel épisode (même `contentWindow`).
- **Testé** dans Chrome (Playwright) sur Dragon Ball Z Kai format films (1h28) :
  sauvegarde à 3005 s, rechargement → reprise à ~3005 s. Pas encore en usage réel.
- Détail : les commentaires du code disent "(v6.13)" pour cette fonction alors
  qu'elle est arrivée en v6.14.

### 2026-10-02 — reprise

État : v6.14 poussée (`master` = `origin/master`). L'ancien exe signalé par
Bitdefender (0.0.0.0, sha `b48621a8…`) est **toujours** dans `installateur/`, non
suivi. Liste "à reprendre" du 01/10 toujours valable (retours de l'ami, exe propre
à committer, ancien déploiement Apps Script à archiver, lignes `[TEST]`).

### 2026-10-02 — v6.15 : plages intro/outro, abandon de suivi, progression multi-site

Demandes de l'utilisateur après usage sur anime-sama :
- **Panneau baissé de 50 px** (bouton ☰ top 60, panneau top 104) pour garder le
  titre/logo du site visible. Le calque plein écran n'est pas concerné.
- **Croix ✕ par ligne** dans la fenêtre de suivi par site → confirmation puis
  `setSeriesExcluded` (même effet que décocher "Suivre cet anime", réactivable via
  Configuration).
- **Même anime sur plusieurs sites** (Bleach ép. 120+ sur anime-sama, ép. 1 sur
  animoflix) : pas de fusion des entrées (clé et numérotation propres à chaque
  site) ; à l'ouverture d'un épisode, si une autre entrée au **nom normalisé
  identique** (`displayName`, minuscules, sans accents/VF/VOSTFR/ponctuation) est plus
  avancée, encadré orange "Déjà vu jusqu'à l'ép. N sur X" + bouton "Aller à l'ép.
  N+1" (`goToEpisodeNumber`). Limite : noms différents d'un site à l'autre = pas
  de rapprochement (lien manuel à ajouter si besoin).
- **Intro et outro en plages** : `introStart`/`outroEnd` en plus de
  `introEnd`/`outroStart` (boutons Début/Fin intro et outro, 4 colonnes dans
  Configuration ; champ vide = effacer). Intro avec début > 0 : sautée au passage
  (résumé + bout d'épisode avant le générique). Outro avec fin : générique sauté,
  l'épisode continue, et c'est `ended` qui enchaîne (ex. Bleach). Chaque plage
  sautée une seule fois par épisode (retour en arrière volontaire possible).
- **Testé** dans Chrome (Playwright, shims GM) sur Bleach anime-sama/ansembed :
  panneau à 60/104 px, encadré multi-site affiché puis saut à #ep=121 OK, intro
  5→20 s et outro 40→60 s sautées, `ended` → toast "Episode suivant", ✕ → série
  exclue et ligne retirée. Pas encore testé dans Tampermonkey réel.
- Non porté : le transfert intro/outro esprit-donghua → Odysee ne copie que
  `introEnd`/`outroStart`.

### 2026-10-02 (suite) — v6.16 : bouton "✓ Tout vu" dans la fenêtre de suivi

Demande : marquer une série comme entièrement vue sans relancer l'épisode (ex.
Clevatess sur anime-sama). Bouton entre "Regarder" et ✕, affiché seulement si la
série a des épisodes à rattraper, un dernier épisode connu, et qu'on sait
construire l'URL de ce dernier épisode (`lastEpisodeUrlFor` : anime-sama `#ep=N`,
sinon `site.buildEpisodeUrl`). Confirmation, puis progression placée sur le
dernier épisode connu. **Pas affiché** sur animoflix (dernier épisode inconnu) ni
sur Odysee (URL non constructible).

**Bug trouvé en testant (préexistant)** : `checkForNewEpisodes()` réutilisait
l'épisode affiché sur la page pour la série en cours même s'il ne correspondait
pas à la progression enregistrée → "Tout vu" sur Bleach depuis la page de l'ép. 1
était annulé à la vérification suivante ("1 nouveau"). Raccourci désormais limité
au cas où le numéro affiché = numéro enregistré.

**Testé** dans Chrome (Playwright, shims GM) sur anime-sama : Bleach et Clevatess
marqués, Bleach 366/366 "Reprendre", résumé "à jour", et ça tient après "Vérifier
maintenant".

### 2026-10-02 (suite 2) — v6.17 : titre du panneau

Titre centré "Vidéo Continuum" (sans le _), 13 → 15 px ; version sur la même ligne,
en jaune `#ffd400`, 10 → 12 px. Appliqué au panneau de page et au calque plein
écran. Le titre de l'export HTML garde "Vidéo_Continuum". Vérifié par capture
d'écran (Playwright).

### 2026-10-02 (suite 3) — nom affiché "Vidéo Continuum" partout (sans _)

Demande de l'utilisateur : plus de "_" nulle part. Remplacé dans le script (titre
de l'export HTML), README, `installateur/Program.cs` (titres, fiche d'identité),
`incidents-collector.gs` + copie Bureau (commentaire + texte de réponse GET — **pas
besoin de redéployer**, rien de fonctionnel). `@name`/fichier/dépôt toujours
inchangés (même raison qu'en v6.11).
Installateur recompilé (version 6.17.0.0) → **`Vidéo-Continuum-Installateur.exe`**,
sha256 `b0677633…4462`. Lancé une fois pour vérifier : fenêtre "Installateur Vidéo
Continuum", pas de blocage Bitdefender. Copie sur le Bureau ; l'ancien exe du Bureau
(6.11) a été supprimé. Toujours pas commité dans `installateur/` (l'ancien exe
verrouillé y est encore) — à faire avec le nouveau nom.

### 2026-10-02 (suite 4) — v6.18 : bouton Fiche, AniSkip, encart Nouveautés

- **Test AniSkip préalable** (api.aniskip.com, id MAL via AniList) : Bleach (MAL
  269) opening trouvé sur 8/8 épisodes testés, ending 5/8, résumé sur 3 ; temps qui
  varient d'un épisode à l'autre (ép. 366 : opening à 6:34) ; Clevatess S1 (59205)
  1/4, S2 (62513) 2/3. Le paramètre `episodeLength` filtre côté serveur à ~±20 s et
  choisit le relevé le plus proche → on passe la **vraie durée** de la vidéo.
- **"ℹ Fiche" sur les vignettes anime-sama** (`.card-base` avec lien
  `/catalogue/<slug>/...`) → page de l'anime `/catalogue/<slug>/` (synopsis,
  genres). Le clic normal reprend toujours l'épisode. Cause du "ça ouvre direct
  l'épisode" : les vignettes du site mènent à la page de saison, où notre "Lecteur
  auto" lance l'épisode. Cartes générées en JS par le site → MutationObserver.
- **AniSkip** : association auto série → AniList (1er résultat de recherche ; nom
  + " N" pour `saisonN` > 1), stockée dans `aniLinks` ; "Changer" dans la ligne
  AniSkip du lecteur (recherche + choix numéroté, 0 = désactiver pour cet anime).
  Requête au 1er message `position` du lecteur (durée réelle connue). Opening +
  résumé collé (< 30 s) = plage intro ; ending = outro, avec fin si > 10 s de contenu
  après. **Réglages manuels prioritaires par paire** (intro / outro) : il faut les
  vider dans Configuration pour laisser AniSkip faire.
- **Encart "🆕 Nouveautés"** (panneau + lecteur) : changelog 6.14→6.18, ouvert
  d'office avec "(nouveau !)" tant que la version n'a pas été vue (clic sur le
  titre → `lastSeenVersion`). Piège évité : l'événement `toggle` part aussi à
  l'affichage d'un `<details open>`, ce qui marquait "vu" sans clic.
- `@connect` ajoutés : `graphql.anilist.co`, `api.aniskip.com`.
- **Testé** (Playwright, shims GM) : 194 boutons Fiche sur l'accueil, clic → bonne
  page ; Bleach ép. 2 et 121 reconnus (MAL 269), ép. 121 : "intro 1:30-3:33 (opening
  + résumé fusionnés), outro 22:00", saut d'intro et toast "épisode suivant" OK.
  Le lecteur ansembed a été remplacé par une fausse `<video>` pour le test.
- **Piège du banc de test** (pas un bug du script) : le navigateur Playwright
  plantait (onglet fermé, navigateur déconnecté) à chaque **sauvegarde automatique
  du jour** (téléchargement) → pré-remplir `lastAutoExport` = date du jour dans
  les shims. Aussi : ne pas appeler `addInitScript` deux fois sur le même onglet
  (script injecté en double = deux calques).

### 2026-10-02 (suite 5) — v6.19 : liens des sites + "Mes animes" sur tous les sites

- **Section "Sites"** (panneau + lecteur, repliable) : un bouton par site géré +
  sélecteur **"Ouvrir dans"** (nouvel onglet / nouvelle fenêtre `popup` / cet
  onglet, `GM openMode`), partagé avec "Mes animes". Délégation globale sur
  `a.vc-open-link` et `select.vc-open-mode`.
- **`@match *://*/*`** ajouté : sur un site non géré (cadre principal seulement),
  le script ne fait que proposer **"Mes animes"** — commande du menu Tampermonkey
  + petit bouton ▶ en bas à gauche (masquable via le menu, `floatingButtonEverywhere`,
  affiché par défaut). Fenêtre = liste des animes suivis par site, triés par
  dernier visionnage, bouton "Reprendre" (liens `http(s)` uniquement, noms échappés).
  Le stockage GM_* étant propre au script, la liste est la même sur tous les sites.
  Les iframes des autres sites sortent toujours tout de suite (`window.name`).
- Code placé hors de `main()` (avant `detectSite()`), donc sans dépendre des
  helpers de `main` (petit `escHtml` dédié).
- **Testé** (Playwright) sur example.com : bouton ▶ + 2 commandes de menu, fenêtre
  correcte (nom piégé `<b>` affiché en texte, lien `javascript:` ignoré),
  "Reprendre" → nouvel onglet en gardant la page, mode "Nouvelle fenêtre"
  enregistré puis lien Odysee ouvert en fenêtre. Sur anime-sama : section Sites
  dans le panneau, pas de bouton ▶ (le panneau suffit).

### 2026-10-02 (suite 6) — v6.20 : animoflix de nouveau lisible (ansembed)

Signalé : "le lecteur ne fonctionne pas sur animoflix". Cause : Sibnet a fermé
(bandeau "SIBNET HS" sur anime-sama) et animoflix ne propose plus que des lecteurs
**ansembed** (`#epLecteurSelect`, `data-host="ansembed.net"` ×2). Notre extracteur
animoflix ne prenait que `video.sibnet.ru` → `embedSrc` null → "aucun lecteur
compatible". Corrigé : ansembed en priorité, sibnet en secours (même ordre
qu'anime-sama). Le pilote ansembed et les origines `postMessage` étaient déjà
génériques, rien d'autre à toucher. Sélecteurs de page (nom de série, numéro,
navigation) vérifiés inchangés.
**Testé** (Playwright, vrai lecteur ansembed cette fois) : Thunder 3 ép. 11,
vidéo qui avance (durée 23:33), ligne AniSkip affichée ("pas de données").

### 2026-10-02 (suite 7) — v6.21 : lecteur de secours + "c'est le site, pas nous"

Signalé : "le bouton épisode suivant ne fonctionne pas" (animoflix, The Insipid
Prince's Furtive Grab for the Throne, ép. 7 → 8). Cause : le lien ansembed de
l'ép. 8 est **mort chez l'hébergeur** ("Sorry, this video not found", 404) — le
calque passait bien à l'ép. 8 mais n'avait rien à lire. Le lecteur 2 du site est
minochinos.com (injoignable depuis ici, DNS).
- **Lecteurs de secours** : l'extracteur animoflix renvoie `embedCandidates`
  (tous les lecteurs de la page, ansembed puis sibnet d'abord, dédoublonnés).
  Le calque passe au suivant si le script du lecteur abandonne (nouveau message
  `load-status` `echec`, envoyé quand le chien de garde renonce, ~20 s) ou si
  aucun `ready` n'arrive en 25 s (hébergeur injoignable, aucun script dedans).
- **Pilote générique** dans NOTRE iframe pour tout autre hébergeur (possible depuis
  `@match *://*/*`) ; les messages entrants sont acceptés depuis l'origine réelle
  de l'iframe en plus des origines connues.
- **Encadré "Épisode indisponible sur <site>"** au centre du calque, à la demande
  de l'utilisateur : dit explicitement que c'est le site (vidéo supprimée /
  hébergeur en panne) et pas Vidéo Continuum ; boutons "Rechercher sur Google"
  (`<nom> episode N vostfr streaming`), "Épisode suivant", "Fermer".
- **Recherche sur l'autre site** : anime-sama et animoflix partagent le même nom
  court dans leurs adresses et renvoient une vraie 404 sinon →
  `findEpisodeElsewhere()` essaie l'adresse équivalente sur l'autre site et ne la
  propose que si elle a un lecteur **différent des liens déjà morts** (les deux
  sites partagent souvent les mêmes sources : ép. 8 = même ansembed mort sur
  anime-sama). Limite : côté anime-sama on ne voit qu'un lien par épisode
  (ansembed puis sibnet), pas ses autres hébergeurs (embed4me, minochinos…).
- `@connect odysee.com` ajouté : la vérification des nouveaux épisodes Odysee
  était refusée par Tampermonkey ("not part of the @connect list", vu dans la
  console de l'utilisateur).
- Alerte Bitdefender "phishing" sur `finisheddaysflamboyant.com/sbar.json` :
  domaine de pub du site, absent du script (vérifié) — ne pas l'autoriser.
- Le 1er clic sur l'encadré peut être avalé par une pub du site (nouvel onglet) ;
  le bouton marche au clic suivant.
- **Testé** (Playwright) : ép. 8 → lecteur 1 en échec à 21 s → lecteur 2 → encadré
  à 46 s ; "Épisode suivant" → ép. 9 qui se charge ; Google ouvre la recherche ;
  recherche sur l'autre site → "pas trouvé" (lien identique exclu). Cas positif
  non démontré (Bleach : le 2e lecteur animoflix, my.mail.ru, a suffi).

### 2026-10-02 (suite 8) — v6.22 : "Ajouter ce site" (1re brique du lecteur générique)

Idée de l'utilisateur, à partir de l'incident v6.21 : pouvoir ajouter d'autres
sites. Sites de test fournis : **french-anime.com** et **myfluneo.eu**.
- **Bouton "➕ Ajouter ce site"** dans la fenêtre ▶ Mes animes (sites non gérés) :
  analyse la page courante, montre ce qui est détecté (anime, épisode, lecteur +
  nb de secours, épisode suivant), confirmation → `GM customSites[host]` → recharge.
  Menu Tampermonkey "Retirer <site> de Vidéo Continuum". Sites ajoutés listés
  dans la section Sites.
- **Adaptateur générique** `makeGenericSite(host)` (ajouté à `SITES`, id
  `custom:<host>`), deux formes reconnues :
  - **liste "DLE"** cachée `<div class="eps">` `N!lien1,lien2,…` (french-anime ;
    moteur courant des sites FR) → style `index` comme anime-sama, `#ep=N`,
    `embedCandidatesByIndex` (tous les lecteurs en secours, `vidmoly.me/w/X`
    converti comme le fait le site, `up4fun` ignoré) ;
  - **une page par épisode** (`episode-N` dans l'adresse, myfluneo/Next.js) : lecteur =
    plus grande iframe (attendue jusqu'à 10 s, insérée en JS) ; **lecteur "emballé"
    décodé** (`/embed-player?v=<base64 de l'adresse ansembed>`) ; suivant/précédent
    = liens "Épisode suivant/précédent" du site ; navigation par changement de page
    (`navigate: true`) + drapeau de session pour rouvrir le lecteur sur la page
    suivante même sans "Lecteur auto". Série = adresse sans le segment épisode.
  - Nom : `h1` > `og:title` > `title`, nettoyé ("en DDL STREAMING", "| Site",
    "S1 Ep.1", "VF/VOSTFR").
- Index : `embedCandidates` propagé en suivant/précédent/aller-à (sinon les
  secours restaient ceux du 1er épisode). AniSkip : saison lue aussi en `saison-N`.
- **Son en double** : french-anime recrée son lecteur (`#film_iframe`) après le
  chargement → relu et recoupé à 1/3/6/10 s sur les sites ajoutés.
- Hébergeurs de french-anime testés dans NOTRE iframe : vidmoly ✓, VOE
  (jeremyparticipantanything.com) ✓, vidara ✗ (échec → secours), luluvdo ✗
  (rien → délai 25 s → secours).
- **Testé** (Playwright, GM_xmlhttpRequest sans CORS via `page.request`) :
  french-anime → détection "Thunder 3, ép. 1 sur 12, vidmoly (+3)", lecture ép. 1,
  suivant → ép. 2, ouverture directe `#ep=3` avec lecteur natif coupé ;
  myfluneo → détection "Aho-Girl, ép. 1, ansembed, suivant trouvé", lecture,
  suivant → page `episode-2` puis lecteur rouvert tout seul, progression
  `myfluneo.eu | Aho-Girl ép. 2 | …/saison-1`.
- **Limite connue (pub des sites)** : sur french-anime, la pub ouvre un onglet dès
  l'appui souris (`pointerdown`) → le 1er clic sur nos boutons est perdu, le 2e
  passe. Contournement possible : petit écouteur placé avant les scripts du site
  (`@run-at document-start`) — proposé, pas fait.

### 2026-10-02 (suite 9) — tentative "bloquer les pop-ups de pub" : abandonnée (rien publié)

Objectif : que la pub de french-anime (onglet ouvert dès l'appui souris) ne vole
plus le 1er clic sur nos boutons. Essayé (v6.23 locale, **annulée**, v6.22 reste
en ligne) : `@run-at document-start` + `whenDomReady()` pour le reste ;
neutralisation dans le contexte de la page de `window.open` (d'abord `null`, puis
fausse fenêtre), de `HTMLAnchorElement.prototype.click` (liens `_blank` étrangers)
et de `contentWindow.open` des iframes vides.
Résultat mesuré (vrais clics Playwright) : **identique avec ou sans blocage** — les
2 premiers clics sont avalés, le 3e passe, des onglets s'ouvrent quand même et
aucun appel bloqué n'est journalisé : la régie (`kr.sayyidvanglo.com/…`, script
"popunder") passe par un autre chemin et intercepte les clics (même un `.click()`
JS n'atteint pas le bouton). Avec `window.open → null`, c'était pire (elle avalait
tout pour réessayer). Conclusion : pas de gain, du risque (démarrage anticipé)
→ tout retiré.
Domaines : seul `finisheddaysflamboyant.com` est dans EasyList ;
`sayyidvanglo.com`/`mudeeepigne.cyou` ne sont dans aucune des listes vérifiées
(uAssets filters/badware, EasyList, AdGuard French) — domaines tournants.
Piste restante si besoin un jour : mettre nos commandes dans une iframe
(about:blank) pour que les écouteurs de la page ne voient plus nos clics — gros
remaniement. En pratique : uBlock Origin Lite en mode "Complet" pour ce site seul.

### 2026-10-02 (suite 10) — v6.23 : fiche de l'anime sur tous les sites

Demande : synopsis + genres/tags lisibles avant de commencer un anime, sur tous
les sites. Bouton **ℹ** dans le lecteur ("Fiche de l'anime"), le panneau et chaque
ligne de la fenêtre de suivi → fenêtre avec couverture, année, nb d'épisodes,
statut, note, prochain épisode, genres (traduits), tags AniList sans spoilers
(rang ≥ 60, 8 max), synopsis.
- Synopsis **FR depuis le site** : anime-sama → page `/catalogue/<nom>/`
  (`#synopsisText`) ; ailleurs → page de la série, plus long texte parmi
  `.synopsis-content`/`[itemprop=description]`/JSON-LD/`og:description`/meta,
  en écartant les textes publicitaires courts ("regarder… streaming"). Sinon
  synopsis AniList (anglais, signalé). Infos AniList via la même association que
  AniSkip (`aniLinks`).
- **Correctif** : `fetchPageHtml` passe par `fetch()` du navigateur pour le même
  site que la page → plus besoin d'`@connect` pour les sites ajoutés (leur
  vérification des nouveaux épisodes était refusée par Tampermonkey en v6.22).
- **Testé** (Playwright) : Bleach/anime-sama (synopsis FR complet, 366 ép., 7.9),
  Thunder 3/animoflix (FR, mais tronqué par le site lui-même), Thunder 3/french-anime
  (FR complet).

### 2026-10-02 (suite 11) — v6.24 : doublons de suivi sur Odysee

Signalé (capture) : 5 lignes pour le même anime dans le suivi Odysee ("Wan Jie
Du Zun Ten Thousand Worlds" ×4 à 317/319/327/328 + "Ten Thousand Worlds" 326) →
impossible de savoir où on en est. Cause : clé Odysee = chaîne + préfixe du titre
de la vidéo (`deriveOdyseeSeriesPrefix`) ; le même anime est publié par plusieurs
chaînes et avec des titres variables → une entrée par variante.
- `recordEpisodeProgress` : sur **Odysee seulement**, l'épisode vu remplace les
  autres entrées au même nom normalisé (`normalizeSeriesName`). Pas ailleurs :
  anime-sama donne le même nom à toutes les saisons (Bleach saison1/saison2).
- `mergeOdyseeDuplicatesOnce()` (drapeau `odyseeDedupDone`) : fusion unique des
  doublons existants en gardant **l'épisode le moins avancé** (choix de
  l'utilisateur : "repartir du plus ancien", pas de risque de sauter).
- "Ten Thousand Worlds" (nom différent) n'est pas fusionné : à retirer avec ✕ si
  c'est le même.
- **Testé** (Playwright, données simulées) : 4 doublons → 1 entrée ép. 317 ;
  "Ten Thousand Worlds" conservé ; Bleach S1 (50) et S2 (3) intacts.
- À suivre : l'utilisateur évoque un "problème de mise en cache" côté Odysee et
  l'envie de continuer via YouTube — à préciser.

### 2026-10-02 (suite 12) — v6.25 : vérification des sites ajoutés depuis un autre site

Vu dans la console de l'utilisateur (sur Odysee) : "Refused to connect to
https://myfluneo.eu/… not part of the @connect list". `checkForNewEpisodes()`
tentait de vérifier l'entrée myfluneo depuis Odysee ; les sites ajoutés ne sont
pas dans `@connect`. Désormais ignorés sauf depuis leur propre site.
En cours : blocages de lecture récurrents sur Wan Jie Du Zun (Odysee /
esprit-donghua : pause, F5 = quelques secondes puis re-blocage, tampon qui ne
reprend pas). Pas encore reproduit (lecture OK au moment du test) ; l'utilisateur
capturera l'onglet Réseau filtré "odycdn" + la console au prochain blocage.
Piste à tester : case "720p".

### 2026-10-02 (suite 13) — v6.26 : vidéo qui cale chez l'hébergeur (Wan Jie Du Zun)

**Cause trouvée** grâce à la capture Réseau de l'utilisateur (filtre `odycdn`) :
l'épisode lu via esprit-donghua (S3 E90 = "Season 2 Episode 364", chaîne
**@chaineparrainage**, claim 5cccc0e4…) est servi par Odysee en **MP4 brut non
transcodé** (`61864d.mp4`, 595 Mo pour 9 min 49 ≈ 8 Mbit/s, 1080p, H.264), avec
l'**atome `moov` (index) en fin de fichier** (`ftyp, free, mdat 623 Mo, moov`) :
dizaines de requêtes `206` dont beaucoup `(canceled)`, la vidéo cale après
quelques secondes, F5 → idem. Comparaison : S3 E99 de la chaîne @Akirama est
servi en HLS (`v1_s0000xx.ts`) et se lit sans souci, saut de reprise compris.
→ Problème du fichier publié par cette chaîne, pas du script ni de la reprise.
- **Détection dans le lecteur** (tous hébergeurs) : position figée + `readyState
  < 3` pendant 15 s alors que la lecture avait démarré → message `stall` ; reprise
  → `stall-fini` (l'encadré se referme seul). Une vraie pause utilisateur garde
  `readyState ≥ 3` et ne déclenche rien.
- **Encadré** (même que les liens morts, variante "La vidéo cale chez
  l'hébergeur") : "Ce n'est pas un problème de Vidéo Continuum", astuce "Lien
  YouTube de secours", boutons **Réessayer** (recharge le lecteur, reprise à la
  dernière position), **Chercher sur YouTube**, **Rechercher sur Google**,
  **Épisode suivant**. "Chercher sur YouTube" ajouté aussi à l'encadré des liens
  morts.
- **Testé** (Playwright, faux lecteur qui cale de 6 à 30 s) : encadré à 21 s,
  refermé à 30 s, boutons présents.
- Piste non faite : chercher le même épisode sur une autre chaîne Odysee
  (transcodée HLS) — numérotations différentes selon les chaînes (S2 E364 vs
  S3 E90/E99), à voir si le problème se répète.

### 2026-10-02 (suite 14) — v6.27 : YouTube sans clé d'API, compilations, sous-titres FR, bascule auto

Demande : basculer automatiquement sur YouTube pour Wan Jie Du Zun (fichiers
Odysee illisibles, même source sur animoflix). Source trouvée par l'utilisateur :
chaîne **Anime Zone** (UCUZxkPZPkzObCb7aCDjUNmg), titres "✨Ten Thousand Worlds EP 364
[MULTI SUB]" et compilations "EP 365-384" / "EP 201 - EP 250 Full Version", même
numérotation que notre suivi, pas de chapitres, épisodes ≈ 7 min 04, sous-titres
anglais de la chaîne (traduisibles).
- **Remplace la v6.5** (clé API YouTube Data obligatoire, jamais utilisée) : code
  API supprimé (`youtubeApiRequest`, playlists, menu "Configurer la clé API").
- **Association** par série (`youtubeChannelAssociations`, une fois) : lien d'une
  vidéo → chaîne (`ytInitialPlayerResponse.videoDetails`) + nom de la série déduit
  du titre (modifiable).
- **Recherche sans clé** : page `youtube.com/channel/<id>/search?query=<nom> EP <n>`
  (puis sans "EP n" en repli), lecture de `ytInitialData` ; épisode seul en
  priorité, sinon la plus petite compilation contenant n ; position =
  (n − premier) × durée ÷ nb d'épisodes. `@connect www.youtube.com` ajouté.
- **Lecteur** : embed `?start=…&cc_load_policy=1&cc_lang_pref=fr&hl=fr` +
  fragment `#vcseg=premier-dernier-duréeParÉpisode`. Pilote in-frame YouTube :
  `movie_player.setOption('captions','track', {languageCode:'en',
  translationLanguage:{languageCode:'fr'}})` (piste FR directe si elle existe) —
  vérifié : "Anglais >> Français".
- **Mode YouTube par série** (`youtubeMode`) : activé à la bascule ; ensuite chaque
  épisode de la série est cherché sur YouTube avant de charger ; "Revenir à la
  source du site" l'annule. Sur YouTube : pas d'intro/outro/AniSkip/reprise (temps
  faux dans une compilation) ; le **suivi avance tout seul** quand la lecture passe
  la limite d'un épisode ; suivant / aller-à cherchent sur YouTube (les pages
  esprit-donghua ne correspondent pas aux numéros : "S3 E90" = ép. 345).
- **Bascule automatique** : vidéo qui cale (v6.26) + chaîne associée → YouTube
  sans intervention ; sinon le bouton "Lire sur YouTube" de l'encadré demande le
  lien la 1re fois.
- **Testé** (Playwright, vraie chaîne) : esprit-donghua ép. 373 → vidéo "EP 373",
  sous-titres FR ("Dois-je lui dire ?") ; page rouverte → directement YouTube ;
  aller-à 210 → "EP 201 - EP 250" à 3812 s (9 × 424) ; passage de limite → suivi
  ép. 211.

### 2026-10-02 (suite 15) — v6.28 : "Revenir à la source du site" réparé

Signalé : après le retour au site, "Suivant" → alerte "Aucun épisode suivant
détecté". Cause : on rechargeait l'épisode tel qu'il était en mode YouTube (copie
sans liens suivant/précédent ni lecteur du site — esprit-donghua numérote ses pages
"S3 E93" ≠ n° d'épisode). Corrigé :
- sites "une page par épisode" : **la page est re-téléchargée et relue** (la page
  affichée a son lecteur neutralisé en about:blank par notre script) → vrai
  lecteur + vrais liens suivant/précédent ;
- **tous les liens YouTube mémorisés de la série sont oubliés** (sinon l'épisode de
  la page repartait sur YouTube).
**Testé** (Playwright) : YouTube → aller à 380 → retour au site → épisode de la
page (373) sur Odysee → Suivant → 374, sans alerte. Note : on revient à l'épisode
de la page ouverte, pas forcément à l'endroit où on s'était arrêté sur YouTube.

## 2026-10-06 - v6.29 : panneaux alleges, historique, "Aller" corrige

- Panneaux : boutons principaux en haut, filtre + resume par site + "Sites" tout en bas ; titres de menus sur fond gris ; Reglages = Fin intro / Debut outro (reste dans "Plus") ; "Autres sources" = Odysee + YouTube ; AniSkip en 12 px.
- "Suivre cet anime" = gros bouton (vert "Suivi"), decoche par defaut pour un nouvel anime ; reste suivi si le meme nom est deja suivi sur ce site (saisons anime-sama, variantes Odysee).
- Historique (GM `watchHistory`, 50 series max, une ligne par serie) : Reprendre / Suivre / croix, doublons entre sites en rouge ; inclus dans l'export/import (bloc `ed-history-backup`).
- Filtre par defaut "Sites a rattraper" (cle GM `panelSiteFilter2`) ; ligne "doublons" (meme nom normalise sur 2 sites) avec croix (= ne plus suivre).
- "Aller" : vraie cause = Esprit Donghua numerote l'URL par saison (s5-e17 = Eps 193) -> table numero->URL lue dans `.episodelist` ; zero devant (-e06) ; plus de blocage sur "dernier connu" ; repli sur la page de la serie.
- Teste en Playwright sur esprit-donghua (Aller 113 et 5, Suivre, Historique, doublons). Pas teste : anime-sama/animoflix/sites ajoutes avec la nouvelle mise en page.

## 2026-10-06 - v6.30 : finitions du panneau

- Numero d'episode 18 px ; "Chargement... N%" affiche en fine barre (statusHtml), autres messages inchanges ; `lastStatusText` (var, pas let : TDZ) pour resynchroniser le panneau et le rapport d'incident.
- "Lecture continue" / "Lecteur auto" = boutons bascule cote a cote ; 720p dans Reglages > Plus ; "Plus" = sous-menu decale (collapsibleSection(..., sub)).
- Sites en bas : petits boutons toujours visibles + "Ouvrir dans" juste dessous (plus de menu Sites).
- Corrige : nom de la serie ecrase a 0 px dans le calque (overflow:hidden dans une colonne flex qui deborde) -> flex-shrink:0.
- Teste en Playwright sur esprit-donghua (barre, bascules, rendu complet).

## 2026-10-06 - v6.31 : decompte avant la coupure

- Iframe : debut d'outro regle (sans fin) -> signal 'outro-reached' 4 s avant avec remaining = outroStart + 2 - t (decompte ~6 s, enchainement 2 s apres le debut du generique) ; sinon (pas d'outro ou outro en plage) -> nouveau signal 'near-end' 4 s avant la fin (enchainement a la fin). 'ended' reste le repli.
- Encadre du decompte en bas a droite (ne cache plus les sous-titres) + "Suivant maintenant".
- Boutons Fin intro / Debut outro verts si regles (manuel ou AniSkip), gris sinon (refreshIntroOutroButtons, appele par applyRuntimeConfig et le panneau).
- Teste en Playwright (Odysee reel, ep. 192) : near-end -> decompte 4 s puis ep. 193 ; outro 5:10 -> signal a 306 s, remaining 5,9 s, enchainement ; boutons gris/vert.

## 2026-10-08 - v6.36 : YouTube en vignettes, plus de lien a coller

- Supprimes : champ "Lien YouTube de secours", "Utiliser ce lien", "Retirer le lien" (2 panneaux) + `setYoutubeOverride`/`clearYoutubeOverride`/`askYoutubeAssociation` (prompt de lien). "Revenir a la source du site" efface toujours les liens memorises.
- "Trouver sur YouTube" = recherche generale (`searchYoutubeForEpisode`) affichee en vignettes dans l'encadre du calque (`showYoutubeChooser`, rendu partage avec l'encadre "video cale" via `renderYoutubeChoices`). Clic = chaine retenue pour la serie. Chaine associee sans resultat -> vignettes au lieu d'un message.
- Compilations : `positionHit` lit les chapitres de la video (`chapterRenderer` de la page watch) ; titres "EP N" ou, si aucun chapitre numerote, autant de chapitres que d'episodes ; sinon estimation duree / nb. Debuts transmis dans `#vcseg=first-last-perEp-s1.s2...` -> le suivi avance au vrai changement de chapitre.
- Teste : `chapterStarts` (page reelle a 11 chapitres + cas synthetique "Intro + EP"), recherche reelle (Ten Thousand Worlds 200 -> compilation 181-200 a 8049 s, estime ; aucune compilation trouvee n'a de chapitres), Playwright esprit-donghua : anciens champs absents, bouton ouvre l'encadre. Pas teste : clic sur une vignette dans le calque (meme chemin qu'avant, v6.34).

## 2026-10-08 - v6.37 : recherche YouTube elargie, consentement cookies, "Plus de videos"

- Recherche generale : chaque nom de la serie (2 premiers) x "episode N vostfr" / "EP N" en parallele. Avant : seul "Wan Jie Du Zun episode 199 vostfr" -> rien ; les compilations sont titrees en anglais ("Ten Thousand Worlds EP 181 - EP 200") et ne citent pas 199.
- `ucbcb=1` sur les 3 adresses YouTube (results, channel search, watch) : sans cookie de consentement (Europe), YouTube renvoie consent.youtube.com sans ytInitialData -> "Suivant" retombait sur Odysee en silence. Echec de recherche auto desormais logue (plus de catch muet).
- Iframe YouTube : CSS masque `.fullscreen-watch-next-entrypoint-wrapper` ("Plus de videos", cachait les reglages) et `.ytp-pause-overlay`.
- Teste Playwright (Ten Thousand Worlds ep. 199 sur esprit-donghua) : vignette compilation 181-200 -> clic -> YouTube a 2:07 (7625 s, estime), chaine Anime Zone retenue, sous-titres FR ; Suivant -> ep. 200 meme video a 8049 s ; "Plus de videos" display:none, reglages visibles.

## 2026-10-08 - v6.38 : boutons Prec./Suiv. sur la video, badges VOSTFR

- Iframe (runInsidePlayerFrameGeneric) : mousemove/touchstart -> message 'activity' (max 1 / 400 ms). Calque : 2 boutons ronds a 130 px de part et d'autre du centre, visibles 3 s apres le dernier mouvement (showNavButtons), caches s'il n'y a pas d'episode avant/apres ; clic = clic sur #ed-prev-btn / #ed-next-btn.
- goToPreviousEpisode en mode YouTube : episodeInfoForNumber(n - 1) comme Suivant (avant : "Aucun episode precedent detecte" sur les sites une page par episode).
- Vignettes : badge vert VOSTFR (titre) ou orange "ST auto FR" (piste traduite par YouTube).
- Teste Playwright (Ten Thousand Worlds ep. 149) : Odysee -> boutons invisibles au repos, visibles quand la souris bouge, caches apres 3,5 s, ⏭ -> 150, ⏮ -> 149 ; vignette compilation 141-160 badge ST auto FR ; YouTube -> ⏮ -> 148 dans la meme video (3389 s -> 2965 s).

## v6.39 (2026-10-09)
- Boutons ⏮/⏭ en bas au centre (bottom:90px, ±130px), ⏭ toujours visible, grise + "Pas encore sorti" s'il n'y a pas d'episode suivant (signale : Lingwu 219 = dernier sorti, ⏭ absent -> pris pour un bug).
- Retour utilisateur : les blocages arrivent sur les videos SANS choix de qualite (fichier d'origine), et sur le grand ecran seulement. Le message 'stall' de l'iframe porte `direct` (currentSrc pas en blob: = pas de HLS/MSE) -> pas de rechargement auto, YouTube direct (association ou recherche). Hypothese a confirmer : Odysee sert l'original en URL directe. Piste non-code donnee : desactiver l'acceleration materielle Chrome pour tester le decodage GPU.
- Teste : node --check seulement, pas en navigateur.

## v6.40 (2026-10-09)
- Pastilles sur les vignettes (`refreshThumbnailBadges`, tous sites) : vert suivi ici, turquoise suivi ici + `newEpisodes`, jaune suivi sur un autre site, rouge exclu. Reconnaissance par nom (`nameVariants` : nom entier, hors parentheses, entre parentheses ; suffixes "S3 E28", "E280", "Episode N", "Saison N" retires). Titre lu dans a[title], img[alt], puis h1-h4. Pastille en haut a gauche (ED met "ONA" a droite). Rafraichie par MutationObserver (400 ms) et apres checkForNewEpisodes.
- Teste : Playwright sur l'accueil ED reel (vert/jaune/rouge OK, capture). Turquoise pas teste en vrai (depend de la verif reseau). anime-sama / animoflix pas testes.

## v6.41 (2026-10-09)
- Pastille ronde -> icone SVG inline reprise de l'icone Flaticon "lister" choisie par l'utilisateur (3 cases a la couleur de l'etat + 3 traits pilule blancs, 1re case cochee, croix si exclu) dans un carre sombre 36px, couleur = etat, coche tracee par <animate> SMIL (pas de CSS injecte). Icones Flaticon proposees par l'utilisateur ecartees (GIF non recolorable, attribution, chargement externe ; site bloque Playwright). Redessin seulement si l'etat change (data-state).
- Teste : Playwright accueil ED (capture vert/jaune/rouge OK).

## v6.42 (2026-10-09)
- ⏮/⏭ : 64px -> 42px (police 26 -> 17), bottom 90 -> 64px (barre de progression Odysee a ~54px du bas sur la capture utilisateur), ecart ±130 -> ±90px. Non teste en navigateur.
- Session 2026-10-09 : v6.39 a v6.42 publiees (dernier commit 4b457ce).
- Suite : retours utilisateur attendus sur (1) les icones des vignettes sur anime-sama/animoflix et la turquoise, (2) la bascule YouTube directe sur les videos sans choix de qualite (si un rechargement a encore lieu, le test `direct` = pas d'adresse blob: est faux), (3) le test acceleration materielle Chrome desactivee sur le grand ecran, (4) taille/position de ⏮/⏭ v6.42.

## v6.43 (2026-10-09)
- Console utilisateur : "Refused to connect to legacy:Tun Shi Xing Kong (Swallowed Star)" + 404 sur s4-e243 / s4-e178. Cause : entrees importees d'une vieille sauvegarde (seriesUrl = "legacy:<nom>") ; adresse d'episode renumerotee -> 404 -> relocateEdEpisodeUrl chargeait seriesUrl = "legacy:..." -> refus Tampermonkey. Correctif : edSeriesPageUrl() = recherche ED `?s=<nom hors parentheses>`, 1er `article.bs a[href*="/anime/"]` (verifie a la main : swallowed-star, will-eternal ; will-eternal liste bien epl-num 178). seriesUrl (= cle) non modifie, seule l'adresse d'episode est corrigee et enregistree.
- Page Bitdefender "telechargement bloque" sur mushen-ji-tales-of-herding-gods-e08 : vient d'une pub du site, pas du script (aucune ligne du script ne telecharge d'executable).
- Teste : node --check seulement.

## v6.44 (2026-10-09)
- ⏮/⏭ sous la barre de lecture (demande utilisateur, capture Odysee : barre a ~45px du bas, rangee des commandes centree a ~22px) : bottom 64 -> 6px, 42 -> 32px, police 17 -> 14. Non teste en navigateur (YouTube : rangee de commandes similaire, a verifier).

## v6.45 (2026-10-09)
- Anime-Sama : captures utilisateur, icones absentes ou cachees. Cause verifiee sur anime-sama.to (Playwright, elementFromPoint) : `.anime-badge` / `.scan-badge` du site (z-index 15) en haut a gauche recouvrent notre icone (z-index 5) sur les cartes anime-card-premium, scan-card-premium et carteHistorique ; seules les catalog-card (sans etiquette) la montraient. Correctif : sur anime-sama, icone en bas a droite, z-index 16. Verifie sur 9 cartes de chaque type : visible, ne touche pas "Fiche" (bas gauche). Autres sites inchanges.

## v6.46 (2026-10-09)
- Meme correctif sur animoflix (capture utilisateur : icone sous l'etiquette ANIME ; balisage identique a anime-sama). Verifie Playwright sur animoflix.to : en bas a droite visible sur toutes les cartes a l'ecran (echecs = cartes hors ecran du carrousel). Esprit Donghua reste en haut a gauche.

## v6.47 (2026-10-09)
- Animoflix (capture utilisateur, cartes Red River de "Reprenez votre visionnage") : 2e icone en haut au milieu. Cause : la boucle prend toutes les `a[href] img`, y compris le drapeau `.language-badge-top.badge > img` du meme lien ; quand le nom correspond, icone posee sur le drapeau. Correctif : ignorer les img dans `.badge` ou de largeur < 60px (et retirer une icone deja posee). Parent `.badge` du drapeau verifie sur animoflix.to (Playwright) ; cartes historique non reproduites (generees depuis le compte).

## v6.48 (2026-10-09)
- Etat "Saison finie, en attente" (demande utilisateur) : GM `seasonDone` {cle: dernier ep. connu au marquage}. Bouton pause (violet #b07cff) dans la fenetre de suivi, bascule. `isBehind(key)` = newEpisodes et pas en attente -> compteurs "a rattraper", filtre et nb de la fenetre l'ignorent. Fin de checkForNewEpisodes : latestKnownEpisode > valeur enregistree -> attente retiree (retour turquoise). Limite : anime-sama, une nouvelle saison = autre adresse, pas detectee.
- Icones : 36 -> 24px (svg 20), `badgeSvg(state, px)` + `badgeInfo(state)` en fonctions (pas de const -> pas de TDZ pour la legende). Attente = 3 cases cochees.
- Section "Legende des icones" (2 panneaux), avant Nouveautes.
- Teste Playwright accueil ED (shims GM, progression semee) : 4 etats sur les vignettes a 24px, legende OK, bouton pause -> ligne violette + seasonDone, re-clic -> retire. Retour automatique pas teste en vrai (depend d'un nouvel episode). Note harnais : un clic JS a ete perdu une fois (pub du site ouverte dans un onglet) -> relancer.

## v6.49 (2026-10-09)
- Detection des nouvelles saisons (demande utilisateur), seulement pour les series en attente (seasonDone) : `seasonOf(url)` (fam + n : anime-sama saisonN[-M]/langue, animoflix saison-N dans episodeUrl, myfluneo slug[-N]) ; `findNextSeason(e)` : anime-sama = panneauAnime() de /catalogue/<slug>/ (commentaires /* */ retires, meme langue, hors-series/films ignores) ; animoflix = liens saison-N de la page serie + episode-1 dans la meme langue sur la page de saison ; myfluneo = liens /anime/<base>-N + 1er lien episode-1 de la fiche. `checkNewSeasons()` a la fin de checkForNewEpisodes -> GM `newSeasons` {cle: url, n, label}, attente retiree. isBehind / icones / fenetre de suivi ("Regarder (Saison N)", pas de "Tout vu") en tiennent compte. myfluneo (site ajoute) : verifie seulement depuis myfluneo (pas d'@connect), comme le reste.
- recordEpisodeProgress : animoflix (meme cle) -> annonce effacee quand la saison vue >= annoncee ; anime-sama / myfluneo -> entrees de la meme famille de saison inferieure supprimees de la progression (historique garde), et la nouvelle saison est suivie meme sans case cochee.
- Teste : node (scratchpad t649.js) sur les vraies pages : clevatess s1 -> s2 (AS et AF), one-piece saison11 -> saison12, golden-kamuy -> golden-kamuy-2/saison-2/episode-1, derniere saison -> null. Suppression de l'ancienne saison et affichage pas testes en navigateur. Clevatess (en attente chez l'utilisateur) a deja une S2 sur anime-sama -> devrait passer turquoise a la 1re verif.
- Relecture avant publication : bug corrige - ⏸ sur une serie avec saison annoncee etait annule a chaque verif (saison re-trouvee -> attente retiree). Desormais GM `seasonDismissed` {cle: n} : la saison ignoree n'est plus re-signalee (une saison encore plus recente le sera). newSeasons n'est reecrit dans recordEpisodeProgress que s'il change.
- Finitions demandees (version "parfaite" avant le generique) : liste "Changer de serie", tri et couleur du titre du lecteur passent par isBehind (nouvelle saison = orange) ; anime-sama : saison listee mais episodes.js vide = pas signalee (src entre apostrophes sur le site) ; ⏸ sur une serie dont la saison suivante est ignoree = la repropose ("Saison N ignoree" affiche) ; forgetSeasonState() a la suppression d'une entree.
- Teste en navigateur (Playwright, shims GM, pages reelles) : anime-sama Clevatess s1 en attente -> s2 detectee (compteur, "Regarder (Saison 2)", liste orange) -> ouverture s2 -> s1 retiree ; ⏸ -> ignoree, re-verif sans effet, re-clic -> reproposee ; animoflix Clevatess s1 -> s2 detectee puis annonce effacee a l'ep. 1 de s2 ; myfluneo Golden Kamuy -> golden-kamuy-2 detecte puis s1 retiree ; accueil ED sans erreur du script. Node : t649.js (Clevatess VF -> rien).

## v6.50 (2026-10-09)
- Retour utilisateur : Clevatess reste violet, ne savait pas quelle saison. Verifie : sa ligne = saison 2 (13 ep. ; S1 = 12), pas de S3 sur anime-sama -> violet correct. Fenetre de suivi : saison vue affichee apres le nom (seasonOf, anime-sama / animoflix / myfluneo). Teste Playwright : "Clevatess · Saison 2 (saison finie, en attente)", aucune saison suivante trouvee.
- Bouton flottant ▶ retire (demande utilisateur : "il ne fonctionne pas") : isFloatingButtonEnabled / installFloatingButton / commande de menu Masquer-Afficher supprimes ; reste la commande "Mes animes" du menu Tampermonkey (fenetre + Ajouter ce site). Fenetre testee OK sur fr.wikipedia.org (harnais) ; YouTube / GitHub non testables avec le harnais (CSP bloque l'eval de l'injection) - cause de la panne cote utilisateur a confirmer.
- Puis fenetre "Mes animes" supprimee aussi (demande utilisateur : "ne fonctionne pas non plus", ne pas chercher la cause ; constate au passage : YouTube bloque innerHTML via Trusted Types). relativeDays + openFavoritesPopup supprimes, commande retiree du menu des sites geres. "Ajouter ce site" garde, en commande directe du menu Tampermonkey sur les sites non geres (addCurrentSite sans bouton, alert/confirm seulement). Teste harnais sur myfluneo episode 1 sans customSites : commande presente, fenetre de confirmation correcte (Golden Kamuy, ep. 1, ansembed, suivant trouve).
- Sauvegarde complete : 3e bloc JSON `ed-settings-backup` (excludedSeries, seasonDone, newSeasons, seasonDismissed, introOutro, customSites, youtubeChannelAssociations, youtubeMode, youtubeOverrides, resumePositions, aniLinks + prefs autoNextEnabled, popupAutoOpen, openMode, panelSiteFilter2). Import : reglages d'abord (sites ajoutes ajoutes a SITES -> leurs animes ne sont plus ignores), fusion ou les valeurs locales gagnent, prefs seulement si absentes. cleanBackupValue : types simples, profondeur 4, 5000 cles, chaines <= 2000, pas de schema autre que https, pas de __proto__ ; customSites = noms d'hote valides ; youtubeOverrides = youtube.com uniquement. Teste Playwright : export reel (5 groupes) -> import dans profil vide = 2 series (dont myfluneo) + 5 groupes ; fichier piege : hote invalide, __proto__, javascript:, https://evil.example, data: tous ecartes, pas de pollution de prototype.
- README : section "Ce qu'il fait", vie privee mise a jour (plus de cle API YouTube ; pages publiques lues : sites, recherche YouTube, AniList).
- anime-tracker-generique.user.js supprime (v1.0 jamais testee ; le generique partira de la v6).

## Session outillage (2026-10-09, pas de changement du script)
- Hook global PostToolUse `~/.claude/hooks/userscript-check.ps1` : `node --check` sur tout `*.user.js` edite (silencieux si OK, erreur renvoyee a Claude sinon). v6.50 passe.
- Suite inchangee : tester la v6.50 au quotidien avant de partir sur la version generique.

## v6.51 (2026-10-10) - accessibilite
- Audit skill web-design-guidelines (Vercel) via Gemini + DeepSeek, constats verifies dans le code. Corriges (points 1 a 3) :
  Echap ferme la fenetre du dessus (ep-info / ep-settings / vc-history / ep-tracking, role=dialog aria-modal) ; un seul keydown en capture a la fin de l'init.
  Cases .vc-track : plus de display:none (masquees mais focusables, contour au focus). Faux boutons [data-yt], .ep-summary-line, .ep-fiche-btn : role=button tabindex=0, Entree/Espace = clic.
  aria-label : ed-goto-input, ed-series-select, ep-select, *-fb-body, 4 champs intro/outro. ed-status et ed-toast : role=status aria-live=polite.
- Deja OK (title present) : boutons ☰, ⏮/⏭, ℹ ⏸ ✕, suppression historique.
- Non fait (facultatif) : … au lieu de ..., overscroll-behavior, alt vignette YouTube, :hover, prefers-reduced-motion.
- Piege rencontre : apostrophe de "d'ecran" non echappee par le patch python -> node --check l'a vue.
- node --check OK. PAS teste en navigateur : a verifier (Echap sur chaque fenetre, Tab jusqu'aux cases Suivre, Entree sur une vignette YouTube).

## v6.52 (2026-10-13) - panneau compact (1080p)
- Demande utilisateur (capture 1080p : liste des sites coupee en bas). Lecteur (ed-) et panneau du site (ep-) :
  Fiche de l'anime = bouton ℹ a cote du nom ; Plein ecran | Fermer ; ◀ | N° ep. | Aller | ▶ ; "↻ Nouveaux ep." | Historique ;
  Signaler | Legende en `.vc-pair` (flex-wrap : la section ouverte passe en pleine largeur dessous) ; Verifier MAJ dans Nouveautes
  (newsSectionHtml(open, prefix)) ; Lecture continue / Lecteur auto plus petits ("Lect. continue", nowrap, title explicatif).
- AniSkip : ligne masquee par defaut, case "Afficher l'etat AniSkip" dans Reglages (GM `aniskipShown`, ajoute a BACKUP_PREFS) ;
  version courte "AniSkip ✓ / ✗ / …" + Changer, detail (note + reglages manuels) au survol.
- Teste Playwright sur anime-sama Psyren, fenetre 1920x950 : tout le panneau tient (fin vers 750 px), pas d'erreur du script ;
  case AniSkip -> ligne "AniSkip ✗" (erreur reseau = harnais) + GM enregistre ; Signaler ouvert -> pleine largeur sous Legende ;
  Verifier MAJ dans Nouveautes. Pas teste : AniSkip ✓ reel (harnais sans GM_xmlhttpRequest cross-origin), panneau du site visuellement.
- Suite (retour utilisateur : tailles tres differentes, "Suivre cet anime" enorme) : une seule taille partout (B du lecteur = BTN_STYLE,
  padding 6px, 11px, nowrap + ellipsis ; .vc-track 5px ; summary 6px 8px 11px ; Plein ecran / Ouvrir le lecteur 11px).
  Nouvelles paires : Suivre | Historique, liste des series + ↻ (verifier les nouveaux ep., icone), Reglages | Sources,
  Sauvegarde | Nouveautes, Exporter | Importer, YouTube | Source du site, Configuration | Recharger.
  Libelles raccourcis : Suivre, Sources, Supprimer la serie, Choisir le fichier, Reautoriser le fichier ; Nouveautes sans emoji, "(!)".
- Teste Playwright (anime-sama Psyren, 1920x950) : lecteur avec toutes les sections ouvertes -> tous les boutons / titres a 29 px,
  pas d'erreur du script ; panneau du site (lecteur ferme) : memes paires, rendu OK.
- Nom de la serie 13 -> 16px centre (ℹ en absolu a droite, padding 0 24px), episode 18 -> 17px (lecteur et panneau du site).
  Mesure Playwright : "[AS] Psyren" 91 px / "Episode 1 / 2" 104 px.
- Publie avec la v6.51 (clavier) pour test chez l'utilisateur.
- ERREUR : la 6.53 a ete poussee avec une apostrophe non echappee dans le CHANGELOG (node --check avait echoue mais
  la commande git etait sur une ligne separee, pas chainee par &&). Script casse pour qui a installe la 6.53.

## v6.54 (2026-10-13)
- Correctif de la 6.53 (apostrophe echappee), node --check OK avant le commit. Lecon : toujours chainer check && commit && push.

## v6.55 (2026-10-13)
- Demande utilisateur : Reglages ouvert par defaut (lecteur : toujours a l'ouverture ; panneau du site : sauf si referme, prevOpen.reglages !== false).
  "Afficher l'etat AniSkip" deplace dans Reglages > Plus, en bouton bascule .vc-track (vert si actif). Plus sans retrait (meme largeur que les sections).
- Teste Playwright (anime-sama Psyren) : Reglages ouvert, case dans Plus, tous les elements 98x29 (paires) ou 200x29, pas d'erreur du script.

## v6.56 (2026-10-13) - themes
- Demande utilisateur (apres l'atelier design/atelier.html) : themes Metallique, Fibre de carbone, Verre trempe, Pierre noire, Pierre bleue
  (+ Actuel par defaut). Liste "Theme" dans Reglages > Plus (lecteur et panneau du site), GM `theme` (ajoute a BACKUP_PREFS).
- applyTheme(el) : classes vc-th-host / vc-th-<id> / vc-thm sur le topbar du lecteur et #ep-panel (APRES panel.style.cssText, sinon --vc-tex efface).
  themeCss() dans ensureVcStyles : variables --vc-* par theme + surcharges !important (styles en ligne) ; boutons "background:#03d0fc"
  = accent ; textes color:#03d0fc = --vc-acct (accent texte, rouge clair pour le carbone dont l'accent #b71c1c est illisible en texte).
  themes() est une fonction (pas de const : ensureVcStyles peut tourner avant).
- Photos : themes/metal.jpg (titane brosse), pierre-noire.jpg (ardoise), pierre-bleue.jpg (metall-chernyy), 300x900, tirees du NAS
  (background/). @resource + @grant GM_getResourceURL ; repli sur l'URL raw GitHub. Carbone (motif CSS) et verre (backdrop-filter) sans image.
  Pierre bleue : cartes des sites en noir 60 % et voile 60 % (demande utilisateur, lisibilite).
- Les couleurs d'etat (a rattraper orange, vert, violet) ne changent pas. Fenetres (fiche, historique, configuration) pas themees.
- Teste Playwright (anime-sama Psyren, shim GM_getResourceURL avec les vraies images) : 6 themes sur le lecteur, panneau du site
  en pierre bleue, pas d'erreur du script. Pas teste : vrai @resource Tampermonkey (necessite le push des images), CSP d'autres sites.

## v6.57 (2026-10-13) - retours de recette (tests/recette.html)
- Recette utilisateur v6.51-v6.56 : tout OK (clavier, panneau, themes, non-regression), remarques d'ergonomie -> 9 points :
  nom sur 2 lignes (-webkit-line-clamp:2) ; "ℹ Fiche" sur la ligne de l'episode ; version du titre cliquable (versionButtonHtml,
  classe .vc-ver exclue des surcharges de theme) -> openScriptUpdatePage ; "↻ Verifier les nouveaux episodes" pleine ligne ;
  Reglages = .vc-trio (Fin intro | Debut outro | Plus, Plus ouvert en pleine largeur) ; Plus en groupes (groupLabel : Intro / outro,
  Affichage, Page) ; ✕ sur Nouveautes (GM newsHiddenFor = version, section non rendue) ; themes : texte teinte par theme + gras +
  text-shadow ; applyScale (zoom = innerHeight/1050 borne 1..1,6, max-height divise par le zoom, resize).
- Piege : .vc-th-host>*{flex-shrink:0} sinon les boutons en enfant direct du panneau s'ecrasent quand le contenu depasse.
- Teste Playwright (anime-sama Psyren) : lecteur et panneau du site, Actuel / Metallique / Pierre noire, Plus ouvert, nom long sur 2 lignes,
  ✕ Nouveautes (disparait, GM ecrit), 2560x1310 -> zoom 1,25 et panneau dans l'ecran. Pas teste : 4K reel, zoom Windows.
- tests/recette.html : test "Echap une fenetre a la fois" retire (impossible d'ouvrir 2 fenetres), section 5 (v6.57) ajoutee.

## v6.58 (2026-10-13) - lisibilite (design/lisibilite.html, 12 pistes retenues)
- Mesures (scratchpad contrast.py) : textures 7,4-10,8:1 (gene = grain fin, pas contraste), verre 2,6-3,0:1 (echec), orange/vert 1,5:1.
- themeCss() reecrit : regles communes a .vc-th-host (Actuel compris) : Segoe UI 12 px 600 ; summary = titre niveau 3 (sans fond,
  filet, couleur dim / accent ouvert) ; boutons et .vc-track height 29 px ; champs #101216/#ececec ; cibles >= 24 px (.vc-ver,
  .vc-news-x, liens de sites, Fiche) ; focus = contour blanc + halo sombre ; Actuel : texte cyan adouci #5fd3ec.
  Themes : bline transparent (plus de liseres), plaques .95, acct desature, dim, card opaque ; verre fume .62 +
  prefers-reduced-transparency ; textures regenerees floutees (1,3 px) et contraste .72 (8-29 Ko).
- Cartes des sites : "N suivis" + pastille icone+mot (● N a rattraper orange / ✓ a jour gris-bleu).
- Panneau discret (GM panelAutoHide, BACKUP_PREFS) : #ed-topbar.vc-faded apres 4 s, reveil par mousemove du calque ou
  message 'activity' de l'iframe ; :hover / :focus-within le garde visible.
- PIEGE (aussi present en 6.57, corrige ici) : la regle generale `button:not(...):not(.vc-ver)` etait plus specifique que celle
  du bouton principal -> Plein ecran perdait l'accent dans les themes. Regle primaire = `button[style*=...][style]:not(.vc-ver)`.
- Teste Playwright (anime-sama Psyren, 1920x950) : 6 themes, tous les boutons/titres a 29 px, Plein ecran en accent, panneau
  sans defilement, panneau discret (vc-faded apres 4,4 s), panneau du site. Pas teste : reveil reel via l'iframe sibnet.
- Campagne de recette avant production (2026-10-13, toujours v6.58, non poussee avant) :
  * Fonctionnel multi-sites (harnais Playwright, theme Pierre noire) : anime-sama episode + accueil, esprit-donghua, animoflix, odysee
    -> panneaux construits, theme applique, tout a 29 px, aucune erreur du script ; fr.wikipedia : rien d'injecte. Erreurs vues =
    celles des sites (aclib d'anime-sama ; "Unexpected token '<'" d'esprit-donghua, presente aussi sans le script).
  * Ecrans 1366x657 / 1920x950 / 2560x1310 / 3840x1990 : BUG corrige - en zoom le bas du panneau sortait de l'ecran (max-height =
    100vh / z - off, et non (100vh - off) / z). 1366x768 : le panneau defile meme a l'etat par defaut (limite connue).
  * Clavier : Echap ferme fiche, historique, configuration sans fermer le lecteur ; focus atteint les bascules.
  * Accessibilite axe-core 4.10 (WCAG 2.2 AA) sur Actuel / Pierre bleue / Verre : nested-interactive (✕ dans le summary,
    regression 6.57) -> ✕ sortie du summary (.vc-news-wrap) ; target-size -> ✕ 24x24. Resultat final : 0 violation.
  * Donnees : export contient theme / panelAutoHide / aniskipShown ; import piege (XSS dans theme, types faux) : rien execute,
    mais les types n'etaient pas verifies ("oui" texte activait le panneau discret) -> validImportedPref (booleens stricts,
    theme connu, openMode connu) et lecture stricte panelAutoHide === true. Rejoue : 4 valeurs rejetees, progression importee.
  * Performance (rAF 4 s, longtask) : 120 img/s, 0 tache longue sur Actuel, Verre, Pierre bleue (video du harnais a 2 % :
    charge reelle du flou en lecture non mesuree).
  * Revue de code : diff limite a l'interface (aucune ligne de lecture/suivi modifiee hors balisage) ; 86 identifiants interroges
    tous presents ; un seul ecouteur global ajoute (resize, une fois). Revue deleguee (DeepSeek, Gemini) indisponible.
  * Non teste : Firefox / Violentmonkey (zoom CSS FF >= 126, :has FF >= 121), vrai @resource Tampermonkey avant push, lecture
    continue et saut d'intro en vrai (code non modifie), licences des textures metal et pierre-bleue (origine inconnue).
- POUSSEE le 2026-10-13 (c2d2b8d) : script 6.58 + textures adoucies servis par GitHub (verifie).

## Suite (point de reprise)
- Utilisateur : installer la 6.58, verifier textures (Metallique / Pierres floutees, pas unies) et panneau discret sur vraie video,
  puis tests/recette.html parties 5 et 6 (copier le rapport dans le terminal).
- v6.59 prevue : menu "Personnaliser" (fond, couleur d'accent avec pipette, police parmi 6-7 polices Windows) ; en attente :
  livrer Cinzel avec le script ou non (question posee, pas de reponse).
- A trancher : licences des textures metal.jpg et pierre-bleue.jpg (origine inconnue, publiques sur GitHub) ; 1366x768 defile.
- design/ (atelier, lisibilite, planches, aperçus, qa) reste local (.gitignore) : images personnelles du NAS.

## v6.59 (2026-10-15, non poussee)
- Vignettes : cadre de couleur 5 px + halo (calque .ep-thumb-frame dans l'hote de l'icone) en plus de l'icone, agrandie 24 -> 28 px.
  Choisi apres comparaison sur la vraie page (design/qa/vignettes-A-cadre / B-filtre / C-estomper.png) : le voile colore
  denaturait les affiches (jaune = sepia, cyan invisible sur affiche bleue).
- Option "Estomper les series suivies" (panneau du site seulement, GM dimTracked) : classe vc-dim-tracked sur <html>,
  img[data-vc-st] grisee .35, nette au survol ; le cadre (calque separe) reste net.
- Reglages > Plus > Affichage > Personnaliser (les deux panneaux) : accent (input color natif, pipette incluse ; variables
  --vc-acc/--vc-acct/--vc-onacc en ligne sur l'hote + classe vc-cacc pour Actuel ; accent texte eclairci jusqu'a 4,5:1),
  police (6 polices Windows, --vc-font), Titres en Cinzel (summary + .vc-grp seulement, choix utilisateur), Reinitialiser
  (accent / police / Cinzel, garde le theme). Prefs accentColor, fontFamily, titleCinzel, dimTracked dans BACKUP_PREFS +
  validImportedPref (hex strict, police connue, booleens).
- Cinzel : themes/cinzel.woff2 (15 Ko, latin, Google Fonts) + OFL-Cinzel.txt, @resource vcCinzel, repli URL brute.
- Teste Playwright (esprit-donghua accueil, 1920x950, theme Pierre noire, accent #ff8800, Georgia, Cinzel) : cadres aux
  bonnes couleurs (ici / attente / ailleurs / exclu), estompage, Cinzel chargee (document.fonts.check), accent sur titres,
  aucune erreur du script. Captures design/qa/v659-*.png.
- Pas teste : panneau du lecteur (ed-) en vrai (meme code), import d'une sauvegarde avec les nouvelles prefs, vrai @resource
  Tampermonkey pour la police (CSP font-src d'un site pourrait la bloquer -> repli police du texte), anime-sama / animoflix
  (cadre dans l'hote de l'icone, en bas a droite).
- POUSSEE le 2026-10-15 (0baa01a) : script 6.59 + cinzel.woff2 + OFL servis par GitHub.
- Retour utilisateur 2026-10-15 : 6.59 installee, cadre des vignettes valide ("parfait"). Reste a confirmer : Estomper, Personnaliser.
- Retour utilisateur 2026-10-15 : option Estomper validee. Reste : Personnaliser.

## v6.60 (2026-10-15, non poussee)
- Retour utilisateur 6.59 : l'accent "ne marchait pas" (il ne colorait que les titres de sections : trop discret).
  Demandes : renommer Accent -> Couleur, bouton Appliquer, couleur sur le cadre du panneau ou element au choix.
- Couleur : input color + bouton Appliquer (plus d'application en direct) ; liste "Appliquer a" (GM accentTarget) :
  cadre du panneau (defaut, outline 2px), titres des sections, cases cochees, tout. Classes vc-ct-cadre / -titres / -cases.
- PIEGE corrige avant livraison : la couleur ecrivait --vc-acc / --vc-acct (variables des themes) -> avec un theme, "Cadre"
  recolorait aussi les titres. Variables dediees --vc-cc / --vc-cct / --vc-ccon.
- Reinitialiser remet aussi accentTarget = cadre. accentTarget dans BACKUP_PREFS + validImportedPref.
- Teste Playwright (esprit-donghua, Pierre noire) : rien ne change avant Appliquer ; cadre seul / cases seules / tout ;
  Reinitialiser ; aucune erreur du script. Capture design/qa/v660-cadre.png. Pas teste : panneau du lecteur (meme code).
- POUSSEE le 2026-10-15 (bd25e34).

## v6.61 (2026-10-15, non poussee)
- Demande : acces rapide au synopsis avant de lancer une serie, sur tous les sites.
- Bouton "ℹ Fiche" (.ep-thumb-info) sur chaque vignette (addThumbInfoButton, appele dans refreshThumbnailBadges) :
  ouvre openSeriesInfo par-dessus la page ({ site, seriesUrl: lien, seriesName: thumbSeriesName(titre), pageUrl }).
  Bas droite (Esprit Donghua : "Ep N" en bas a gauche), bas gauche sur Animoflix (icone de suivi en bas a droite).
  Exclus : Anime-Sama (son .ep-fiche-btn ouvre maintenant la fiche sur place), liens vers l'accueil (logo).
- Fiche : lien "Page de l'anime" si pageUrl ; ficheCache par cle (reaffichage immediat) ; resolveAniLink(key, info, noSave) :
  serie non suivie -> correspondance AniList en memoire (aniLinkMemo), pas dans aniLinks / la sauvegarde.
- Teste Playwright avec vrai reseau (GM_xmlhttpRequest via exposeFunction) sur esprit-donghua : 78 boutons, fiche de
  Xian Ni (Renegade Immortal) chargee sans quitter la page, Echap ferme, reouverture 16 ms, aniLinks non ecrit, logo exclu.
  Synopsis en anglais (AniList) pour une vignette d'episode : attendu. Captures design/qa/v661-*.png.
- Pas teste : Anime-Sama et Animoflix en vrai, sites ajoutes.
- POUSSEE le 2026-10-15.

## v6.62 (2026-10-15, non poussee)
- Retour 6.61 : fiche "Aucun synopsis trouve" sur Esprit Donghua (ex. Daqian Xiaozhen).
- Causes : (1) la vignette mene a un episode, sans synopsis ; il est sur /anime/<slug>/ (itemprop=description).
  (2) Daqian Town absent d'AniList ; Wanmei Shijie y est mais sans id MAL (anilistDetails exigeait idMal).
  (3) PIEGE owl.carousel : les vignettes clonees gardent le bouton mais pas l'ecouteur -> le clic ouvrait la page.
- siteSynopsis : si rien sur la page, suit le lien /anime/<slug>/ dont le slug prefixe celui de l'episode.
- anilistDetails({ id } | { idMal }) ; anilistFindId(nom) : nom romanise puis anglais (l'anglais "Perfect World" donnait
  un special d'1 episode). Serie suivie : meme anime qu'AniSkip ; non suivie : anilistFindId direct, rien d'enregistre
  (aniLinkMemo / noSave de la 6.61 supprimes, devenus inutiles).
- Bouton Fiche : clic delegue sur document (capture), data-vc-name sur le bouton -> marche sur les clones.
- Teste (vrai reseau) : Daqian Town (synopsis FR, pas d'AniList), Wanmei Shijie (26 ep, FR), Xian Ni (FR + AniList),
  clic sur un clone du carrousel : reste sur la page ; aniLinks non ecrit ; aucune erreur du script.
- POUSSEE le 2026-10-15.
- Retour utilisateur 2026-10-15 : 6.62 installee, synopsis des fiches OK sur Esprit Donghua.

## v6.63 (2026-10-16) : vignette "Pas aime"
- GM `dislikedSeries` { nom normalise (nameVariants[0]) : nom affiche }, dans BACKUP_SETTINGS. Par nom : marche pour une serie jamais suivie.
- Bouton "👎 Pas aime" / "Retirer" dans la Fiche (`openSeriesInfo`, donc depuis le bouton ℹ des vignettes) -> `refreshThumbnailBadges`.
- Etat `naime` : orange #ff851b, 3 croix, rang 4 (passe devant suivi/exclu). Ajoute a la legende.
- Teste : `node --check` seulement. PAS teste sur les sites.
- POUSSEE le 2026-10-16 (d0fba68).
- Retour utilisateur 2026-10-16 : bouton Pas aime OK sur Esprit Donghua, vignettes OK sur Anime-Sama. Animoflix et myfluneo OK aussi (meme jour).

## v6.64 (2026-10-16) : bouton "Deja vu"
- `NAME_MARKS` generalise la marque par nom de la 6.63 : naime (`dislikedSeries`) + vu (`seenSeries`, dans BACKUP_SETTINGS).
- Fiche : un bouton par marque (classe `.ep-info-mark`), bascule + "Retirer ...".
- Etat `vu` : gris #c0c0c0, 3 coches, rang 0 (pose seulement si aucun etat de suivi) ; naime passe toujours devant.
- Teste (Playwright, accueil Esprit Donghua, shim GM sur localStorage, Chromium 1208) : 14/14 - naime 6.63 conserve, suivie+vu reste ici,
  vu/naime/retraits et libelles, cadre retire, aucune erreur. wp-emoji d'ED remplace le pouce par <img alt> (normal).
  PAS teste : export/import de seenSeries, autres sites, vrai Tampermonkey.
- POUSSEE le 2026-10-16.

## 2026-10-16 : Opera - boutons du panneau morts (pas un bug du script)
- Symptome (Opera 136 + Tampermonkey, meme en prive) : Importer, Exporter, Historique, fenetre de suivi, Fiche ne reagissent pas ;
  les <details> (sections) et les icones des vignettes (MutationObserver) marchent. Aucune erreur du script.
- Console Opera : un seul #ep-panel / #ep-history-btn, getEventListeners = {} ; btn.click() ne fait rien ; GM_info absent cote page
  (script bien isole). => les addEventListener du script ne sont pas enregistres sous Tampermonkey/Opera.
- Moteur Opera 136 SANS Tampermonkey (Playwright, executablePath opera.exe, test664.js) : 14/14 OK, clics OK.
- Pistes cote Opera : mode developpeur / "Autoriser les scripts utilisateur" de Tampermonkey (opera://extensions), MAJ Opera 137 en attente.
- Test utilisateur (mini-script Tampermonkey Opera) : addEventListener KO (element ET document), onclick OK.

## v6.65 (2026-10-16) : repli Opera pour addEventListener
- Debut de l'IIFE : `fixBrokenAddEventListener` pose un clic sur un span et appelle click() ; s'il ne part pas,
  EventTarget.prototype.addEventListener/removeEventListener -> liste par cible+type branchee sur la propriete on<type>
  (garde l'ancien on<type>, gere once ; types sans on<type> -> natif). Force aussi window/document. Warn console si actif.
- Limite (commentaire ponytail) : un site qui reecrit on<type> apres coup ecrase nos ecouteurs ; capture ignoree (bulle).
- Teste (Playwright Chromium 1208, accueil ED) : normal 17/17 ; addEventListener casse simule 17/17 (Fiche, Deja vu/Pas aime,
  Historique, fenetre de suivi, Importer -> input file). 6.64 dans la meme simulation : ECHEC (clic Fiche suit le lien).
- PAS teste : le vrai Opera + Tampermonkey (a confirmer par l'utilisateur apres MAJ).
- Autres navigateurs (meme test, script injecte sans gestionnaire) : Edge 17/17, Brave 17/17, Firefox (Playwright 1553) 17/17,
  WebKit 26.6 17/17. Panne simulee : WebKit 17/17 ; Firefox 12/17 = artefact de simulation (la panne posee dans le monde
  de la page fait poser au site son propre Node.prototype.addEventListener ; sous un vrai gestionnaire le script est isole).
- Revue API : showSaveFilePicker/queryPermission detectes (repli telechargement), GM_getResourceURL en try, :has() (FF 121+, Safari 15.4+).
- POUSSEE le 2026-10-16.

## v6.66 (2026-10-16) : panneau memorise, Nouveautes fermees
- GM `panelHidden` (BACKUP_PREFS) : pose a la creation du panneau et par le bouton ☰/✕ ; icone = ✕ panneau ouvert, ☰ masque.
- Nouveautes : `newsSectionHtml` ouvre seulement si l'utilisateur l'avait ouverte (prevOpen) ; le (!) jaune reste tant que non vue.
- Teste (Playwright, accueil ED) : Edge + Firefox 7/7 (etat initial, masque -> recharge -> masque, rouvert -> recharge -> ouvert,
  Nouveautes fermees avec (!)). Test 6.65 sur Edge : normal 17/17, panne simulee 17/17.
- NB : `playwright install firefox webkit` a supprime chromium-1208 (cache Playwright) -> tests Chromium via msedge.exe.
- 6.66 PAS POUSSEE (modifs dans le fichier, non commitees) : attendre le OK de l utilisateur.

## v7.0 (2026-10-16) : equipe de nuit - recette complete avant la version extension
- Equipes (agents) : bugs/erreurs silencieuses, securite, perf, UI/menus, recette Playwright, comparaison concurrents.
  Rapports detailles (non publies) : scratchpad de session `nuit/1-code.md` ... `6-comparaison.md`.
- Corrige :
  - Sauvegarde : `cleanBackupValue` ne rejette plus que javascript:/data:/vbscript:/file:/blob: ("Re:Zero", "Overlord: S4" etaient effaces
    -> marques Pas aime/Deja vu perdues) ; export de TOUTES les entrees (series exclues comprises) ; entree importee sans date n'ecrase
    plus une entree datee ; fichier avec seulement des reglages importable ; `loadProgress` ignore une entree nulle.
  - Securite : `data-key` echappe (tableau intro/outro) ; liens importes sans `"'<>` ni espace ; listener du lecteur (iframe) :
    `event.source === window.parent`. `@match *://*/*` garde (sites ajoutes) : verifie que sur un hote inconnu le script ne pose rien
    dans la page (seulement la commande de menu).
  - Perf : `checkForNewEpisodes` 4 series a la fois (`runLimited`), `.catch` final, `findNextSeason` en asynchrone, intervalle 20 min
    saute en onglet cache ; `setResumePosition` n'ecrit plus si < 10 s d'ecart ; observers fiche/badges ignorent les noeuds du script.
  - UI : accents des libelles, Reglages fermes hors page d'episode (1366x768 : 681 -> sans defilement), Nouveautes = 5 dernieres versions
    + lien historique, message "aucun anime avec ce filtre", "Retirer du suivi" au lieu de "Supprimer", focus dans les fenetres
    (`focusDialog`) rendu a l'ouvrant, Echap ferme la fenetre du dessus puis le lecteur. Code mort du bandeau pollution supprime.
- Tests : recette `run-all.js` (Edge/Firefox/WebKit, 3 sites, lecteur, sauvegarde, imports hostiles, YouTube) : 70 OK, 2 SKIP (plein
  ecran refuse en headless), 1 FAIL YouTube Firefox = alea (2 relances OK). `t70.js` (cibles 7.0) : 6/6 OK sur 7.0, 5/6 FAIL sur 6.66.
- PAS fait (a decider) : refonte de refreshThumbnailBadges (lecture/ecriture separees, cache), cache AniList persistant, regroupement
  des menus (Aide = Legende+Nouveautes+Signaler), raccourcis clavier du lecteur, compte a rebours "Passer l'intro".
- PAS teste : vrai Opera + Tampermonkey, plein ecran reel. POUSSEE le 2026-10-16 (fast-forward de nuit/v7).

## v7.1 (2026-10-16) : ligne Source + bouton Changer, recherche YouTube plus stricte
- Retours utilisateur sur la 7.0 :
  - Blocage (mise en memoire tampon) sur l'ecran 1 seulement, meme en fenetre reduite -> pas la taille du lecteur (reglage de
    taille abandonne). Esprit Donghua et ianimes.eu utilisent la MEME video Odysee (CYT17:8) : a departager (plein ecran sur ianimes,
    script coupe sur ED). Piste : acceleration materielle (etait desactivee chez l'utilisateur).
  - 1er resultat YouTube "VOSTFR" = "The Demon Hunter's Romance" (serie live iQIYI) pour Cang Yuan Tu (The Demon Hunter) ;
    les "The Demon Hunter S2 EP17" etaient aussi proposes.
  - "ST auto FR ne marche pas" : NON reproduit (Edge, OYY0IV3yQe4 : piste en>fr posee, sous-titres FR affiches). Detail demande.
  - Chiffres qui descendent (5, 9) : police Georgia (chiffres elzeviriens, pas de lnum dans la Georgia de Windows). Proposition :
    chiffres pris dans Cambria via @font-face unicode-range. PAS fait, attend le choix.
- Fait :
  - `#ed-source` sous le numero d'episode : hebergeur (bleu) ou "YouTube · chaine · compil." (rouge), `renderSourceLine()`
    appele par applyLoadedEpisode / tryNextPlayer / selectPlayer. Bouton "Changer" -> `showSourceChooser` (remplace
    showYoutubeChooser) : lecteurs du site (`selectPlayer(i)`) ou "Revenir au lecteur du site", Ouvrir sur odysee.com,
    autres sites (`renderElsewhere`, partage avec showSiteError), vignettes YouTube. Volet "Sources" du lecteur supprime
    (celui du panneau hors lecteur garde).
  - YouTube : `ytTitleOk(title, nom, saison)` (nom en mots entiers, "'s" colle au mot ; saison annoncee S2/Season/Saison/S02E/
    "Nom 2 EP" != `seriesSeason(info)` -> ecarte), aussi dans findYoutubeEpisode ; episode unique ecarte si duree hors
    [0,5x ; 1,6x] de la duree connue (aniSkip.duration).
- Teste (Playwright Edge, `t71.js`) : ligne Source "▶ odysee.com", fenetre Sources (en cours, Autres sites, YouTube),
  Cang Yuan Tu ep 17 sans Romance ni S2, 0 erreur console. Recherche rejouee en node : 4 resultats S1, Romance/S2/S3 ecartes.
- PAS teste : vrai Opera + Tampermonkey, bascule YouTube -> "Revenir au lecteur du site" depuis la fenetre, choix d'un lecteur 2.
- Test retour : clic vignette -> ligne rouge "YouTube · YOUKU..." -> Changer -> "Revenir au lecteur du site" -> odysee OK (t71.js).
- ETAT a la sauvegarde : 7.1 PAS COMMITEE NI POUSSEE (modifs dans le fichier). Recette complete run-all.js lancee
  (scratchpad nuit/tests/out/run71.txt ; suites.js pointe maintenant sur #ed-source-btn) : resultat a relire.
- Suite : (1) relire run71.txt puis demander OK pour pousser 7.1 ; (2) chiffres Georgia -> Cambria (attend choix) ;
  (3) detail "ST auto FR ne marche pas" (quelle video, ce qui s'affiche) ; (4) test blocage ecran 1 (ianimes plein ecran /
  ED script coupe) ; (5) panneau hors lecteur : son volet Sources reste a aligner sur "Changer" ; (6) regroupement des menus (point 4).
- Recette 7.1 relancee (2026-10-16) : Edge 35 OK (run71.txt), Firefox + WebKit 48 OK / 0 FAIL / 0 SKIP (run71b.txt). POUSSEE.

## v7.2 (2026-10-16) : refonte du panneau (planche 12 styles, base "Stele de cultivation")
- Demande : idee "griser le reste quand un menu se deroule" -> refonte complete. Planche `design/planche-12-styles.html`
  (12 maquettes par 3 agents : sobre 1-4, xianxia 5-8, agencements 9-12, + / - de chacune). Choix utilisateur : 8, + les 12 en themes.
- Fait :
  - Structure (panneau du site ET lecteur) : 2 cartes `.vc-card` (episode ; suivi) puis `.vc-menus` = tablettes (details de 1er niveau,
    largeur au contenu). Un seul menu ouvert : `<details name>` natif pose par `exclusiveMenus(root, 'vc-ep-menu' | 'vc-ed-menu')`.
    Menu ouvert = carte pleine largeur cerclee d'accent + halo (`--vc-glow`), titre en capitales accent, boutons en accent (rien n'est grise).
  - 12 themes dans `themes()` (stele, inspecteur, linear "Indigo", groupes "Graphite", tonal, parchemin (clair), jade, laque, neon, nuit,
    braise, menthe) ; nouvelles cles : glow, rad, font (police du theme si `fontFamily` jamais choisi), light (`.vc-light` : sans ombre
    de texte, gris inline -> dim), glass (`.vc-glass` : flou). Defaut = stele (anciens themes gardes, "Actuel" -> "Classique (avant 7.2)").
  - Lecteur : max-width 220 -> 236 px (les cartes prenaient la place, "Episode 199 / 487" passait sur 2 lignes).
  - Agencements 9-12 (rail, onglets, tuiles, compact) NON faits : seulement leurs couleurs en themes.
- Teste (Playwright Edge, `t72.js`) : 2 cartes, 6 tablettes, Reglages ouvert par defaut, Sauvegarde ferme Reglages, lecteur idem,
  captures stele/parchemin/laque/jade/neon/braise/actuel, 0 erreur du script.
- Recette complete run-all.js (Edge/Firefox/WebKit) : 73 OK / 0 FAIL / 0 SKIP (run72.txt). PAS teste : vrai Opera + Tampermonkey, themes clairs sur toutes les fenetres (Fiche, Historique...). POUSSEE le 2026-10-16.

## v7.3 (2026-10-16) : chiffres Georgia -> Cambria
- Police Georgia (Personnaliser) : famille composite "VC Georgia" (@font-face : chiffres U+0030-0039 = local Cambria, reste =
  local Georgia) ; applyTheme remplace "Georgia" par "VC Georgia" dans --vc-font. Sans Cambria (hors Windows) : repli Georgia.
- Teste (Edge, `t73.js`) : --vc-font = "VC Georgia", "Episode 199 / 487" en chiffres alignes (capture), 0 erreur.
- Retour utilisateur (Chrome, 7.2) : "seules les couleurs changent" -> la 7.2 ne reprenait que les palettes des maquettes.
- Signature des themes : nouvelles cles brad (arrondi des boutons), main / mainsh (bouton principal), tfont (titres : VC Cinzel
  pour stele/parchemin), css (regles propres, '&' = .vc-thm.vc-th-host.vc-th-<id>). Classes vc-title / vc-serie sur les titres.
- Anciens themes RETIRES (actuel, metal, carbone, verre, pierre-noire, pierre-bleue + @resource des textures) : valeur inconnue
  -> stele (currentThemeId), import d'un ancien theme ignore (validation BACKUP_PREFS). vc-thm toujours pose.
- Police : choix "Police du theme" (cle 'theme', defaut et Reinitialiser) = font du theme, sinon Segoe UI.
- Libelles (voix F de design/planche-libelles.html) : Regarder, Mes series, Nouveaux episodes, Enchainer, Ouverture auto,
  Fin intro ici / Debut outro ici (Avance sur sa ligne : .vc-trio>details 100 %), Avance (ex Plus), Reglages par serie,
  Ne plus suivre, Fichier de sauvegarde, Redonner l'acces, Afficher : a rattraper / tous les sites, Son coupe : clique dans
  la video, accents (Reinitialiser, Video ne se lance pas), icones Fermer / Changer.
- Teste (Edge, `t73b.js`) : 12 themes, 12 options dans le menu, captures assemblees (out/t73_planche.png), 0 erreur.
- Connu : Parchemin, numero d'episode du lecteur reste orange clair (couleur posee en JS, pas en attribut style).
- PAS teste : vrai Chrome/Opera + Tampermonkey.
- Recette complete : 70 OK + 3 FAIL sauvegarde = test qui semait le theme retire 'metal' (import l'ignore, voulu) ; test -> 'jade', groupe sauvegarde relance 24 OK / 0 FAIL. POUSSEE le 2026-10-16.

## v7.4 (2026-10-16) : Parchemin lisible
- Retour utilisateur : tests 7.3 bons. Numero d'episode pale sur Parchemin : getCurrentEpisodeDisplay renvoie
  var(--vc-warn,#ffb300) / var(--vc-ok,#4caf50) (couleur posee en JS -> variables de theme) ; parchemin : warn #9a4a00, ok #2e6b1f.
  Theme clair : numero de version (.vc-ver) et (!) des Nouveautes (#ffd400) fonces.
- Teste (Edge, `t73b.js`) : 12 themes, capture Parchemin lisible, 0 erreur. Recette complete NON relancee (CSS + couleur seulement).
- Retour utilisateur (captures) : "seules les couleurs et la forme des boutons changent" -> il manquait l'AGENCEMENT des maquettes.
- Refonte de la source (demande : "structure entiere, modifs CSS seules pour la suite") :
  - Decoupage : `src/NN-*.js` (20 morceaux aux sections existantes, verifie identique octet pour octet a l'original), `build.js`.
  - CSS sorti du JS : `css/base.css`, `css/agencements/*.css`, `css/themes/*.css`, minifie et injecte par build.js
    (marqueur dans src/14-sections.js). themes() = liste seulement (label, layout, font, acc, light, glass).
  - Nouvelle structure des 2 panneaux (ids inchanges) : .vc-head, .vc-card.vc-ep, .vc-card.vc-follow, .vc-nav (.vc-tab) +
    .vc-pane (src/23-menus.js : menusHtml / bindMenus, un seul ouvert, etat garde par panneau), .vc-foot. Styles en ligne retires.
    Nouveautes / Signaler / Legende renvoient des menuItem ; bouton "Masquer jusqu'a la prochaine version" dans le volet.
  - 4 agencements par attribut data-vc-layout : liste (ordre --o + display:contents), tablettes, onglets (libelle sur l'onglet
    actif seulement), rail (grille 54 px + contenu, panneau 300 px). Reglage "Agencement" (Personnaliser, GM panelLayout,
    sauvegarde + validation a l'import).
  - Corrige : bouton principal sans couleur de theme (regle generique des boutons plus specifique : :where()), Fin intro ici /
    Debut outro ici verts une fois regles (classe .vc-set au lieu d'un style en ligne ecrase).
- Teste : `t74.js` (Edge) 12 themes x 2 panneaux, 6 onglets, Reglages ouvert par defaut, un seul volet ouvert, 0 erreur, planches
  out/t74_ep.png / t74_ed.png. Recette complete run-all.js : 73 OK / 0 FAIL / 0 SKIP (tpanel.js adapte aux onglets).
- PAS teste : vrai Chrome/Opera + Tampermonkey. POUSSEE le 2026-10-16.
- Chrome + Opera (Playwright : canal chrome ; Opera par executable, lib.js operaExe()) : recette run-all.js 47 OK / 0 FAIL /
  1 SKIP (plein ecran Opera refuse en headless) ; t74.js 12 themes x 2 panneaux OK sur les deux, rendu identique a Edge, 0 erreur.
- Simulation "addEventListener casse" (t664 BROKEN=1, imite Opera + Tampermonkey) : 17/17 Edge et Chrome, mais 12/17 sur
  le vrai Opera (5 echecs : boutons Pas aime / Deja vu de la Fiche -> vignette pas mise a jour). DEJA PRESENT en 7.3 (meme 12/17),
  pas une regression 7.4. Opera en mode normal : 17/17. A trancher par un test reel Opera + Tampermonkey.

## Etat au 2026-10-16 (fin de session) : 7.4 POUSSEE
- Fait aujourd'hui : 7.1 -> 7.4 poussees (refonte du panneau, 12 themes en CSS, 4 agencements, libelles voix F, chiffres Cambria,
  source decoupee src/ + css/ + build.js). Planches : design/planche-12-styles.html, design/planche-libelles.html.
- Suite : (1) verifier en vrai Opera + Tampermonkey les boutons Pas aime / Deja vu de la Fiche (simulation 12/17 sur Opera) ;
  (2) retours utilisateur sur les 12 themes / agencements (retouches = fichiers css/ seulement) ; (3) detail "ST auto FR ne marche
  pas" ; (4) blocage video ecran 1 (ianimes plein ecran / ED script coupe) ; (5) fenetres (Fiche, Historique, suivi) pas encore themees.

## 2026-10-18 : v7.5 (liaison extension Chrome SideBar)
- `pushToSidebar()` (src/40-panneau.js), appelée après chaque vérification des nouveaux épisodes : envoie à l'extension
  SideBar (G:/DevProject/SideBar, ID pehcomonbbdeofffncancicelkcbgldi) les séries `isBehind` (nom, épisode, dernier connu,
  site, lien du prochain épisode) et `SITES` (libellé + accueil). Passe par `unsafeWindow.chrome.runtime.sendMessage` :
  n'existe que sur les 4 sites de base (externally_connectable de SideBar) ; sans l'extension, rien n'est envoyé.
- Testé (Chromium Playwright sans fenêtre, SideBar chargée) : script construit injecté sur esprit-donghua.xyz avec GM simulés
  -> SideBar reçoit les 4 sites (progression vide) ; message forgé : liens non https retirés, page non autorisée sans accès.
  Erreur "Unexpected token '<'" vue sur la page = du site (présente sans le script).
- PAS testé : vrai Chrome + Tampermonkey avec une vraie progression.

## 2026-10-18 - v7.6 : séries et historique envoyés à SideBar
`pushToSidebar()` ajoute `series` (suivies, non exclues), `history` (50) et `checkedAt`, en gardant `behind`/`sites`. Build OK (`node build.js`), test Playwright t_vc OK. Non testé avec une vraie progression dans Tampermonkey. Non poussé.

## 2026-10-18 - v7.7 : panneau Continuum dans le panneau SideBar
`isTopFrame` vaut aussi vrai pour la page affichée comme cadre direct de SideBar (`location.ancestorOrigins` = [chrome-extension://<ID SideBar>]) : le panneau Continuum s'y affiche ; les lecteurs (2 ancêtres) restent des cadres. Build OK. Non testé dans Tampermonkey (à valider : le userscript est-il injecté dans un cadre d'une page d'extension ?). Non poussé.

### 2026-10-18 - installateur : textes plus clairs
Etape 2 : repli "Mode developpeur" dans le texte. Etape 3 : "du code au lieu d un bouton -> retour etape 2" + "va sur esprit-donghua.xyz". Exe recompile (csc), apercu --preview verifie, SHA-256 README mis a jour (d3fa6140...). PAS teste : lancement reel complet. Non pousse (le README/exe sont sur GitHub : demander avant).

## 2026-10-19 - sauvegarde avant /clear
Rien de nouveau. Etat : 7.7 + installateur modifies, non pousses (demander avant). Suite : tester 7.6/7.7 dans vrai Chrome + Tampermonkey (progression reelle) ; Opera + Tampermonkey (boutons Fiche) ; fenetres Fiche/Historique a themer. pct 95.

## 2026-10-20 - v7.8
Bouton "Son coupe" cliquable (message unmute vers le lecteur) ; panneau estompe en plein ecran (focus retire, fade force). Build + node --check OK. NON teste en vrai Chrome + Tampermonkey. Pousse avec 7.5-7.7 + installateur.

## 2026-10-21 - installateur : version exe 7.8.0.0
AssemblyVersion 6.17 -> 7.8.0.0, exe recompile (csc), SHA-256 README mis a jour (d303e52d...). Non pousse.

## 2026-10-21 - installateur publie en Release
- Exe 7.8.0.0 (SHA-256 d303e52d...) pousse + Release GitHub `installateur-7.8` (asset `Video-Continuum-Installateur.exe`, sans accent). README : 12 themes/4 agencements, chemin Reglages > Plus > Affichage, lien vers Releases. Pousse (d678891).
- Choix : installateur reste "ouvre les pages, l'utilisateur clique" (version auto = registre+admin, bloquee par l'antivirus). Pas d'installation automatique.
- Suite : un ami teste l'installateur en vrai (premier test complet jamais fait) -> corriger textes/etapes selon son retour. Si exe recompile : nouvelle Release + SHA-256 README. themes/README.md decrit encore seulement les 5 anciens themes (6.56). SideBar non mentionne dans README (volontaire).

## 2026-10-23 - prototype traduction de sous-titres YouTube (traduction/traduire.js)
yt-dlp (sous-titres json3) -> Ollama (blocs de 40, glossaire possible) -> .vtt + .src.txt. Decision : reserve aux videos YouTube dont les sous-titres sont auto-generes / auto-traduits (mauvaise qualite). Test EP 141-160 (R6IJKMx0T9c, 80 repliques, qwen14b-32k) : OK mais 37 min (trop lent en local) et source anglaise deja mauvaise (pas de piste zh/ja d'origine). Suite : tester la vitesse via Groq/DeepSeek ; partir de la piste auto d'origine (pas la tlang) ; surimpression dans le lecteur pas commencee. Non integre au userscript.
Mis de cote (2026-10-23), a tester sur esprit-donghua (seul site dont les videos viennent de YouTube, souvent en anglais seulement). Test de vitesse sur les memes 80 repliques : DeepSeek (ask_deepseek, deepseek-flash) 45 s et bien meilleur que Ollama local (37 min) ; il faut max_output_tokens ~32000 (8192 = reponse vide, le modele "reflechit" d'abord). Groq : 403 reseau. Reste a faire si on reprend : mode `--moteur deepseek` dans traduire.js (cle DEEPSEEK_API_KEY en variable d'environnement, blocs de 60), ignorer les pistes "from X" (traduites par YouTube), glossaire par serie, puis surimpression dans le lecteur. Rien d'integre au userscript.

## 2026-10-30 (nuit, vague 1 verdicts)
- Verdict : CONTINUER. Reste = tests utilisateur (TACHES). Prudence : tout push = MAJ auto chez les utilisateurs. Licences metal.jpg/pierre-bleue.jpg a trancher.
- Details : G:\DevProject\_outils
uit-chef\sorties�6-10-30\VERDICTS.md. Aucune modification de code cette nuit.

## 2026-10-30 (nuit, vague 4 vitrine)
- README : sections Captures/Limites ajoutees (ou README refait pour Rainmeter) ; LICENSE : existante conservee (tous droits reserves), Rainmeter : LICENSE ajoutee (a valider). Rien pousse. Captures reelles a faire avec donnees de demo.

## 2026-10-30 (nuit, vague 6 agence)
- `node build.js` rejoue : le .user.js genere est identique (aucun diff) ; `node --check` OK. Aucun push.
- Relecture securite rapide : pas d'eval/new Function dans src/ ; les 2 listeners `message` filtrent source/origine/prefixe (02-iframe-lecteur.js:265-267, 30-lecteur.js:444-449) ; innerHTML passe par escapeHtml (verifie par echantillon, 23 occurrences non toutes relues).
- Non fait : tests Playwright (hors depot, fenetre navigateur interdite de nuit), recette.html (manuel). Taches "toi" inchangees.
- Hors depot a trier : `.claude/`, `tests/analyse-site.js`, `traduction/` (non commites : outils de travail, a decider).

## 2026-10-30 - v7.9 : « Regarder ensemble »
Nouvelle marque par nom `ensemble` (GM `togetherSeries`, dans BACKUP_SETTINGS) : bouton dans la Fiche, cadre fuchsia #e040fb + pastille sur toutes les vignettes de la série, prioritaire sur les autres états, UNE seule série à la fois (activer efface la précédente). Légende mise à jour. Build + node --check OK. NON testé dans Tampermonkey. Non poussé.

## 2026-10-30 - v7.10.0 : degrade « ensemble » dans le menu
Menu « Mes series » (panneau + overlay) : options des series marquees `ensemble` en degrade violet->jaune (a rattraper) ou violet->gris (a jour) via `togetherOptionBg` (40-panneau.js). Point ouvert : le degrade de fond d une <option> native depend du navigateur.

## 2026-10-30 - v7.10.1 : nouveau degrade
`togetherOptionBg` : a rattraper = linear-gradient(90deg,#882a9b 0%,#f3f70a 70%,#edd953 100%) ; a jour = #882a9b -> gris.

## 2026-10-31 (nuit, vague 3 securite suite - revue seule, code NON modifie)
- Revue des 22 innerHTML de src/ : 1 important (41-suivi.js:199->214 season.label venant d une sauvegarde importee, non echappe), 3 mineurs (05-sites.js:69 numero d episode brut, 32-fiche.js:89 et :583). Diffs proposes dans _outils/nuit-chef/sorties/2026-10-31/SECURITE_SUITE.md section 4.
- Reste : appliquer 4.A (+4.B) dans la prochaine version publiee, apres validation utilisateur.

## 2026-10-31 (rapport du matin)
- Rapport de synthese : _outils/nuit-chef/sorties/2026-10-31/RAPPORT_NUIT.md. Branche nuit/2026-10-31 locale, rien de pousse. Decision attendue : fusion.

## 2026-10-30 - traduction : mode DeepSeek ajouté (traduction/traduire.js)
`--moteur deepseek` (modèle deepseek-flash, blocs de 60, max_tokens 32000, clé dans l'env DEEPSEEK_API_KEY). node --check OK. NON testé : la variable n'était pas définie (lecture du .env d'ai-delegate bloquée par le hook ; l'utilisateur doit faire `setx DEEPSEEK_API_KEY`). Suite : lancer le test sur R6IJKMx0T9c, puis ignorer les pistes "from X", glossaire par série, surimpression dans le lecteur. Dossier traduction/ toujours non commité.

## 2026-10-31 - v7.10.2 : correctif securite publie
Echappement du libelle de saison et du numero d episode (41-suivi.js, 05-sites.js, deja commite en 5479525) ; version montee, encart Nouveautes ajoute, .user.js reconstruit, node --check OK. Pousse (MAJ auto Tampermonkey).

## 2026-11-01 (nuit, vague 6)
- `src/32-fiche.js` : echappement (`escapeHtml`) de `m.nextAiringEpisode.episode` (fiche, "Prochain episode") et de `e.siteTag` (tableau Reglages). Le 3e point (`epText`, 41-suivi) etait deja echappe (l.390). Rebuild `node build.js` + `node --check` OK. Version NON montee (7.10.2), rien pousse. Non teste dans le navigateur.

## 2026-11-01 (matin) - v7.10.3 : correctif echappement fusionne, NON publie
Branche nuit/2026-11-01 fusionnee dans master (avance rapide). @version 7.10.2 -> 7.10.3 + entree CHANGELOG (src/22-nouveautes.js), `node build.js` + `node --check` OK. NON teste dans le navigateur, NON pousse : le push = MAJ auto Tampermonkey chez les utilisateurs, a faire avec accord explicite.

## 2026-11-02 - cache de fiches persistant (NON publie, version non montee)
- `src/32-fiche.js` : `loadFicheCache` / `saveFicheCache` (GM_setValue `ficheCache`, 24 h, 60 fiches max, jamais sans AniList, "prochain episode" recalcule, recharge si l'episode est sorti). Hors BACKUP_SETTINGS (c'est un cache). IndexedDB ecarte : limite a l'origine de chaque site. `node build.js` + `node --check` OK ; logique testee en Node avec un GM_* simule (cache nul, compte a rebours, TTL, plafond). NON teste dans le navigateur, NON pousse (push = MAJ auto Tampermonkey). Issu de la recherche IA (RechercheIA, projet 03).
- Constat : AniSkip est deja integre (src/31-aniskip.js) ; les IA l'ont propose comme nouveaute.

## 2026-11-02 - raccourcis de lecture (NON publie, version non montee)
- Touches (sans modificateur, hors champs de saisie, lecteur ouvert) : N episode suivant (annule le decompte et enchaine), P precedent, S saut (jusqu'a la fin du generique reglee, sinon +85 s), Echap annule le decompte "Episode suivant dans Ns" avant de fermer le lecteur. Rien ne bloque aux extremites (message d'etat, pas d'alert).
- `src/30-lecteur.js` : `playerShortcut(k)` ; message `key` recu de l'iframe. `src/02-iframe-lecteur.js` : relais keydown (N/P/S/Echap) vers le calque (le focus reste souvent dans le lecteur, ou la page ne voit pas le clavier) + message `skip`. `src/41-suivi.js` : branche clavier de la page. Infobulles des boutons ⏮ ⏭ mises a jour.
- Constat : le decompte avant l'episode suivant existait deja (showNextToast, annulable) ; ce qui manquait : le clavier. `node build.js` + `node --check` OK ; NON teste dans le navigateur, NON pousse (push = MAJ auto Tampermonkey).

## 2026-11-02 - test navigateur du cache de fiches et des raccourcis (Playwright, Chromium sans fenetre, shim GM_*)
- Page Ten Thousand Worlds s2-e149, .user.js v6 reconstruit. 12/12 OK : lecteur ouvert ; fiche affichee et mise en cache (ficheCache) ; 2e ouverture sans nouvel appel AniList ; cache conserve apres rechargement de la page (0 appel AniList) ; N (199 -> 200) et P (200 -> 199) ; N ignore dans un champ de saisie et quand la fiche est ouverte ; Echap ferme la fiche d'abord puis le lecteur ; N sans lecteur ouvert = rien.
- Piege du test : le changement d'episode met 3 a 6 s a s'afficher (statut « Chargement… ») : attendre la stabilisation du texte, pas un delai fixe. `#ed-goto-input` est masque (largeur 0) : ne pas s'en servir pour tester le focus.
- NON couvert : la touche S (message `skip` vers l'iframe du lecteur, iframe d'un autre domaine, pas de lecture video en mode sans fenetre) ; le decompte « episode suivant » + Echap ; Tampermonkey reel (Opera/Chrome). Version toujours non montee, rien de pousse.

## 2026-11-02 - v7.11.0 : publiee
- @version 7.10.3 -> 7.11.0 + entree CHANGELOG (src/22-nouveautes.js). Commit 2c9a6d8, pousse sur master (MAJ auto Tampermonkey).
- Contenu : raccourcis de lecture N/P/S/Echap, cache de fiches 24 h (`ficheCache`), sous-titres YouTube traduits via le service local (src/02-iframe-lecteur.js).
- Teste : cache + N/P/Echap (12/12 Playwright, voir entree precedente). `node build.js` + `node --check` OK.
- NON teste : touche S (message `skip` vers l'iframe), decompte « episode suivant » + Echap, sous-titres YouTube, Tampermonkey reel (Opera/Chrome).

## 2026-11-02 - tests partie A (v7.11.0)
- Playwright (_outils/videocontinuum-tests/test-s-decompte.js, 9/9 OK) : S envoie bien `skip` a l'iframe ; decompte « Episode suivant » ; Echap l'annule sans fermer le lecteur ; sans Echap il enchaine.
- Touche S : saut en avant CONFIRME a la main par l'utilisateur (Tampermonkey reel).
- Reste a verifier : N/P/Echap + boutons Fiche sur Opera, sous-titres YouTube (service local).

## 2026-11-02 - sous-titres FR : moteur et service testes (DeepSeek retenu)
- DeepL ecarte : plan API Free non souscriptible, Developer = 1 M caracteres au total sans renouvellement. Decision utilisateur : garder DeepSeek (non compare a d'autres moteurs, qualite jugee bonne sur 100 repliques zh).
- `traduire.js --moteur deepseek --src zh` OK (copie hors depot). `serve.js` OK sur nouvelle video (pUokjG3i9kA, ~7 min) : 202 -> 206 -> 200, 429 a la 3e demande, 500 memorise pour id invalide, 400 pour id mal forme.
- Reste : priorite de `t=` non verifiee ; affichage dans le navigateur (boite de sous-titres, repli YouTube service eteint) a tester par l'utilisateur avec `node serve.js` ; N/P/Echap + boutons Fiche sur Opera.

## 2026-11-02 - v7.12.0 : onglet Sous-titres + onglet Plus
- Onglet Sous-titres (src/33-soustitres.js) : Demarrer (lien `videocontinuum://start` -> traduction/lanceur.ps1, enregistre par traduction/installer-lanceur.ps1 en HKCU) / Arreter (`/stop`), voyant (`/status`), progression bloc N/total + reste, cout du mois (traduction/usage.log, borne haute tarif deepseek-flash heures pleines), demarrage auto si lecteur YouTube + service eteint (`subsAuto`, dans BACKUP_PREFS), bouton Traduire cet episode, message de fin. L'iframe YouTube reessaie toutes les 15 s si le service est eteint.
- Onglet Plus : Sauvegarde / Nouveautes / Signaler / Legende en sections repliables ; badge (!) sur Plus jusqu'a l'ouverture de Nouveautes. Titre du panneau sur une ligne, version dessous (css/base.css).
- Teste (Playwright, _outils/videocontinuum-tests/test-panneau-soustitres.js 9/9 + test-soustitres-yt.js 4/4) : voyant vert/gris, onglets, sections Plus, badge, cout, message sans video YouTube, demarrage auto declenche. NON teste : lancement reel par le lien dans le navigateur, notification de fin, Traduire avec une vraie video, orange/rouge, rendu visuel, Tampermonkey reel.

## 2026-11-02 - v7.13.0 : panneau masque a la lecture
- Le lecteur (iframe) envoie `playstate` (events video playing / pause / ended) ; le panneau (src/30-lecteur.js, `playerPlaying`) se fond a 12 % d'opacite 5 s apres le debut de la lecture, revient au survol / mouvement / pause.
- Teste (Playwright, _outils/videocontinuum-tests/test-panneau-masque.js 4/4) avec message `playstate` simule depuis l'iframe. NON teste : vraie lecture video, Tampermonkey reel.


## Nuit 2026-11-03 - tests reels (Tampermonkey reel, Opera 137 / Chromium 145)
Aucun code du depot modifie. Rapport complet : `_outils/nuit-chef/sorties/2026-11-03/RAPPORT_VC.md` ; tests et captures dans `_outils/videocontinuum-tests/` (hors depot). Version testee : 7.13.0.
- Teste, OK : 5 suites Playwright (38/38) ; vrai Tampermonkey (5.5.1 Chromium, 5.6.6242 Opera) dans des profils de test avec le script 7.13.0 : N/P/S (saut +86 a +88 s sur video Odysee qui joue)/Echap/Fiche, decompte "episode suivant" + Echap, fondu du panneau a 0,12, aucune erreur JS du script ; sous-titres FR sur 2 videos deja traduites (Opera + Chromium), repli YouTube service eteint, relance du service en cours de lecture ; 4 adaptateurs de sites (21 controles, 2 executions identiques) ; protocole `videocontinuum://` depuis l'OS (~2 s).
- Experience T1 : `GM_xmlhttpRequest` envoie `X-VC-Client` sans Origin ni Referer, sans invite, dans Opera et Chromium (`@connect 127.0.0.1` requis). Le `fetch()` de page declenche l'invite LNA et exige CORS. Un service durci par en-tete seul bloque les pages web (13/13 sur copie `serve-durci.js`, 3 navigateurs) : etape 1 du plan faisable sans jeton.
- Defaut confirme (non corrige) : `serve.js:17,24` - une page web arrete le service (`<img src=/stop>`) et lit `/status` (CORS `*`).
- KO : T2.4 Chromium (recherche d'id AniList refaite, 1 cas sur 3) ; demarrage par le lien `videocontinuum://` depuis un navigateur (invite acceptee, lanceur non execute sous Playwright ; aucune invite en Chrome reel pilote) - cause non tranchee.
- Navigateurs reels de l'utilisateur : Chrome (c656) execute 7.12.0, pas 7.13.0 ; script desactive dans Opera et absent dans Chrome 2911.
- Defauts mineurs (visuel, selecteurs, calque pub z-max) : voir RAPPORT_VC.md (e).
- Reste NON teste : plein ecran reel en Tampermonkey reel ; S5 (priorite de `t=`, traduction d'une video courte) ; clic reel sur Demarrer dans le vrai Opera/Chrome ; Opera reel (script desactive) ; Firefox/Violentmonkey ; secours YouTube v6.4/6.5 ; reprise de position v6.14 en TM reel ; installateur C# ; `anime-tracker-generique.user.js`. Cout DeepSeek de la nuit : 0,00 USD. Rien pousse.

## 2026-11-03 - v7.13.1 : service local durci (non pousse)

`traduction/serve.js` : CORS `*` retire, Host exact 127.0.0.1:8787, en-tete `X-VC-Client: 1` obligatoire (pose par `gmRequest` pour ce service, `src/03-reseau.js`), `/stop` en POST, `apiVersion: 1` dans `/status`. Teste a la main (curl) : sans en-tete 403, Host different 403, GET /stop 405, aucun en-tete CORS, POST /stop arrete le service. NON teste : userscript 7.13.1 dans un vrai navigateur avec le service durci (a faire la prochaine nuit, vague 4/5). Basee sur la nuit 2026-11-03 (T1).

## 2026-11-04 - v7.13.2 -> v7.15.0 (local, NON poussee)
- Bouton Demarrer : cause = `installer-lanceur.ps1` enregistrait `pwsh.exe` (alias Store WindowsApps) que le lancement par protocole n'execute pas. Remplace par `powershell.exe` 5.1 ; verifie depuis l'OS (`Start-Process videocontinuum://start`, service pret en 1,7 s). Ajout `traduction/installer-demarrage-auto.ps1` (HKCU Run, `-Retirer` pour annuler ; NON active).
- 7.13.2 : doublon de sous-titres (YouTube + les notres) : le minuteur rechargeait `captions` apres notre unload -> zone `.ytp-caption-window-container` masquee en CSS des que les notres sont actifs.
- Sous-titres : police 800 plus grande, contour noir en cercle de 24 ombres (le `-webkit-text-stroke` faisait des pointes), lisere turquoise 1 px (drop-shadow), interligne 1.5.
- 7.14.0 : boutons prec/suiv 46 px en SVG centres + bouton pause/lecture (messages `pause`/`play` a l'iframe) ; 4 ronds de reperes dans l'onglet Reglages (debut intro cyan, fin intro vert, debut outro orange, fin outro rose, via `refreshIntroOutroButtons`) ; boutons Fin intro / Debut outro reduits (`.vc-mini`) ; anneau RVB (conic-gradient) sur l'onglet Sous-titres, tourne pendant une traduction ; menu Sources (source + Changer + bouton Source principale, icone de source a cote du titre) ; « Chargement tres lent » -> icone + infobulle (`statusHtml`).
- 7.15.0 : curseurs Taille / Hauteur / Contour dans l'onglet Sous-titres (GM `subsSize`, `subsBottom`, `subsStroke`, ajoutes a BACKUP_PREFS, appliques en direct dans l'iframe YouTube) ; drapeau chinois -> FR ; retours de « Traduire cet episode » (`subsMsg` : envoye / deja traduit / occupe 429 / refuse 403 / injoignable).
- Teste (Chromium sans fenetre, shim GM_*, _outils/videocontinuum-tests/test-v714.js + test-soustitres-yt.js 4/4 + test-panneau-soustitres.js) : ronds, anneau, boutons reduits, 3 boutons du lecteur, bascule pause, icone de source, rendu du contour (capture). Les 2 KO de test-panneau-soustitres sont des attentes de test perimees (onglet Sources ajoute, voyant = dernier span).
- NON teste : bouton Demarrer clique dans le vrai navigateur ; curseurs et position (4 % du bas = estimation sur capture) en lecture reelle ; Source principale (n'apparait qu'apres changement de source) ; anneau pendant une vraie traduction ; Tampermonkey reel.
- Note : 7.13.1 est en fait POUSSEE (master = origin/master, @version 7.13.1). Livraison du script par `_outils/copier-code/generer.js` (page a bouton Copier) et non plus par le Bloc-notes.

## 2026-11-04 - v7.15.1 : repere « passage non sous-titre » (local, non commite)
- Constat sur pUokjG3i9kA : aucune replique entre 5:05 et 5:15 ; la piste source (zh, aussi zh-Hant, en, fr) est vide a cet endroit (1349 repliques source = 1349 traduites) : limite de la video, pas de la traduction.
- src/02-iframe-lecteur.js : entre deux repliques separees de plus de 5 s (GAP_MIN), repere « passage non sous-titre » (icone + texte, liseré turquoise), seulement si le service a repondu 200 (traduction complete ; en 206 les blocs manquants ressembleraient a des trous).
- Piege : YouTube impose Trusted Types -> `innerHTML` echoue en silence dans l'iframe (le repere n'apparaissait jamais). Icone construite avec createElementNS.
- Teste (Playwright, _outils/videocontinuum-tests/test-trou.js 6/6) : repere visible a 5:10, masque a 38 s, texte FR normal. NON teste : rendu visuel reel, Tampermonkey reel.
- Piste « combler les trous » (2026-11-04) : sur pUokjG3i9kA la piste zh a 96 trous de plus de 5 s ; les pistes en / fr / zh-Hant ont les memes (l'anglais n'a des repliques que dans 2 trous, 1 chacune) : les pistes ont ete faites sur le meme decoupage. Seule voie connue : transcrire l'audio des trous (Whisper local) puis traduire, ou trouver une autre source plus complete. Decision de l'utilisateur : en reflexion, a reprendre plus tard. Aucun code.
- Essai « autre source plus complete » (2026-11-04) : 4 autres versions de pUokjG3i9kA trouvees sur YouTube (Anime Pulse 70 min, Tencent 74 min et resume 52 min, repost 7LLuo6b48R8). Les 3 premieres n'ont aucune piste (sous-titres incrustes) ; le repost a des pistes IDENTIQUES (1349/1349 repliques, memes textes et temps, memes 96 trous). Rien de plus complet sur YouTube. Pistes restantes : plateformes chinoises (non testees) ou transcription audio (Whisper).
- Recherche web « sous-titre plus complet » pour l'episode 75 (2026-11-04) : episodes = compilation YouTube pUokjG3i9kA (10 episodes egaux de 419 s ; vides aux limites) ; Odysee NTZZE75:9 = mp4 sans piste de texte (hardsub vostfr). Autres versions YouTube : Anime Pulse / Tencent = aucune piste ; Alur Donghua t8-HHl95G9w = resume narre du roman, inutilisable. WeTV (Tencent, yt-dlp liste 10 langues dont en, pas de zh ni fr) : piste en de l'EP75 = 141 repliques, 13 trous > 5 s = 288 s sur 757 s (38 %) : meme profil de trous que la compilation -> beaucoup de « trous » sont probablement des passages sans dialogue. Prochaine etape possible : detection de voix dans les trous (sans transcrire). Rien de code. Pas de recherche IA lancee.

## 2026-11-05 - v7.15.2 : reprise rapide d'une lecture Odysee qui cale (local, non commite)
- Mesure reelle (releve CPU/GPU/RAM/reseau/latence/processus Chrome, PC sain) : le debit video tombe a ~0 Mb/s pendant ~3 min (10:55:50 -> 10:58:56) alors que les latences (box 1-2 ms, CDN Odysee ~30 ms) sont bonnes et sans perte ; le message `lecture bloquee depuis 15 s a 439s` le confirme ; F5 relance tout de suite (debit 33-67 Mb/s) => la requete Range vers player.odycdn.com reste suspendue, une nouvelle requete la debloque. Fichier : H.264 High 8 bits 1080p25 ~10 Mb/s, moov en fin de fichier, PAS de HLS 720p (master.m3u8 renvoie le mp4 original) : on ne peut pas forcer 720p.
- src/02-iframe-lecteur.js : dans la surveillance de blocage (1 s), a 5 s `video.currentTime = video.currentTime` (nouveau seek), a 10 s rechargement de la source en gardant temps et etat lecture (fichier direct seulement, jamais un flux blob:). Au-dela de 15 s : circuit d'avant (rechargement iframe, YouTube).
- Teste : `node build.js` + `node --check` seulement. NON teste en vrai lag : a valider par les releves (journal console `reprise rapide 1/2 a Ns`). Observation utilisateur : parfois F5 ne suffit pas alors que l'episode passe dans un autre navigateur sans script -> piste separee (extension, bloqueur, QUIC/HTTP3, cache), non traitee ici.

## 2026-11-05 - v7.15.3 : rechargement auto du lecteur sur un fichier direct qui cale
- Constat 11:05-11:08 (ep. 131) : les reprises rapides 7.15.2 (seek a 5 s, rechargement de la source a 10 s) se sont bien declenchees (console `reprise rapide 1/2 a 180s`) sans debloquer ; le flux etait ralenti (389 Ko/s au gestionnaire de taches, 1,5-12 Mb/s au releve ; `time_to_start` Odysee 21,7 s puis 102,6 s). Un clic manuel (rechargement complet du lecteur) a relance a 15-20 Mb/s en continu. F5 a deja debloque trois fois.
- src/30-lecteur.js (message `stall` de l'iframe) : la regle v6.39 « fichier direct = jamais de rechargement, YouTube direct » est assouplie : pour un fichier direct SANS repli YouTube, rechargement du lecteur (positionArmed=false, position reprise), 2 essais au plus (`stallRetriedN`, remis a 0 sur `pret`) ; avec repli YouTube : bascule comme avant. Fichier non direct : 1 essai comme avant.
- Teste : build + `node --check`. NON teste en vrai lag.
- Pistes restantes : QUIC/HTTP3 de Chrome (test `chrome://flags/#enable-quic` par l'utilisateur, non fait au 2026-11-05 11:08), boucle de retentatives anime-sama `episodes.js` statut 403 (dizaines de lignes en console), extension odysee-referer / bloqueur de pub (`watchman…/reports/playback` ERR_BLOCKED_BY_CLIENT).

## 2026-11-05 - v7.15.4 : TEST saut d'intro desactive
Piste : les gels apparaissent juste apres le saut a introEnd (log : demarrage a 180s, reprise rapide 1 et 2 sans effet, lecture bloquee). NetLog : aucune requete video pendant 3 a 6 min, cache disque desactive sans effet. Saut coupe dans src/02-iframe-lecteur.js (applyIntroSkipIfNeeded, marque TEST) ; a retirer si les gels persistent. Reste : QUIC non teste, boucle 403 anime-sama.


## 2026-11-05 - v7.16.0 : saut d'intro retarde + TEST prechargement de l'episode suivant
Constat (NetLog, 13:36-13:49) : un fichier Odysee froid chez le CDN (x-77-cache MISS) est livre au compte-gouttes pendant 3 a 5 min (silences 6-23 s, 502, ERR -337) ; deux sauts manuels rapproches pendant cette phase font planter le lecteur ; le cache disque de Chrome et le saut d'intro auto ne sont pas en cause (gel a zero requete apres un saut, F5 relance). Fichier deja chaud (ouvert avant dans Firefox) : 84 % HIT, micro-lags seulement.
Fait : applyIntroSkipIfNeeded attend 4 s de lecture stable (8 s de tampon) puis saute UNE fois (abandon d'attente 90 s) ; le test 'saut coupe' de 7.15.4 est retire. TEST : a 50 % de l'episode, 30-lecteur.js cree une iframe cachee nommee continuum-preload sur l'embed Odysee suivant ; 02-iframe-lecteur.js y clique lecture en muet ; retiree apres 120 s. A mesurer : part de HIT sur l'episode suivant (x-77-cache) avec/sans prechargement. Retirer si inutile ou si 429.


## 2026-11-05 - v7.16.1 : 4 rechargements auto au lieu de 2
NetLog 14:36-14:39 (Chrome sans QUIC) : un seul saut sur un fichier neuf (503 Mo) -> derniere requete Range coupee a 14:37:28 apres 79,7 Mo sur 169 demandes, puis AUCUNE requete jusqu'au F5 de 14:39:48 (rafale immediate, lecture reprise). Gel a zero requete confirme sans cache disque, sans QUIC, sans saut d'intro auto. Cause cote Chrome/lecteur non trouvee ; contournement = recharger comme F5 : 4 essais (30-lecteur.js, stallRetriedN).


## 2026-11-05 - v7.16.2 : position enregistree a chaque saut
Constat : saut manuel a ~3:00, lecture figee, F5 -> reprise a 1:10 (derniere position enregistree par le timeupdate toutes les 5 s). Ajout d'un ecouteur 'seeking' dans 02-iframe-lecteur.js qui poste la position tout de suite (le parent l'enregistre si t >= 30 s).


## 2026-11-05 - v7.16.3 : prechargement DESACTIVE (PRELOAD_ENABLED=false)
NetLog : le prechargement part bien a mi-episode (d5ef0a 14:41, 3dda95 14:48, b5ec49 14:57, ed119c 15:05) mais les lags signales a 14:49 et 15:05 tombent pile a son demarrage ; a 15:05:19 la derniere requete du lecteur visible se termine et plus aucune requete du fichier visible ne part, seul le fichier precharge (lent, MISS) est demande. Hypothese : la 2e video (meme si cachee et muette) prive la premiere de ses requetes ou de sa connexion. Code laisse, desactive par le drapeau.


## 2026-11-05 - v7.16.4 : journal ETAT GEL
Recherche web (TinyFish/Brave/You) : mecanismes connus (cache CDN froid et Range, MP4 moov en fin = allers-retours, tampon Chrome fixe pour gros debits) mais aucun rapport du gel a zero requete. Ajout dans 02-iframe-lecteur.js : a 3 s de blocage, log readyState/networkState/preload/buffered/error. Pistes non testees : extension FastStream (lecteur MSE a requetes paralleles, MP4 pris en charge), rechauffage par GM_xmlhttpRequest (bloque : le CDN exige un Referer odysee.com, ne pas le falsifier). Fichiers Odysee de cette serie : ~450-480 Mo pour ~717 s, soit ~5,2 Mb/s (API resolve : sources.size).



## 2026-11-05 - v7.17.0 : turbo (TURBO_ENABLED)
FastStream (installe par l'utilisateur) charge vite et supporte les sauts ; Firefox lagge aussi sur fichier froid -> pas un probleme de Chrome. Licence FastStream = tous droits reserves, code NON reutilisable : technique reecrite (Range paralleles 6 x 8 Mo, Blob, video.src). Etape 1 seulement : lecture apres telechargement complet (moov en fin = pas de lecture progressive sans mp4box). Abandon -> lecture normale apres 240 s, erreur CORS/taille, etc. Inconnus : CORS de odycdn.com depuis odysee.com, le CDN accepte-t-il 6 connexions. Logs console '(turbo)'.


## 2026-11-05 - v7.17.1 : taille via l'API
Essai 7.17.0 : 'abandon : taille inconnue (HTTP 206)'. Le CDN repond 206 en CORS (OK) mais Content-Range n'est pas expose. Taille lue par claim_search (claim_id dans l'URL du flux).


## 2026-11-05 - v7.17.2 : essais par morceau
Essai 7.17.1 sur episode neuf : 26 Mb/s moyens (5x la lecture normale), mais abandon a 98 % ('TypeError: Failed to fetch', 3 essais epuises sur un morceau) -> lecture normale, fichier alors chaud chez le CDN donc sauts instantanes. 6 essais avec pause croissante, log de chaque echec.


## 2026-11-05 - v7.17.3 : reprise a la position courante
Essai 7.17.2 : epsiode froid 470 Mo termine en 136 s (29 Mb/s), lecture depuis la memoire OK, mais redemarrage au debut : la position etait relevee au DEBUT du turbo (0 s) alors que le lecteur Odysee avait relance la lecture normale pendant le telechargement. Position et etat releves au moment du changement de source. Chunks 10 et 11 : 1 echec 'Failed to fetch' puis OK (les 6 essais servent).


## 2026-11-05 - v7.18.0 : episode suivant telecharge en arriere-plan (PRELOAD_ENABLED=true, nouveau sens)
Essais 7.17.2/7.17.3 : 3 episodes froids en 96-136 s a 29-36 Mb/s, sauts instantanes. Ajout : quand le lecteur poste 'turbo-done' (episode en memoire, bande passante libre), 30-lecteur.js cree l'iframe cachee de l'episode suivant (PRELOAD_FRAME_NAME). Dans cette iframe, runPreloadFrame() lit l'adresse du MP4 (lecture muette puis coupee), telecharge avec turboFetch et garde le Blob (URL blob: valable tant que l'iframe vit). Le lecteur de l'episode suivant demande par BroadcastChannel 'vc-turbo' (turboAsk, 0,6 s) : URL prete -> il l'utilise ; telechargement en cours -> il attend (200 s max) ; pas de reponse -> telechargement normal. L'iframe cachee est retiree 90 s apres le 'ready' de l'episode suivant. Blob inutilisable (erreur video) -> retour au flux d'origine. Refactor : turboFetch/turboAsk/turboKey/runPreloadFrame sont des fonctions declarees en fin de 02-iframe-lecteur.js (pas de const au niveau fichier : TDZ). NON teste : partage du Blob entre iframes (meme origine odysee.com), memoire ~1 Go, chainage N+2.


## 2026-11-05 - v7.18.1 : saut d'intro immediat depuis la memoire
Avec le turbo (blob: en memoire) les sauts sont instantanes : applyIntroSkipIfNeeded saute des que readyState>=3 si currentSrc est un blob:. Attente de lecture stable (8 s d'avance, 4 s) gardee pour la lecture normale (fichier froid : un saut precoce bloquait le lecteur). Correctif au passage : le minuteur d'attente ne declenche plus son saut 'abandon apres 90 s' pendant le telechargement turbo (video en pause voulue, turboBusy).


## 2026-11-05 - v7.18.2 : journal de fluidite (diagnostic)
L'utilisateur a l'impression de moins de fluidite lors de sauts avant/arriere depuis 7.18.0 (prechargement de l'episode suivant) / 7.18.1 (saut d'intro immediat). Mesure systeme : Chrome 2,5 Go, 44 Go de RAM libres, GPU 2 % : pas de manque de memoire. Console non lisible depuis ici. Ajout : '(fluidite)' = duree seeking->seeked de chaque saut, images perdues (getVideoPlaybackQuality) a +5 s, attentes 'waiting' > 150 ms, avec source (memoire/direct) et secondes depuis le turbo (< ~150 s = prechargement probablement en cours). Aucun changement de comportement.


## 2026-11-05 - v7.18.3 : URL du prechargement refaite dans le lecteur
Retour utilisateur : au bout de plusieurs episodes enchaines, il faut de nouveau attendre le chargement complet ; gene de fluidite apres un certain temps (F5 la supprime). Mesure pendant la gene : Chrome 2,9 Go, processus principal 791 Mo (1 episode en memoire, pas de fuite), reseau 0, CPU 6 %. Defaut probable relu dans le code : l'URL blob: d'un episode servi par le prechargement appartient a l'iframe cachee, retiree 90 s apres le 'ready' ; une URL blob: est revoquee avec son document, donc les nouvelles lectures par plages (sauts vers une zone non lue) peuvent echouer. Correctif : fetch(blob:).blob() puis createObjectURL dans le lecteur (donnees partagees, pas de copie). Journal : la console dit si le prechargement etait pret. NON verifie sur l'ecran de l'utilisateur ; cause du « re-attendre » a un certain episode non tranchee (prechargement non pret ? episode non MP4 direct ? : lire les lignes '(turbo suivant)').

## 7.18.4 (2026-11-05) - revue complete
- turbo-done est maintenant envoye aussi apres un abandon du turbo, une erreur de lecture memoire, ou un episode qui n est pas un MP4 direct : la chaine de prechargement ne se coupe plus (hypothese pour "reattendre apres N episodes").
- Prechargement en echec : le lecteur recoit {fail} et telecharge tout de suite, au lieu d attendre 200 s en pause.
- Non corriges (mineurs) : course si le lecteur demande avant que le prechargement connaisse sa cle (double telechargement), pic memoire parts+Blob, preloadedEmbed non retente.

## 7.19.0 (2026-11-06) - chaines YouTube masquables
Demande : la recherche YouTube d'un episode (Ni Tian Zhizun E388/E389) propose de mauvaises sources. Une croix sur chaque resultat du choix de source masque la CHAINE (GM `youtubeBlockedChannels`, globale, id->nom) ; elle est filtree dans searchYoutubeForEpisode et son association a la serie est effacee si c'etait elle. Lien « N chaine(s) masquee(s) - tout reafficher » sous la liste. NON verifie a l'ecran (juste build + syntaxe).

## 7.19.1 (2026-11-06) - masquer = quitter YouTube
Retour utilisateur (E388) : rien ne charge (Odysee) puis bascule automatique sur une video YouTube mauvaise (chaine retenue pour la serie : stall -> switchToYoutube, ou youtubeMode de la serie). Masquer la chaine retenue efface maintenant l'association ET, si une video YouTube est active, appelle leaveYoutubeMode (mode + liens memorises de la serie oublies). Non reproduit chez moi : E388 se lit dans mon Chrome. NON verifie a l'ecran.

## 7.20.0 (2026-11-06) - bouton « Bloquer cette chaine »
Demande utilisateur : la meme video YouTube mauvaise revient. Bouton #ed-yt-block (src/30-lecteur.js, a cote de « Source principale », visible seulement quand ytActive) : blockYoutubeChannel sur l'association de la serie, puis leaveYoutubeMode. Liste globale GM `youtubeBlockedChannels` ; deblocage = lien « tout reafficher » du choix de source. NON verifie a l'ecran.

## 7.21.0 (2026-11-06) - case « bascule automatique YouTube »
GM `ytAutoSwitch` (defaut vrai), case dans showSourceChooser. Decochee : plus de bascule sur video qui cale (30-lecteur, ytReplacement) ni de recherche automatique pour une serie passee sur YouTube (32-fiche, applyLoadedEpisode). Les liens YouTube deja memorises pour un episode precis restent utilises (choix explicites passes). Pas dans BACKUP_PREFS (sauvegarde) : a ajouter si voulu. NON verifie a l'ecran.

## 7.22.0 (2026-11-06) - mesures de qualite pour diagnostic
Contexte : 144p, pause qui saute, baisse de qualite sur E410/E411 (Chrome profil tryne31, Firefox OK). Dans le lecteur Odysee : releve toutes les 5 s + evenements (pause, play, waiting, seeking, ended) de videoWidth x videoHeight, images perdues, tampon, readyState, type de source, POST sur http://127.0.0.1:8788/q avec en-tete X-VC-Client. Recepteur : G:/DevProject/_outils/surveille-extensions/qualite.py (signale resolution < 720p, changement de resolution, « REPRISE AUTO » = play < 3 s apres une pause). Muet si le serveur n'est pas lance (sonde GET /ping toutes les 30 s). Recepteur teste (faux POST) ; script NON verifie dans un vrai lecteur.

## 7.22.1 (2026-11-07) - la pause ne se retire plus
Retour utilisateur : « 5 ou 6 clics plus la barre espace, la pause fait sa vie ». Cause lue dans le code (02-iframe-lecteur.js) : le gestionnaire de clic (capture) appelle tryAutoUnmute(force) tant que la video est muette ; sa garde recoverIfPaused relance play() en remettant muet si une pause survient dans les 350 ms, donc le clic fait pour mettre en pause etait annule, et chaque clic basculait muet/son. Correctif : un vrai clic (geste utilisateur) ne declenche plus cette garde (parametre userGesture). Les appels sans geste (demarrage auto, messages) gardent la garde. NON verifie dans un vrai lecteur ; la barre espace n'est pas geree par le script (Odysee), a recontroler.

## 7.22.2 (2026-11-07) - l'encadre d'erreur se masque quand la video repart
Retour utilisateur : un changement de qualite (menu Odysee) a affiche « Episode indisponible sur Esprit Donghua » puis l'episode a redemarre, mais l'encadre restait a l'ecran alors que la video jouait. Message 'playstate' playing=true : masque l'encadre si data-kind = dead|stall (pas 'sources'). Cause du declenchement de l'encadre (minuteur 25 s sans 'ready', via tryNextPlayer) et du « reset » apres changement de qualite : NON elucidee ; non verifie a l'ecran.

## 7.22.3 (2026-11-07) - plus de faux « episode indisponible »
Le minuteur de 25 s sans signal « ready » (armPlayerReadyTimer) est annule des que la video joue (message playstate) et tryNextPlayer ne fait rien si playerPlaying : un hebergeur lent (Odysee « prepare votre compte ») n'affiche plus l'encadre alors que la lecture a commence. NON verifie a l'ecran.

## 7.23.0 (2026-11-07) - recherche d'episode amelioree
Observe le 2026-11-07 (E411) : le filtre YouTube est correct, mais rien ne guide le choix. Ajouts : duree de reference (lecteur du site, sinon API Odysee resolve par le lien du lecteur) -> badge « duree identique » (±3 %, classe en tete), duree affichee, seuil d'ecart 0,75-1,3 (avant 0,5-1,6) ; titres alternatifs de la serie (span.alter de la page, memes serie) dont le chinois (ytTitleOk par inclusion, requete « <nom> EP n », titres « 第411集 ») ; boutons web Google, DuckDuckGo, Dailymotion, Bilibili (choix de source + encadre d'erreur). Teste : fonctions pures (node, 7 assertions). NON verifie a l'ecran.

## 7.23.1 (2026-11-07) - sauvegarde : donnees ajoutees en 7.19-7.21
Oubli releve pendant l'analyse de fiabilite (regle CLAUDE.md : toute donnee GM utilisateur va dans BACKUP_SETTINGS) : `youtubeBlockedChannels` (objet id de chaine UC... -> nom, filtre a l'import) et `ytAutoSwitch` (booleen) ajoutes a la sauvegarde / restauration. NON verifie par un export/import reel.

## 7.24.0 (2026-11-07) - fiabilite (ANALYSE-FIABILITE.md)
Points traites : #9 garde-fous memoire (mode econome `ecoMemoire`, automatique si deviceMemory <= 4 ; pas de turbo au-dela de 1300 Mo) ; #30 bouton « Copier le diagnostic » (Plus > Diagnostic, version, source, statut, derniere erreur du lecteur, reglages, service de sous-titres) ; #2 erreurs Odysee lues dans le lecteur (« resolve response », « preparer votre compte », fichier non charge) -> message d'aide ; #23 video YouTube indisponible (.ytp-error) -> choix de source ; #17 403/429 retenus 5 min (fetchPageHtml) ; #21 resultats YouTube gardes 24 h (30 recherches max) ; #20 « page YouTube illisible » / « ne repond pas » distingues de « zero resultat » ; #6 echec de l'API Odysee retenu 5 min ; #26 voyant orange « Pas de piste chinoise » ; #27 plafond mensuel du service (VC_PLAFOND_USD, 5 $ par defaut ; 402 au-dela) ; #25 lanceur : serve.log / serve.err.log + uncaughtException ; #12/13/15 `node tests/controle.js` (build, syntaxe, versions, cles GM vs sauvegarde, tests/unit.js, 15 verifications). Teste : tests/unit.js (15 ok). NON verifie a l'ecran : diagnostic, mode econome, detection des erreurs Odysee/YouTube, voyants. Le service en cours d'execution garde l'ancien code jusqu'a un redemarrage.

## 7.24.1 (2026-11-07) - turbo abandonne : lecture relancee
turboRun/giveUp ne relancait la lecture que si elle tournait deja (`wasPlaying`). Turbo met la video en pause ; s'il echoue vite (taille inconnue, fichier trop lourd, reseau) avant que la lecture ait demarre, la video restait en pause, `playbackStarted` jamais vrai : rechargement du watchdog puis `echec` -> faux « Episode indisponible ». Maintenant `video.play()` toujours. NON verifie en vrai. Intro/outro : meme cause suspectee (video jamais lancee) ; a confirmer. Cause de l'echec turbo inconnue : chercher `(turbo) abandon :` dans la console de l'iframe Odysee.

## 7.24.2 (2026-11-07) - clic auto Odysee plus patient
Cause trouvee (reproduite 1 fois sur Chrome neuf, E414) : le clic automatique sur le bouton lecture s'arretait apres 20 x 500 ms = 10 s ; Odysee (profil neuf / bandeau de consentement OneTrust / API lente) affiche son bouton plus tard -> aucune <video>, aucun « ready », minuteur de 25 s -> faux « indisponible » ; un clic manuel relancait tout. Odysee : 120 x 1 s. `ready` masque aussi l'encadre dead/stall. Le turbo ne demarre pas quand Odysee sert du HLS (blob), seulement pour un MP4 odycdn : normal. NON verifie sur ton profil.

## 7.24.3 (2026-11-07) - recherche de remplacement : piste chinoise verifiee
Le traducteur (traduire.js --src zh) echoue (« Aucune piste source ») sur une video sans sous-titres chinois (constat E411, video anglaise). `ytHasZhTrack(id)` lit `captionTracks` dans la page de chaque resultat (hors `translationLanguages`, qui liste des traductions automatiques et pas la langue d'origine) ; badge traduisible / pas de piste chinoise ; ecartees si une autre a la piste ; resultat memorise 24 h avec le cache. +2 tests. Page YouTube illisible -> inconnu (null), video gardee. NON verifie en vrai.

## 7.25.0 (2026-11-08) - plancher de qualite 720p (Odysee)
Demande utilisateur : jamais moins de 720p. Recherche : Odysee utilise hls.js (package.json odysee-frontend : hls.js ^1.6.7, @videojs/react 10 beta, p2p-media-loader-hlsjs), instance inaccessible -> l'ancienne API videojs qualityLevels ne s'applique pas. Solution defensive : hlsKeepHd() filtre la playlist maitresse .m3u8 (variantes RESOLUTION < 720 retirees) via crochets fetch + XMLHttpRequest installes au debut de runInsidePlayerFrame_odysee (installHlsFloor). Intacte si aucune variante >= 720p ; MP4 direct non concerne. Teste : hlsKeepHd (3 assertions, tests/unit.js). VERIFIE en vrai le 2026-11-08 (Chrome profil Default) : console de l'iframe Odysee `(qualite) xhr : qualites < 720p retirees` (c'est XHR, pas fetch) et `video.videoHeight` = 720. Poussee (5bba2d8, avec 7.19 a 7.24 jamais poussees avant). Reste non teste : flux sans qualite >= 720p ou MP4 direct (playlist laissee intacte, par conception). Les erreurs `watchman.na-backend.odysee.com/reports/playback ERR_BLOCKED_BY_CLIENT` sont le bloqueur de pub, sans lien. Message Odysee « Veuillez patienter... preparer votre compte » = doAlertWaitingForSync (odysee-frontend ui/redux/actions/app.ts) : action qui enregistre une preference avant prefsReady ; pas notre script. Limite : le crochet s'installe a document-end (pas document-start) ; si la playlist est deja chargee avant, sans effet.

## 7.25.1 (2026-11-08) - journal du lecteur (diagnostic E466)
E466 (Ni Tian Zhizun) ne demarre pas dans Chrome avec le script, marche dans Firefox. Constat via Chrome MCP : vstate iframe = `paused=false t=349.9 rs=1 src=blob started=true turbo=false` (reprise a la position sauvegardee, jamais de donnees). Ecarte : embed Odysee seul (joue 720p, sauts OK), iframe neutre dans la page (joue, meme plein ecran 4396x1319), filtre 720p (source = MP4 remuxe par Odysee, pas de m3u8), turbo (src blob), saut precoce (reproduit dans l'embed : repart en 3 s). Reste : une action du script dans l'iframe (re-saut du detecteur de gel, 02-iframe-lecteur.js ~l.406 ? tryAutoUnmute / play ?). Ajout : journalVideo() journalise currentTime= / muted= / play() / pause() / load() (prototype du monde page via unsafeWindow, auteur SCRIPT ou odysee) + evenements video ; message 'journal' -> journalLines (30-lecteur.js), ajoute a « Copier le diagnostic » et a l'attribut data-vc-journal de <html>. NON verifie : si les appels d'Odysee sont bien vus (monde isole Tampermonkey) ; aucun changement de comportement.

## 7.26.0 (2026-11-16) - Anime-Sama : nouveau format du site
Cause (constatee sur une page de saison et js/contenu/videos.js) : depuis le 12/11/2026 la page n'a plus de `<script src=episodes.js>` (l'URL repond 403 Cloudflare) ; la liste est dans un `<script data-source="bdd">` : `var epsN = ["lien:109343", ...]`, `epsMeta` (id -> hebergeurs), `epsJeton` (24 h) ; l'adresse reelle vient de `/api/lien.php?j=<jeton>&l=<id>` -> `{u: url}`. extract() renvoyait null -> plus de suivi. Correctif : lecture de la liste inline (episodes.js gardé en repli), hebergeur choisi via epsMeta (ansembed puis sibnet), `resolveAnimeSamaLien` (05-sites.js) resout l'episode courant dans extract et les autres a la demande dans applyLoadedEpisode (32-fiche.js). Teste : tests/unit.js (+4, extract avec faux doc). NON verifie sur le vrai site : l'appel reel a /api/lien.php (jeton lie ou non a la session, Cloudflare), a faire dans Chrome avec Tampermonkey.


## 7.26.1 (2026-11-18) - Anime-Sama : cache des liens et validation de l'hote
Revue de bugs de 7.26.0. (1) sLiensRecus etait indexe par le seul repere lien:N, jamais vide : le calque n'est pas recharge, donc lien:1 d'une autre serie/saison renvoyait l'adresse de la precedente. Cle = jeton + repere. (2) d.u de /api/lien.php est maintenant refuse si le protocole n'est pas https ou si le nom d'hote (URL analysee, pas une recherche dans la chaine) n'est pas ansembed/sibnet. Teste : tests/unit.js +2, vus ECHOUER sans le correctif puis passer. NON verifie sur le vrai site (Tampermonkey). Non corriges (signales) : epsMeta absent = tous les liens ecartes sans message ; crochets de journalVideo sans garde de double installation ; serve.js relance une traduction payante si traduire.js sort en 0 sans .vtt ; TESTS_A_FAIRE.md perime (7.13.1).


## 7.26.2 (2026-11-18) - epsMeta absent et traduction sans fichier
(3) Anime-Sama : psMeta absent ou illisible -> hostText vide -> tous les episodes en lien:N ecartes en silence (mbedSrc null). Maintenant : hebergeur inconnu = dernier recours apres ansembed puis sibnet ; l'hote reel reste controle a la resolution (7.26.1). Test : tests/unit.js +1, vu ECHOUER sans le correctif. (5) 	raduction/serve.js : 	raduire.js qui sortait en code 0 sans ecrire de .vtt faisait supprimer le job, donc la requete suivante relancait (et payait) une traduction. Maintenant echec memorise 10 min comme les autres. Mesure : faux traduire.js (sort en 0 sans fichier), 3 requetes espacees : ancien serve.js = 3 lancements, corrige = 1 (puis 500). Harnais jetable sur le port 18787 (le 8787 est deja occupe sur cette machine par un autre programme), pas dans le depot. NON verifie : vraie traduction DeepSeek, vrai site Anime-Sama.

## 7.26.3 (2026-12-13) - Anime-Sama : nouveau domaine anime-sama.tv
Cause : le site a demenage de anime-sama.to vers anime-sama.tv le 13/12/2026 (.to redirige vers /transfert/) ; le script n'etait @match que sur .to. Format de page inchange (eps, epsJeton, /api/lien.php). Correctif : @match/@connect .tv (+ .to garde), matchesUrl, liens, fiche, accueil ; migration unique (cle GM `asTvMigrated`) des adresses .to -> .tv dans progress, watchHistory et autres stockages (sans ecraser une entree .tv existante).
Teste : node --check, tests/unit.js ok, installation dans le navigateur d'Atelier, panneau + liste d'episodes affiches sur une page de saison .tv. PAS teste : lecture d'un episode, migration sur de vraies donnees.

## 7.27.0 (2026-12-13) - dernier episode memorise, doublons legacy
Constat (analyse des 75 sauvegardes quotidiennes de _telechargements) : 3 series Esprit Donghua (Xian Ni, Tun Shi Xing Kong, Yi Nian Yong Heng) existaient en double, une entree `legacy:<nom>` (import v4, ancien episode) + la vraie ; le menu/popup montrait l'ancien. `latestKnownEpisode` n'etait qu'en memoire : "ep 12/?" jusqu'a la fin de la verification (et indefiniment si elle echoue, ex. series .to avant la 7.26.3). Correctifs : GM `latestKnown` persiste apres chaque verification ; dropLegacyDuplicates() au demarrage. PAS teste en vrai.

## 7.28.0 (2026-12-13) - copies internes automatiques
takeInternalSnapshot() au chargement (1/jour, 7 jours, GM `internalBackups`), restoreInternalBackup() (bouton Plus > Sauvegarde > Copies internes + commande menu ; copie « avant-restauration »). Teste : logique sur donnees factices (voir ci-dessous), build + node --check. PAS teste dans Tampermonkey (prompt/confirm, rechargement).

## 7.29.0 (2026-12-13) - Esprit Donghua : numeros renumerotes, pages disparues
Capture utilisateur (7.28.0 installee) : colonne « dernier » a « ? » pour 7 series ED, et Cang Yuan Tu « 101 / 35 -> 1 nouveau ». Mesure sur le site : (1) Cang Yuan Tu : la page s3-e32 dit episodeNumber=32 et la liste va de 32 a 35, le suivi gardait 101 (ancienne numerotation cumulee) -> numero realigne sur la page (seulement si dernier < vu). (2) 404 : Dan Dao Zhizun e193 (la page serie ne liste plus que jusqu'a e83), Guangyin Zhi Wai e45 (une serie « 2 » existe maintenant), Fanren s5-e21 (recherche vide) : pages disparues du site, non retrouvables -> colonne ✗ avec explication au survol (episodeGone). Ni Tian Zhizun 468/554 et Aoshi 8/9 sont exacts. PAS teste dans Tampermonkey ; extraction de la liste verifiee dans le navigateur d'Atelier sur 2 pages reelles.
