# Art

Éditeur de photos web, installable (PWA), qui fonctionne hors ligne. Tout le traitement se fait dans le navigateur, IA comprise : les photos ne sont jamais envoyées au serveur.

![Art sur ordinateur](static/icons/ecran-large.png)

[Suivi des fonctionnalités manquantes ou partielles par rapport à Picsart](PICSART.md)

## Ce que ça fait

- Réglages, 30 filtres et 50 effets (WebGL2)
- Détourage, effacement d'objets, agrandissement jusqu'à ×4, retouche portrait, couleur des cheveux
- Sélection au pinceau ou par forme, effets localisés, découpe libre et création de calques à partir d’une zone
- Mouvement, dispersion, coulures, textures, reflets, bulles de BD, bordures et pinceaux décoratifs
- Correction manuelle des boutons, atténuation des cernes et des rides, couleur des yeux
- Replay avec six recettes intégrées et enregistrement de recettes personnelles sur l’appareil
- Collage, 12 modèles, texte, 1591 stickers, formes, cadres, dessin, QR codes
- Animation des photos, textes et stickers, exportée en GIF ou en vidéo MP4
- Anonymisation : visages repérés automatiquement, puis floutés, pixelisés ou cachés
- Traitement par lot : même style, même format et même filigrane sur plusieurs photos, téléchargées en ZIP
- Style copié d'un projet à l'autre, palette de couleurs tirée d'une photo
- Photo d'identité 35 × 45 mm et planche 10 × 15 cm (conformité officielle non garantie)
- Montage vidéo à plusieurs clips : coupes, transitions, textes et stickers minutés, musique, voix off, export MP4 ou WebM
- Dans le montage : vidéo posée sur une autre, collage de 2 à 4 cases, sous-titres SRT, neuf modèles à remplir, fond vert, fond d'une personne retiré ou flouté, visages floutés avec suivi, 19 effets, coupes calées sur le rythme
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
- **Convertir → Vidéo vers MP4** ne lit que les formats acceptés par le navigateur. Beaucoup de MKV et d'AVI n'en font pas partie.
- **Sélection → Ciel** se fie à la couleur : un mur clair en haut de l'image peut être pris pour du ciel.
- **Sauvegarde** (menu Créer ou rubrique Projets) produit un fichier `.art`. L'ouvrir n'efface rien ; si un projet existe déjà, la version la plus récente est gardée.
- **Vidéo** ouvre un clip local. Règle le début et la fin, le format centré, le miroir, la vitesse, le son, les couleurs et le titre. Les fichiers SRT ou VTT importés sont incrustés dans la vidéo. L’export en temps réel produit un MP4 ou un WebM selon le navigateur. Garde la page visible jusqu’à la fin. Ce réglage rapide n’est pas sauvegardé : utilise **Montage** pour y revenir. **Extraire la photo** ouvre l’image affichée dans l’éditeur.
- **Outils → Étendre IA** prolonge les bords sur un calque séparé avec MI-GAN. Fonctionne surtout sur les textures et paysages. Prévisualise avant de valider.
- **Outils → Séparer** détache le sujet principal et reconstitue le fond sur une photo sans masque. Les zones cachées sont estimées, en particulier derrière les grands sujets.
- **Exporter → Poids maximal** cherche la meilleure qualité JPEG ou WebP sous la limite en Ko, en conservant les dimensions choisies.

## Réutiliser une retouche

Ouvre **Replay** sur une photo retouchée et choisis **Garder**. Donne un nom à la recette. Sur une autre photo, ouvre **Replay**, choisis la recette et touche les étapes à désactiver avant de valider avec **Appliquer**.

Une recette conserve notamment les réglages, filtres, effets et calques ajoutés. Les corrections appliquées directement aux pixels de la photo principale, comme la retouche du visage, ne sont pas transférées. Un masque de découpe sur cette photo déclenche un nouveau détourage automatique.

## Lancer en local

Il faut Node.js.

```sh
cd tools && npm ci && cd ..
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
- [pdf-lib](https://pdf-lib.js.org) (MIT) et [PDF.js](https://mozilla.github.io/pdf.js/) (Apache 2.0) : PDF
- [lamejs](https://github.com/shijinyu/lamejs) et [libheif](https://github.com/strukturag/libheif) (LGPL 3, textes dans `static/mp3/` et `static/heic/` après compilation) : MP3 et HEIC, chargés à part et remplaçables
- [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT), [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT), [Phosphor](https://phosphoricons.com) (MIT), polices [Fontsource](https://fontsource.org) (OFL)
- Photos d'exemple sur [Unsplash](https://unsplash.com) : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla

## Licence

Le code est sous licence [MIT](LICENSE). Les modèles, photos, polices et stickers cités ci-dessus gardent la leur.
