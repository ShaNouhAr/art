# Art

Éditeur de photos web, installable (PWA), qui fonctionne hors ligne. Tout le traitement se fait dans le navigateur, IA comprise : les photos ne sont jamais envoyées au serveur.

![Art sur ordinateur](static/icons/ecran-large.png)

## Ce que ça fait

- Réglages, 30 filtres et 50 effets (WebGL2)
- Détourage, effacement d'objets, agrandissement jusqu'à ×4, retouche portrait, couleur des cheveux
- Collage, 12 modèles, texte, 1591 stickers, formes, cadres, dessin
- Calques, masques, modes de fusion, recadrage et perspective
- Export JPEG, PNG ou WebP
- Connexion Google réservée à une liste d'e-mails, gérée dans un panel admin

## Lancer en local

Il faut Node.js.

```sh
cd tools && npm ci && cd ..
node tools/build.mjs --dev
node tools/serve.mjs dev 4173
```

Puis ouvrir http://127.0.0.1:4173. Il n'y a pas de connexion dans ce mode.

## Mettre en ligne

Il faut Node.js, Docker, un domaine et un proxy HTTPS devant le port 3033.

1. Sur [Google Auth Platform](https://console.cloud.google.com/auth/clients), créer un client « Application Web » avec l'URI de redirection `https://<domaine>/auth/retour`.
2. Copier les trois exemples, puis y mettre l'ID et le secret Google, l'e-mail de l'administrateur et le domaine (`BASE`) :

```sh
cp google.env.example google.env
cp comptes.env.example comptes.env
cp compose.example.yaml compose.yaml
```

3. Préparer le dossier des comptes, compiler et démarrer :

```sh
mkdir -p auth/donnees && sudo chown 10001:10001 auth/donnees
(cd tools && npm ci)
./publier.sh
docker compose up -d --build
```

L'administrateur ajoute ou retire ensuite les comptes avec le bouton « Comptes autorisés » de l'accueil.

## Organisation

- `src/` : l'application, en JavaScript sans framework
- `auth/` : le service de connexion, en Go sans dépendance
- `nginx.conf` : fichiers statiques, chacun servi après vérification de la session
- `tools/` : compilation et outils de test
- `test/` : parcours Playwright (Chromium dans `/usr/bin/chromium`) ; tests du service avec `go test ./...` dans `auth/`

## Crédits

- [ormbg](https://github.com/schirrmacher/ormbg) (Apache 2.0, texte dans `static/models/`), quantifié en int8 : détourage
- [MI-GAN](https://github.com/Picsart-AI-Research/MI-GAN) (MIT) : effacement
- [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (BSD 3) : agrandissement
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0) : visage et cheveux
- [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT), [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT), [Phosphor](https://phosphoricons.com) (MIT), polices [Fontsource](https://fontsource.org) (OFL)
- Photos d'exemple sur [Unsplash](https://unsplash.com) : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla
