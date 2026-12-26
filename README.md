# Art

Éditeur de photos web, installable (PWA), qui fonctionne hors ligne. Tout le traitement se fait dans le navigateur, IA comprise : les photos ne sont jamais envoyées au serveur.

![Art sur ordinateur](static/icons/ecran-large.png)

## Ce que ça fait

- Réglages, 30 filtres et 50 effets (WebGL2)
- Détourage, effacement d'objets, agrandissement jusqu'à ×4, retouche portrait, couleur des cheveux
- Collage, 12 modèles, texte, 1591 stickers, formes, cadres, dessin, QR codes
- Animation des photos, textes et stickers, exportée en GIF ou en vidéo MP4
- Anonymisation : visages repérés automatiquement, puis floutés, pixelisés ou cachés
- Traitement par lot : même style, même format et même filigrane sur plusieurs photos, téléchargées en ZIP
- Style copié d'un projet à l'autre, palette de couleurs tirée d'une photo
- Photo d'identité 35 × 45 mm et planche 10 × 15 cm (conformité officielle non garantie)
- Calques, masques, modes de fusion, recadrage et perspective
- Export JPEG, PNG ou WebP
- Compte administrateur local, et connexion Google facultative réservée à une liste d'e-mails, le tout réglé dans un panel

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
- `test/` : parcours Playwright (Chromium dans `/usr/bin/chromium`) ; tests du service avec `go test ./...` dans `auth/`

## Crédits

- [ormbg](https://github.com/schirrmacher/ormbg) (Apache 2.0, texte dans `static/models/`), quantifié en int8 : détourage
- [MI-GAN](https://github.com/Picsart-AI-Research/MI-GAN) (MIT) : effacement
- [Real-ESRGAN](https://github.com/xinntao/Real-ESRGAN) (BSD 3) : agrandissement
- [MediaPipe](https://github.com/google-ai-edge/mediapipe) (Apache 2.0) : visage et cheveux
- [ONNX Runtime](https://github.com/microsoft/onnxruntime) (MIT), [Fluent Emoji](https://github.com/microsoft/fluentui-emoji) (MIT), [Phosphor](https://phosphoricons.com) (MIT), polices [Fontsource](https://fontsource.org) (OFL)
- Photos d'exemple sur [Unsplash](https://unsplash.com) : Alexander Shustov, Roksolana Zasiadko, André Spieker, Alexey Topolyanskiy, Webvilla

## Licence

Le code est sous licence [MIT](LICENSE). Les modèles, photos, polices et stickers cités ci-dessus gardent la leur.
