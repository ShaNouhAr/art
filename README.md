# Art

Éditeur de photos web, installable (PWA), qui fonctionne hors ligne. Les retouches, IA comprise, restent dans le navigateur. Les sauvegardes en ligne et les publications sont facultatives et nécessitent une connexion.

![Art sur ordinateur](static/icons/ecran-large.png)

[Suivi des fonctionnalités manquantes ou partielles par rapport à Picsart](PICSART.md)

## Ce que ça fait

- Réglages, 30 filtres et 50 effets (WebGL2)
- Détourage, effacement d'objets, agrandissement jusqu'à ×4, retouche portrait, couleur des cheveux
- Sélection au pinceau ou par forme, effets localisés, découpe libre et création de calques à partir d’une zone
- Mouvement, dispersion, coulures, textures, reflets, bulles de BD, bordures et pinceaux décoratifs
- Correction manuelle des boutons, atténuation des cernes et des rides, couleur des yeux
- Replay avec six recettes intégrées et enregistrement de recettes personnelles sur l’appareil
- Collage, 32 modèles prêts à remplir (réseaux, commerce, événements, vidéo, pratique), texte, 1615 stickers, formes, cadres, dessin, QR codes
- Animation des photos, textes et stickers, exportée en GIF ou en vidéo MP4
- Anonymisation : visages repérés automatiquement, puis floutés, pixelisés ou cachés
- Traitement par lot : même style, même format et même filigrane sur plusieurs photos, téléchargées en ZIP
- Style copié d'un projet à l'autre, palette de couleurs tirée d'une photo
- Photo d'identité 35 × 45 mm et planche 10 × 15 cm (conformité officielle non garantie)
- Montage vidéo à plusieurs clips : coupes, transitions, textes et stickers minutés, musique, voix off, export MP4 ou WebM
- Dans le montage : vidéo posée sur une autre, collage de 2 à 4 cases, sous-titres SRT, douze modèles à remplir, fond vert, fond d'une personne retiré ou flouté, visages floutés avec suivi, 19 effets, 16 choix de filtre dont le rendu naturel, coupes calées sur le rythme
- Son : huit musiques et dix bruitages composés par Art, effets de voix, réduction du bruit de fond, export MP3
- Conversions : vidéo vers MP4 ou GIF, image vers SVG, HEIC vers JPG
- PDF : photos vers PDF, PDF vers JPG, fusion, découpage et compression
- Amélioration en un clic, restauration de photos anciennes, couleurs reprises d'une autre photo, sujet accordé à son décor, maquillages, sélection du visage, des vêtements ou du ciel
- Maquettes (t-shirt, mug, affiche, téléphone), calendriers et kit de marque
- Sauvegarde de tous les projets dans un seul fichier, à rouvrir sur un autre appareil
- Fond vert, polices personnelles, caractères décoratifs, un visuel décliné en plusieurs formats
- Calques, masques, modes de fusion, recadrage et perspective
- Export JPEG, PNG ou WebP
- Compte administrateur local, et connexion Google facultative réservée à une liste d'e-mails, le tout réglé dans un panel

## Android

Depuis un navigateur Android, le lien **Installer APK** télécharge Art. L’installation demande une confirmation du système. L’APK ouvre le site dans un navigateur compatible avec les Trusted Web Activities. Le premier accès nécessite une connexion et un compte autorisé. Les projets sont enregistrés dans le profil du navigateur utilisé. Voir [la compilation Android](android/README.md).

## Nouveaux outils

- **Montage** assemble vidéos et photos. Déplace la frise pour choisir l’instant, touche un clip pour le régler, garde le doigt dessus pour le déplacer, touche le bouton entre deux clips pour la transition. Textes et stickers se placent en les glissant sur l’aperçu. Tout est enregistré sur l’appareil, avec une copie des fichiers. L’export calcule chaque image : il peut prendre plus longtemps que la vidéo elle-même.
- **Diaporama** crée un montage depuis des photos ; **Musique → Caler les photos dessus** répartit leur durée sur le morceau.
- **Montage** retire ou floute le fond et les visages avec un modèle local. Le suivi peut manquer un visage de dos, très petit ou très incliné : vérifie la vidéo avant de la partager. L'aperçu peut saccader, l'export est calculé image par image.
- **Convertir → MOV vers MP4** et **MKV vers MP4** recopient l'image et le son sans perte quand un MP4 les accepte (H.264, HEVC, AAC, AC-3…), sinon ils les recodent. ProRes et le son DTS ne passent pas dans un navigateur. **Vidéo vers MP4**, pour les autres formats, dépend de ce que le navigateur sait lire.
- **Sélection → Ciel** se fie à la couleur : un mur clair en haut de l'image peut être pris pour du ciel.
- **Sauvegarde** (menu Créer ou rubrique Drive) produit un fichier `.art`. L'ouvrir n'efface rien ; si un projet existe déjà, la version la plus récente est gardée.
- **Vidéo** ouvre un clip local. Règle le début et la fin, le format centré, le miroir, la vitesse, le son, les couleurs et le titre. Les fichiers SRT ou VTT importés sont incrustés dans la vidéo. L’export en temps réel produit un MP4 ou un WebM selon le navigateur. Garde la page visible jusqu’à la fin. Ce réglage rapide n’est pas sauvegardé : utilise **Montage** pour y revenir. **Extraire la photo** ouvre l’image affichée dans l’éditeur.
- **Outils → Étendre IA** prolonge les bords sur un calque séparé avec MI-GAN. Fonctionne surtout sur les textures et paysages. Prévisualise avant de valider.
- **Outils → Séparer** détache le sujet principal et reconstitue le fond sur une photo sans masque. Les zones cachées sont estimées, en particulier derrière les grands sujets.
- **Exporter → Poids maximal** cherche la meilleure qualité JPEG ou WebP sous la limite en Ko, en conservant les dimensions choisies.

- **Montage → Pistes** ajoute jusqu'à cinq pistes de clips, chacune avec son départ, sa place, son opacité et son volume.
- **Vidéo pro** (15 métiers) et **Format créateur** (8 formats) composent un montage à partir de tes clips et de tes textes. Un champ vide n'apparaît pas, aucun avis n'est inventé.
- **Pub avec personnage** anime un présentateur dessiné autour de ton produit. **Studio marketing** prépare un calendrier de publications : visuels, textes à relire, tableur et agenda dans un ZIP.
- **Outils → Zone active** limite réglages, filtres, effets et retouches aux cheveux, au visage, aux vêtements, au ciel ou à une zone tracée. Un recadrage ou un pivot fige d'abord le résultat.
- **Outils → Morceaux** sépare en calques ce qui est posé sur un fond transparent ou uni, ou ce que tu entoures.
- **Collage libre** place 2 à 20 photos entières selon 14 compositions. **Banque libre** propose 178 photos CC0 et 20 vidéos CC0 ou du domaine public.
- **Club → Campagnes** gère un brief, les candidatures, les livraisons et la validation. Art ne transporte jamais d'argent : le paiement se fait ailleurs et chaque côté le confirme.
- **Administration → Comptes** règle le nom, la taille du coffre, la date de fin, la suspension et l'effacement des données en ligne d'un compte.

## Réutiliser une retouche

Ouvre **Replay** sur une photo retouchée et choisis **Garder**. Donne un nom à la recette. Sur une autre photo, ouvre **Replay**, choisis la recette et touche les étapes à désactiver avant de valider avec **Appliquer**.

Une recette conserve notamment les réglages, filtres, effets et calques ajoutés. Les corrections appliquées directement aux pixels de la photo principale, comme la retouche du visage, ne sont pas transférées. Un masque de découpe sur cette photo déclenche un nouveau détourage automatique.

## Nouveautés accessibles avec le bouton +

- **Atelier de texte** propose 11 types de contenu à partir de phrases prédéfinies. Modifie le résultat, copie-le ou ouvre-le dans un visuel carré. Les noms proposés ne font pas l’objet d’une vérification de disponibilité.
- **Campagne** crée deux compositions pour chaque format (publication, story, carré). Choisis une ou deux langues, puis ouvre un visuel pour en modifier les calques ou exporte les 6 ou 12 images PNG dans un ZIP. Un modèle conserve la marque, le bouton, la palette, les compositions et les langues. La photo et l’offre restent propres à chaque campagne.
- **Recettes** comprend une commande écrite. Essaie « noir et blanc puis recadre en carré puis ajoute un cadre ». Les étapes reconnues restent modifiables. La recette **Amélioration IA** combine débruitage et réglages automatiques sur plusieurs photos.
- **Modèle** propose Reel express, Mini-film et Spot publicitaire. Saisis les titres, puis choisis les médias dans l’ordre souhaité. Dans le montage, touche un clip pour régler **Caméra**, **Lumière** et **Filtre**.

Le test Chromium se lance avec `node test/vague4.cjs texte` sur le serveur de développement. Les autres parcours sont `campagne`, `photo`, `serie`, `ressources`, `camera`, `reel`, `film` et `pub`. Le parcours complémentaire `clip` utilise le fichier de test `test/out/src-a.webm`.

## Parole et traduction

Dans **Montage → Voix off → Voix de synthèse**, saisis un texte français, choisis Jessica ou Pierre et règle le débit. La voix démarre au trait de lecture et l’export s’arrête à la fin du montage.

Dans **Montage → Sous-titres**, **Transcrire** analyse le son des clips et des voix audibles, sans la piste musicale. **Traduire** remplace les phrases en conservant leurs horaires. Enregistre le SRT avant de remplacer des sous-titres à conserver. **Doublage français** ajoute une voix par réplique à partir de sous-titres français ou anglais. Baisse le son original dans **Volumes** si nécessaire. Relis le texte et vérifie le débit sur les répliques courtes.

Dans l’éditeur photo, **Texte → Traduire** traduit le calque entre français et anglais en conservant les sauts de ligne.

Les modèles sont servis à la demande puis exécutés dans le navigateur. Pour une nouvelle installation, les fichiers de cette machine exclus de Git doivent aussi être présents dans `static/models/` avant la compilation. Prévoir environ 77 Mo pour `whisper-base/`, 108 Mo pour chacun des dossiers `opus-mt-fr-en/` et `opus-mt-en-fr/`, 74 Mo pour `voix-fr.onnx` et 275 Mo pour `florence/` ([Florence-2-base-ft](https://huggingface.co/onnx-community/Florence-2-base-ft), fichiers `_quantized`).

## Atelier, vidéo IA et fichiers

Tout est dans le bouton **+**. Les photos et vidéos restent sur l’appareil.

- **Atelier de retouche** enchaîne les outils IA sur deux branches à comparer. Les consignes reprennent une liste de mots, affichée par « aide ». Une session s’exporte en JSON, sans la photo. Dans une équipe du Club, **Coéditer** partage les étapes entre membres.
- **Vidéo IA** restaure, agrandit, efface une zone fixe, applique le style d’un tableau ou suit une consigne sur dix secondes au plus. Le calcul se fait image par image : commence par **Essayer une image**.
- **Texte en vidéo**, **Photo en vidéo**, **Son en vidéo** et **Personnage parlant** fabriquent un clip complet. Aucun décor ni visage n’est inventé, et le personnage est dessiné. Les voix de synthèse sont françaises.
- **Décrire** rédige un prompt français et anglais à partir d’une photo ou d’une vidéo. À relire : le modèle peut se tromper.
- **Objet 3D** transforme le contour d’une photo ou d’un mot en volume fermé, en GLB ou en STL. Le dos est symétrique.
- **PDF → Excel, PowerPoint** reprend les valeurs des feuilles et rend chaque diapositive en image. Les graphiques ne sont pas repris.

Hors du navigateur, `api/art.py` demande Python 3 et `pip install -r api/requirements.txt` :

```sh
python3 api/art.py convertir photo.jpg sortie.png --effet gris --taille 1600
python3 api/art.py http --port 4188   # POST /v1/image, sur 127.0.0.1 seulement
python3 api/art.py mcp                # serveur MCP sur l’entrée et la sortie standard
```

Tests : `node test/vague6.cjs <parcours>` avec `flux`, `flux-styles`, `flux-session`, `depixel`, `visages`, `video-restaure`, `video-agrandit`, `video-efface`, `video-style`, `video-consigne`, `texte`, `photo`, `son`, `avatar`, `decrit`, `decrit-video`, `objet3d` ou `office`, puis `python3 test/interfaces.py`.

## Club Art

Ouvre **+ → Club Art** avec un compte autorisé. Le Club est privé à l’échelle de l’instance. Les membres peuvent choisir un pseudo et publier une image, le rendu d’un projet, un sticker, une recette ou les étapes compatibles d’un Replay. Les liens respectent les droits du destinataire. Une image partagée est aplatie et limitée à 1 920 pixels sur son grand côté. Un remix crée une copie locale. Dans l’éditeur, **Stickers → Ressources du Club** permet d’ajouter une création à un projet existant.

- **Fil** rassemble les abonnements et groupes. **Tendances** classe les publications des sept derniers jours à partir des hashtags, votes et commentaires. **Activité** affiche les nouvelles à l’ouverture ou après actualisation.
- **Groupes** propose des équipes privées, des espaces thématiques et des concours. Le créateur d’une équipe choisit les membres parmi les profils. Dans un concours, chaque membre peut voter une fois par création, sauf pour la sienne. L’organisateur attribue le trophée et clôt les votes.
- **Coffre** conserve une archive privée par compte, jusqu’à 128 Mio. **Sauvegarder** remplace l’archive. **Synchroniser** récupère les données, conserve la version la plus récente de chaque projet ou montage puis envoie la fusion. Une modification concurrente du coffre interrompt l’envoi. Relance la synchronisation pour récupérer la nouvelle version. Les suppressions locales ne se propagent pas. Les Replay locaux sont hors archive.
- L’espace de travail local est commun aux comptes qui utilisent le même profil de navigateur. Sur un appareil partagé, utilise un profil de navigateur par personne. Le serveur stocke les archives et publications sur disque, accessibles à son administrateur.

Le serveur Go et nginx doivent être mis à jour avec le client. Le serveur statique de développement ne fournit pas le Club. Le service utilise une seule instance d’Art Auth et son volume persistant. Prévois de la place pour les archives et les images. Limites de cette version pour les petites instances privées — 100 publications par compte, 6 Mio par envoi de contenu et 2 Mio au total pour le catalogue JSON, hors images et archives. Sauvegarde le volume complet avec sa clé.

Pour le test de bout en bout, compile le client avec `node tools/build.mjs --dev`, puis lance `ART_TEST_CLUB=1 go test -count=1 -run TestClub -v` depuis `auth/` avec Go 1.26 et Chromium. Le test démarre un serveur temporaire local et ne contacte aucun compte réel.

## Lancer en local

Il faut Node.js.

```sh
cd tools && npm ci && cd ..
node tools/polices.mjs   # 365 polices, 11 Mo, une seule fois
node tools/banque.mjs    # photos et vidéos libres, une seule fois
node tools/build.mjs --dev
node tools/serve.mjs dev 4173
```

Puis ouvrir http://127.0.0.1:4173. Il n'y a pas de connexion dans ce mode.

## Installer sur ton serveur

Il faut Docker avec Compose.

```sh
git clone https://github.com/ShaNouhAr/art.git && cd art
cp compose.example.yaml compose.yaml
docker compose up -d --build
docker compose logs art-auth
```

Au premier démarrage, un compte administrateur local est créé et son mot de passe aléatoire s'affiche dans ces journaux. Ouvre http://localhost:3033, entre ce mot de passe, puis change-le dans Administration > Compte local.

Mot de passe perdu, ou compte local désactivé par erreur :

```sh
docker compose exec art-auth /art-auth nouveau-mdp
docker compose restart art-auth
```

### Utiliser ton domaine

Dans ces exemples, remplace `art.example.com` par ton domaine.

1. Chez ton fournisseur DNS, crée un enregistrement `A` (et `AAAA` en IPv6) de `art.example.com` vers l'adresse IP publique de ton serveur.
2. Ouvre les ports 80 et 443 vers le serveur.
3. Place un proxy HTTPS devant le port 3033. Avec [Caddy](https://caddyserver.com), installé sur la même machine, le `Caddyfile` suffit et le certificat est automatique :

```
art.example.com {
	reverse_proxy 127.0.0.1:3033 {
		header_up X-Real-IP {remote_host}
	}
}
```

Un autre proxy (nginx, Traefik, Nginx Proxy Manager) convient s'il transmet `Host`, `X-Forwarded-Proto` et `X-Real-IP`. S'il tourne sur une autre machine, change `127.0.0.1` dans `ports` de `compose.yaml`.

Le HTTPS est nécessaire pour installer l'application et l'utiliser hors ligne.

### Activer la connexion Google (facultatif)

Tout se règle dans l'application, connecté en administrateur : Administration > Google. Le panel donne les étapes et l'URI de redirection à copier.

1. Dans [Google Auth Platform](https://console.cloud.google.com/auth/clients), crée un client « Application Web » avec l'URI `https://art.example.com/auth/retour`.
2. Dans Branding, indique la page d'accueil `https://art.example.com/`, la page de confidentialité `https://art.example.com/confidentialite` et le domaine autorisé `example.com`.
3. Dans Audience, publie l'application.
4. Colle l'ID et le secret du client dans le panel.
5. Dans Administration > Comptes, ajoute les e-mails autorisés. Le bouton « Admin » donne accès au panel.
6. Pour n'accepter que Google, connecte-toi avec un compte Google administrateur, puis désactive le compte local dans Administration > Compte local.

## Organisation

- `src/` : l'application, en JavaScript sans framework
- `auth/` : le service de connexion, en Go sans dépendance
- `nginx.conf` : fichiers statiques, chacun servi après vérification de la session
- `tools/` : compilation et outils de test
- `test/` : parcours Playwright (Chromium dans `/usr/bin/chromium`), par exemple `node test/montage.cjs couches`, `node test/ajouts.cjs pdf` ou `node test/vague2.cjs design` ; tests du service avec `go test ./...` dans `auth/`

## Crédits

- [ormbg](https://github.com/schirrmacher/ormbg) (Apache 2.0, texte dans `static/models/`), quantifié en int8 : détourage
- [MI-GAN](https://github.com/Picsart-AI-Research/MI-GAN) (MIT) : effacement
- [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (BSD 3) : agrandissement
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0) : visage et cheveux
- [Florence-2](https://huggingface.co/microsoft/Florence-2-base-ft) (MIT) : description d’images
- [pdf-lib](https://pdf-lib.js.org) (MIT) et [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0) : PDF
- [lamejs](https://github.com/shijinyu/lamejs) et [libheif](https://github.com/strukturag/libheif) (LGPL 3, textes dans `static/mp3/` et `static/heic/` après compilation) : MP3 et HEIC, chargés à part et remplaçables
- [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT), [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT), [Phosphor](https://phosphoricons.com) (MIT), polices [Fontsource](https://fontsource.org) (OFL)
- Banque libre : photos de [StockSnap](https://stocksnap.io) et d’Unsplash avant 2017, par Wikimedia Commons (CC0), vidéos de [Wikimedia Commons](https://commons.wikimedia.org) (CC0 ou domaine public) ; auteur et source de chaque média dans `src/banque.json`
- Photos d'exemple sur [Unsplash](https://unsplash.com) : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla

## Licence

Le code est sous licence [MIT](LICENSE). Les modèles, photos, polices et stickers cités ci-dessus gardent la leur.
