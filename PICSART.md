# Art et Picsart — inventaire des écarts

Comparaison du 26 décembre 2026 entre le code d’Art et les fonctions publiquement documentées de Picsart sur Android et sur le Web. Le périmètre inclut les offres Pro et Ultra, Flow, Quicktools et les services pour créateurs. Certaines fonctions varient selon le pays, la plateforme et l’abonnement. Les catalogues et les offres évoluent. Cet inventaire ne garantit pas une couverture exhaustive des services payants.

## Comment reprendre le travail

Chaque case décrit une capacité à vérifier dans Art. Une case vide indique une fonction absente au moment du relevé. **Partiel** indique qu’une partie existe déjà. Les fonctions proches peuvent se recouper entre rubriques.

Pour mettre ce suivi à jour, vérifier le code et tester le parcours utilisateur, puis cocher la case, retirer la mention « Partiel » et noter la date et le test. Distinguer une validation locale d’une mise en production. La liste ne fixe ni priorité ni engagement de réalisation.

Les 30 ajouts de la quatrième série ont été vérifiés en local. Les commandes photo utilisent une liste de verbes. Les suggestions rédactionnelles et les montages utilisent des modèles prédéfinis. Les catégories graphiques sont éditoriales et ne mesurent pas les tendances en temps réel.

La sixième série ajoute 30 fonctions, vérifiées en local. Dix fonctions plus anciennes, déjà codées et testées, ont été cochées au même moment sans être comptées dans ce lot. Les vidéos IA se traitent image par image, sur de courts extraits.

La septième série ajoute 15 fonctions sans modèle d’IA nouveau, vérifiées en local. Le repérage des cheveux, du visage et du ciel réutilise MediaPipe, déjà présent. Les cases encore vides demandent une IA générative, un agent ou un contrat (Getty).

## 1. IA générative et images

- [ ] Générer une image à partir d’un texte
- [x] Modifier une photo par instruction écrite (Commandes françaises prédéfinies dans Recettes, combinables et modifiables avant application, 27 décembre 2026, test `vague4 photo`)
- [ ] Remplacer un objet sélectionné à partir d’une description
- [ ] Générer un arrière-plan personnalisé
- [x] Produire plusieurs variantes d’une image (Deux rendus comparés dans l’Atelier de retouche, 27 décembre 2026, test `vague6 flux-styles`)
- [ ] Échanger des visages
- [ ] Générer des avatars à partir de selfies
- [ ] Générer des portraits professionnels
- [ ] Conserver l’identité d’un personnage entre plusieurs images
- [ ] Transformer un croquis en image réaliste
- [ ] Transformer une photo en personnage animé ou manga par IA
- [ ] Créer un personnage 3D
- [x] Générer un modèle 3D (Volume fermé tiré du contour d’une photo ou d’un mot, GLB et STL, 27 décembre 2026, test `vague6 objet3d`)
- [x] Transférer le style artistique d’une image de référence (Tableaux ou image personnelle, 27 décembre 2026, test `vague3 peinture`)
- [ ] Générer des tatouages
- [ ] Générer des stickers par description
- [ ] Générer des GIF par description
- [x] Créer une bande dessinée personnalisée de type ComicMe (Planche à partir de photos, 27 décembre 2026, test `vague3 bd`)
- [x] Décrire une image sous forme de prompt réutilisable (Modèle Florence-2 local, français et anglais, 27 décembre 2026, test `vague6 decrit`)
- [x] Choisir entre plusieurs modèles d’IA (Débruitage, netteté, couleur et style, 27 décembre 2026, test `vague6 flux`)

Références — [Catalogue IA](https://picsart.com/ai/) · [Centre d’aide](https://support.picsart.com/hc/en-us/articles/39757921110301-Picsart-AI-tools-AI-Expand-Remove-Object-AI-Enhance-and-more)

## 2. Visage et corps

Art sait déjà retoucher la peau, les rides, les cernes, les boutons, les dents, les yeux, les lèvres, les sourcils, le nez, la mâchoire, le sourire et la couleur des cheveux.

- [ ] Essayer virtuellement des vêtements
- [ ] Changer de coiffure par IA
- [ ] Simuler différentes coupes de cheveux
- [ ] Appliquer des styles complets de maquillage par IA
- [ ] Obtenir les recommandations d’un styliste virtuel
- [x] Choisir individuellement un visage dans une photo de groupe (27 décembre 2026, test `ajouts visages`)
- [x] Proposer plusieurs styles de beauté automatiques (huit maquillages) (27 décembre 2026, test `vague2 photo`)
- [ ] **Partiel** — Modifier les traits du visage par instruction écrite. Art propose des curseurs manuels.

Référence — [Retouche de portraits](https://support.picsart.com/hc/en-us/articles/36107321591581-How-to-use-Retouch-in-Picsart)

## 3. Amélioration et restauration des photos

- [x] Restaurer automatiquement des photos anciennes (couleurs passées, rayures, grain ; sans reconstruction par IA) (27 décembre 2026, test `vague2 photo`)
- [x] Coloriser des photos noir et blanc (27 décembre 2026, test `vague3 colorise`)
- [x] Reconstruire les détails fortement pixelisés (Carrés réguliers détectés puis agrandissement IA, 27 décembre 2026, test `vague6 depixel`)
- [x] Corriger le flou de mouvement (27 décembre 2026, test `vague3 deflou`)
- [x] Supprimer automatiquement des ombres indésirables (27 décembre 2026, test `vague3 ombres`)
- [x] Restaurer spécifiquement les visages dégradés (Grain et détails repris visage par visage, 27 décembre 2026, test `vague6 visages`)
- [x] Amélioration IA complète en un clic (Débruitage neuronal puis réglages automatiques, 27 décembre 2026, test `vague6 flux-styles`)
- [ ] **Partiel** — Extension générative de scènes complexes. Étendre IA utilise déjà MI-GAN pour prolonger les bords.
- [x] Débruitage neuronal avancé (27 décembre 2026, test `vague3 grain`)

Références — [Outils IA](https://picsart.com/ai/) · [Colorisation](https://picsart.com/photo-effects/colorize-images/) · [Ombres](https://picsart.com/blog/remove-shadow-from-photo-easily/)

## 4. Sélection et détourage

Art sait sélectionner le sujet principal, détourer, inverser un masque, effacer un objet et séparer le sujet du fond reconstruit.

- [x] Sélection automatique du ciel (par couleur) (27 décembre 2026, test `vague2 zones`)
- [x] Sélection automatique des vêtements (27 décembre 2026, test `vague2 zones`)
- [x] Sélection automatique de la tête (27 décembre 2026, test `vague2 zones`)
- [x] Masque automatique du visage réutilisable pour les effets (27 décembre 2026, test `vague2 zones`)
- [x] Réutiliser la sélection des cheveux dans tous les outils (27 décembre 2026, zone active cheveux, visage, vêtements, ciel ou main levée pour toutes les retouches, et cheveux dans la gomme, test `vague7 zone`)
- [x] Séparer plusieurs objets indépendants en calques au-delà du duo sujet et fond (27 décembre 2026, outil Morceaux : transparence, fond uni ou contour au doigt, tests `vague7 morceaux` et `morceaux2`)
- [x] Harmoniser automatiquement le sujet avec un nouveau décor (27 décembre 2026, test `vague2 photo`)
- [x] Suppression dédiée des fonds verts (27 décembre 2026, test `ajouts vert`)

Références — [AI Select](https://picsart.com/blog/meet-ai-select-the-fastest-way-to-edit-photos/) · [Image to Layers](https://picsart.com/image-to-layers/)

## 5. Texte et typographie

- [x] Importer des polices personnelles (27 décembre 2026, test `ajouts texte`)
- [ ] Générer des polices par IA
- [ ] Créer des effets de texte 3D par IA
- [x] Générer des caractères Unicode décoratifs (27 décembre 2026, test `ajouts texte`)
- [x] Générer du texte artistique (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des slogans (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des légendes pour les réseaux sociaux (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des hashtags (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des biographies (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Traduire les textes automatiquement (français ↔ anglais) (27 décembre 2026, test `parole texte`)
- [ ] Réécrire et corriger l’orthographe par IA
- [x] Générer des descriptions de produits (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des textes pour mèmes (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Étendre la bibliothèque à plusieurs centaines de polices et styles (27 décembre 2026, 390 polices, 143 styles, test `vague7 polices`)

Références — [Éditeur de texte](https://picsart.com/text-editor/) · [Polices IA](https://picsart.com/ai-font-generator/) · [Quicktools](https://tools.picsart.com/)

## 6. Montage vidéo

Art ouvre un clip, permet de sélectionner un début et une fin, de recadrer, de retourner horizontalement, de modifier la vitesse, d’ajouter un titre, d’extraire une image et d’exporter en MP4 ou WebM selon le navigateur.

- [x] Importer plusieurs vidéos dans un projet (27 décembre 2026, test `montage`)
- [x] Monter sur une timeline multipiste (27 décembre 2026, cinq pistes de clips en plus de la principale, tests `vague7 pistes` et `pistes2`)
- [x] Scinder une vidéo en plusieurs segments (27 décembre 2026, test `montage edition`)
- [x] Supprimer un passage au milieu d’un clip (27 décembre 2026, test `montage edition`)
- [x] Fusionner plusieurs vidéos (27 décembre 2026, test `montage sorties`)
- [x] Réorganiser les séquences par glisser-déposer (27 décembre 2026, test `montage edition`)
- [x] Ajouter des transitions entre les clips (27 décembre 2026, test `montage sorties`)
- [x] Lire une vidéo à l’envers (27 décembre 2026, test `montage envers`)
- [x] Superposer des vidéos (27 décembre 2026, test `vague2 dessus`)
- [x] Insérer des photos dans une vidéo (27 décembre 2026, test `couleurs`)
- [x] Créer des collages vidéo (27 décembre 2026, test `vague2 collage`)
- [x] Poser des stickers sur une vidéo (27 décembre 2026, test `montage couches`)
- [x] Animer le texte sur une vidéo importée (27 décembre 2026, test `montage couches`)
- [x] Placer plusieurs textes avec leurs propres horaires et durées (27 décembre 2026, test `montage couches`)
- [x] Utiliser des modèles vidéo personnalisables (27 décembre 2026, test `vague2 modele`)
- [x] Créer des diaporamas musicaux (27 décembre 2026, test `ajouts diapo`)
- [x] Sauvegarder et rouvrir un montage vidéo (27 décembre 2026, test `montage couches`)
- [x] Régler finement la vitesse au-delà des quatre valeurs proposées (27 décembre 2026, vitesse de ×0,1 à ×4, test `montage envers`)
- [x] Étendre les filtres et effets vidéo (Huit filtres vidéo supplémentaires, 27 décembre 2026, test `vague4 camera`)
- [x] Choisir précisément le format et la résolution d’export (27 décembre 2026, MP4 ou WebM, 480p à 1440p, 24 à 60 i/s, test `montage`)

Références — [Éditeur vidéo](https://picsart.com/video-editor/) · [Video Studio](https://picsart.com/video-studio/) · [Video Maker](https://picsart.com/video-maker/)

## 7. IA vidéo

- [x] Générer une vidéo à partir d’un texte (Phrases animées et voix de synthèse, sans images inventées, 27 décembre 2026, test `vague6 texte`)
- [x] Générer une vidéo à partir d’une photo (Relief entre sujet et décor, cinq mouvements, 27 décembre 2026, test `vague6 photo`)
- [x] Transformer une vidéo par instruction écrite (Commandes françaises prédéfinies, extrait de dix secondes au plus, 27 décembre 2026, test `vague6 video-consigne`)
- [x] Générer une vidéo à partir d’un audio (Barres, cercle ou onde calés sur le son, 27 décembre 2026, test `vague6 son`)
- [x] Générer des avatars parlants (Personnage dessiné, bouche calée sur la voix, 27 décembre 2026, test `vague6 avatar`)
- [x] Supprimer automatiquement le fond d’une vidéo (27 décembre 2026, test `vague2 traits`)
- [x] Remplacer le fond d’une vidéo (27 décembre 2026, test `vague2 traits`)
- [x] Effacer un objet dans une vidéo (Zone fixe, extrait de dix secondes au plus, 27 décembre 2026, test `vague6 video-efface`)
- [x] Flouter les visages avec suivi automatique (27 décembre 2026, test `vague2 traits`)
- [x] Augmenter la résolution vidéo par IA (Deux fois, jusqu’à 1280 px, 27 décembre 2026, test `vague6 video-agrandit`)
- [x] Restaurer des vidéos dégradées (Grain et lumière, 27 décembre 2026, test `vague6 video-restaure`)
- [x] Appliquer des filtres vidéo génératifs (Style de six tableaux appliqué par un réseau de neurones, 27 décembre 2026, test `vague6 video-style`)
- [ ] Générer des transitions par IA
- [x] Générer automatiquement des Reels (Reel vertical en huit plans ou plus, 27 décembre 2026, test `vague4 reel`)
- [x] Générer des mini-films (Mini-film en trois actes avec générique, 27 décembre 2026, test `vague4 film`)
- [x] Générer des vidéos publicitaires (Spot 4:5 en cinq séquences, 27 décembre 2026, test `vague4 pub`)
- [x] Générer des mouvements de caméra (Deux zooms et quatre panoramiques, 27 décembre 2026, test `vague4 camera`)
- [x] Modifier l’éclairage d’une vidéo (Exposition et contraste par clip, 27 décembre 2026, test `vague4 camera`)
- [x] Extraire un prompt d’une vidéo (Trois plans décrits, 27 décembre 2026, test `vague6 decrit-video`)
- [x] Monter automatiquement plusieurs médias (sur le rythme de la musique) (27 décembre 2026, test `vague2 rythme`)

Références — [Éditeur vidéo IA](https://picsart.com/ai-video-editor/) · [Détourage vidéo](https://picsart.com/video-background-remover/) · [Suivi des visages](https://picsart.com/video-studio/face-blur/)

## 8. Audio et sous-titres

Art incruste les sous-titres importés en SRT ou VTT, saisis ou transcrits localement. Les traductions et les horaires restent modifiables.

- [x] Importer sa propre musique (27 décembre 2026, test `montage couches`)
- [x] Parcourir une bibliothèque musicale intégrée (huit musiques et dix bruitages synthétisés) (27 décembre 2026, test `vague2 son`)
- [x] Ajouter une voix off (27 décembre 2026, test `ajouts diapo`)
- [x] Régler séparément le volume des pistes (27 décembre 2026, test `montage couches`)
- [x] Mixer plusieurs pistes audio (27 décembre 2026, test `montage couches`)
- [x] Extraire l’audio d’une vidéo (27 décembre 2026, test `ajouts son`)
- [x] Convertir un MP4 en MP3 (27 décembre 2026, test `ajouts son`)
- [x] Transcrire automatiquement la parole en sous-titres (27 décembre 2026, test `parole`)
- [x] Traduire automatiquement les sous-titres (français ↔ anglais) (27 décembre 2026, test `parole`)
- [x] Doubler une vidéo dans une autre langue (sous-titres anglais vers voix française) (27 décembre 2026, test `parole`)
- [x] Synthétiser la parole à partir d’un texte (27 décembre 2026, test `parole`)
- [x] Générer des voix par IA (deux voix françaises) (27 décembre 2026, test `parole`)
- [x] Personnaliser l’apparence des sous-titres (27 décembre 2026, test `vague2 srt`)

Références — [Éditeur vidéo](https://picsart.com/video-editor/) · [Générateur de voix](https://picsart.com/ai-voice-generator/) · [Doublage](https://picsart.com/ai-models/seed-audio-1-5/)

## 9. Design et modèles

- [ ] Générateur de logos par IA. Art propose déjà des variantes composées à partir de modèles.
- [ ] Générateur d’affiches par IA
- [x] Générateur de présentations (27 décembre 2026, test `vague3 pres`)
- [x] Générateur de calendriers (27 décembre 2026, test `vague2 design`)
- [x] Générateur de modèles personnalisés (Modèles de campagne réutilisables sur cet appareil, 27 décembre 2026, test `vague4 campagne`)
- [x] Générateur de stories Instagram (27 décembre 2026, test `vague3 stories`)
- [x] Générateur de photos de profil (27 décembre 2026, test `vague3 profil`)
- [x] Maquettes de produits (t-shirt, mug, affiche, téléphone) (27 décembre 2026, test `vague2 design`)
- [x] Simulation d’un visuel sur un t-shirt (27 décembre 2026, test `vague2 design`)
- [x] Toile infinie (27 décembre 2026, test `vague3 infini`)
- [x] Saisie libre des dimensions exactes de la toile en pixels (27 décembre 2026, test `ajouts son`)
- [x] Déclinaison automatique d’un design en plusieurs variantes (27 décembre 2026, test `vague3 variantes`)
- [x] Collages libres avec compositions prédéfinies (27 décembre 2026, 14 compositions, 2 à 20 photos, test `vague7 libre`)
- [x] Modèles classés par usage, événement et tendance (Classement par usage, événement et style graphique, dont rétro et éditorial, 27 décembre 2026, test `vague4 ressources`)
- [x] Élargir les formats prédéfinis pour les plateformes sociales (Huit formats supplémentaires pour les réseaux sociaux, 27 décembre 2026, test `vague4 ressources`)

Référence — [Catalogue créatif](https://picsart.com/ai/)

## 10. Bibliothèque de ressources

| Ressource | Art au relevé | Picsart selon ses pages publiques |
|---|---|---|
| Stickers | 1 591 | Plus de 60 millions annoncés |
| Modèles | 32 pour l’image, 35 pour la vidéo | Des milliers |
| Polices | 390 | Des centaines |
| Banque de photos | 148 | Millions de ressources photo et vidéo |
| Banque vidéo | 20 | Disponible |
| Bibliothèque musicale | Aucune | Disponible |

- [x] Banque de photographies intégrée (27 décembre 2026, 148 photos CC0, test `vague7 banque`)
- [x] Banque de vidéos avec conditions de licence (27 décembre 2026, 20 vidéos CC0 ou domaine public, source affichée, test `vague7 banque-video`)
- [ ] Accès aux ressources Getty Images
- [x] Recherche de ressources en ligne depuis l’éditeur (Stickers → Ressources du Club) (27 décembre 2026, test `club`)
- [x] Stickers communautaires (27 décembre 2026, test `club`)
- [x] Bibliothèque de créations remixables (27 décembre 2026, test `club`)
- [x] Collections de contenus en tendance (sept derniers jours, par hashtag) (27 décembre 2026, test `club`)
- [x] Modèles vidéo professionnels (27 décembre 2026, 15 métiers, tests `vague7 pro0` à `pro4`)
- [x] Enrichir les fonds (Quatre fonds paramétrables supplémentaires, 27 décembre 2026, test `vague4 ressources`)
- [x] Enrichir les textures (Quatre textures supplémentaires, 27 décembre 2026, test `vague4 ressources`)
- [x] Enrichir les cadres (Quatre cadres supplémentaires, 27 décembre 2026, test `vague4 ressources`)
- [x] Enrichir les stickers (24 badges vectoriels supplémentaires, 27 décembre 2026, test `vague4 ressources`)
- [x] Enrichir les modèles (32 modèles photo en cinq rubriques, 27 décembre 2026, tests `vague4 ressources` et `vague8 modeles`)

Références — [Application Android](https://play.google.com/store/apps/details?id=com.picsart.studio&hl=en) · [Offres de Picsart](https://picsart.com/pricing/)

## 11. Traitement par lot

Art applique déjà des réglages, des filtres, des formats et des filigranes à une série de photos, puis exporte un ZIP.

- [x] Détourer plusieurs photos automatiquement (27 décembre 2026, test `ajouts lot`)
- [x] Supprimer ou remplacer les arrière-plans en masse (27 décembre 2026, test `ajouts lot`)
- [ ] Générer des fonds par IA en série
- [x] Améliorer plusieurs photos par IA en une opération (Recette Amélioration IA avec débruitage neuronal et correction automatique, 27 décembre 2026, test `vague4 serie`)
- [x] Appliquer une rotation ou un retournement en masse (27 décembre 2026, test `ajouts lot`)
- [x] Mettre en scène plusieurs produits automatiquement (27 décembre 2026, test `vague3 produit`)
- [x] Décliner un visuel en plusieurs formats simultanément (27 décembre 2026, test `ajouts son`)

Référence — [Batch Photo Editor](https://picsart.com/batch-photo-editor/)

## 12. Export et conversion

Art exporte déjà en JPEG, PNG et WebP avec une limite de poids facultative pour JPEG et WebP. Les conversions vidéo ci-dessous désignent des outils dédiés indépendants du choix automatique de format du navigateur.

- [x] Exporter un projet en PDF (27 décembre 2026, test `vague3 projets`)
- [x] JPG vers PDF (27 décembre 2026, test `ajouts pdf`)
- [x] PNG vers PDF (27 décembre 2026, test `ajouts pdf`)
- [x] PDF vers JPG (27 décembre 2026, test `ajouts pdf`)
- [x] Vectorisation PNG vers SVG (27 décembre 2026, test `vague2 convertir`)
- [x] Conversion dédiée HEIC vers JPG (27 décembre 2026, test `vague2 convertir`)
- [x] Conversion dédiée MOV vers MP4 (27 décembre 2026, copie sans perte quand le codec va dans un MP4, ProRes refusé, tests `vague7 remuxa` et `remuxb`)
- [x] Conversion dédiée MKV vers MP4 (27 décembre 2026, même principe, son DTS refusé, tests `vague7 remuxa`, `remuxb` et `remux-refus`)
- [x] Conversion dédiée WebM vers MP4 (27 décembre 2026, test `vague2 convertir`)
- [x] Fusionner des PDF (27 décembre 2026, test `ajouts pdf`)
- [x] Scinder des PDF (27 décembre 2026, test `ajouts pdf`)
- [x] Compresser des PDF (27 décembre 2026, test `vague2 fichiers`)
- [x] DOCX vers PDF avec mise en page simplifiée (test `vague3 word`) (Word, Excel et PowerPoint avec mise en page simplifiée, sans graphiques, 27 décembre 2026, test `vague3 word` et `vague6 office`)
- [x] Convertir un PDF en Word (DOCX, mise en page simplifiée) (27 décembre 2026, test `vague3 word`)

Références — [Quicktools](https://tools.picsart.com/) · [Formats et offres](https://picsart.com/pricing/)

## 13. Cloud et projets

Les projets restent locaux par défaut. Le coffre du Club permet de sauvegarder et fusionner les archives entre navigateurs, sur demande. Les équipes disposent de publications privées.

- [x] Sauvegarder les projets sur le serveur (27 décembre 2026, test `club`)
- [x] Synchroniser les projets entre téléphone et ordinateur (fusion manuelle sur demande) (27 décembre 2026, test `club`)
- [x] Fournir un espace de stockage personnel en ligne (27 décembre 2026, test `club`)
- [x] Accéder aux mêmes fichiers depuis plusieurs appareils par le coffre privé (27 décembre 2026, test `club`)
- [x] Gérer les ressources partagées d’une équipe (27 décembre 2026, test `club`)
- [x] Créer des équipes (27 décembre 2026, test `club`)
- [x] Créer des kits de marque (27 décembre 2026, test `vague2 design`)
- [x] Regrouper logos, couleurs et polices d’une marque (27 décembre 2026, test `vague2 design`)
- [x] Gérer plusieurs identités visuelles (27 décembre 2026, test `vague3 marque`)
- [x] Gestion des comptes et des espaces utilisateurs (27 décembre 2026, nom, quota, date de fin, suspension, dernière visite, sessions, effacement des données, test Go `TestEspaces`)

Référence — [Comparatif des offres](https://picsart.com/pricing/)

## 14. Communauté et réseau social

Le Club est limité aux comptes autorisés de l’instance Art. Les tests utilisent deux comptes fictifs et plusieurs profils de navigateur isolés. Le déploiement reste distinct de cette validation locale.

- [x] Créer un profil public de créateur (visible par les membres de l’instance) (27 décembre 2026, test `club`)
- [x] Publier des créations (27 décembre 2026, test `club`)
- [x] Parcourir un fil d’actualité (27 décembre 2026, test `club`)
- [x] Parcourir une page Découvrir (27 décembre 2026, test `club`)
- [x] S’abonner à des créateurs (27 décembre 2026, test `club`)
- [x] Suivre des hashtags (27 décembre 2026, test `club`)
- [x] Rechercher des créateurs (27 décembre 2026, test `club`)
- [x] Rechercher des créations publiques (27 décembre 2026, test `club`)
- [x] Consulter les tendances et hashtags populaires (27 décembre 2026, test `club`)
- [x] Recevoir des notifications d’activité (dans Activité, à l’ouverture ou à l’actualisation) (27 décembre 2026, test `club`)
- [x] Remixer les créations d’autres utilisateurs (copie aplatie modifiable) (27 décembre 2026, test `club`)
- [x] Publier ses Replay (étapes compatibles sans médias privés) (27 décembre 2026, test `club`)
- [x] Utiliser les Replay de la communauté (27 décembre 2026, test `club`)
- [x] Rejoindre des communautés thématiques de type Spaces (27 décembre 2026, test `club`)
- [x] Participer à des concours créatifs (27 décembre 2026, test `club`)
- [x] Voter pour des créations (27 décembre 2026, test `club`)
- [x] Attribuer des récompenses de concours (trophée du concours) (27 décembre 2026, test `club`)
- [x] Participer à des campagnes rémunérées (27 décembre 2026, brief, candidature, livraison, validation ; le paiement se fait hors d’Art, test Go `TestCampagnes`)
- [x] Publier et partager ses stickers personnalisés (27 décembre 2026, test `club`)

Références — [Découverte](https://support.picsart.com/hc/en-us/articles/35449622554141-How-to-navigate-the-home-page-and-discover-section-on-Picsart) · [Spaces](https://support.picsart.com/hc/en-us/articles/10966324422429-What-are-Spaces) · [Concours](https://support.picsart.com/hc/en-us/articles/34832256087325-How-to-participate-in-Picsart-challenges) · [Earn](https://picsart.com/earn/)

## 15. Marketing et commerce en ligne

- [ ] Générer des photos de produits
- [ ] Générer des décors commerciaux
- [x] Générer des campagnes publicitaires (Campagnes publicitaires composées localement à partir des informations saisies, 27 décembre 2026, test `vague4 campagne`)
- [x] Générer des publicités avec avatars (27 décembre 2026, personnage dessiné, sans IA ni voix de synthèse, test `vague7 pub`)
- [x] Générer du contenu de type UGC (27 décembre 2026, 8 formats à remplir avec ses propres clips et mots, aucun témoignage inventé, test `vague7 prougc`)
- [x] Décliner une publicité en variantes (Deux mises en page par format et par langue, 27 décembre 2026, test `vague4 campagne`)
- [x] Adapter automatiquement des visuels en plusieurs langues (Adaptation des campagnes entre français et anglais avec conservation de la marque, 27 décembre 2026, test `vague4 campagne`)
- [x] Générer des noms d’entreprise (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des descriptions commerciales (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des textes publicitaires (Suggestions par modèles de phrases, 27 décembre 2026, test `vague4 texte`)
- [x] Générer des profils d’audiences marketing (Hypothèses à tester, sans données de marché, 27 décembre 2026, test `vague4 texte`)
- [x] Automatiser la création de campagnes dans un studio marketing (27 décembre 2026, calendrier, visuels, textes par modèles, CSV et agenda, sans modèle de langage, test `vague7 marketing`)

Référence — [Picsart AI](https://picsart.com/ai/)

## 16. Assistants IA et automatisation

La collaboration en temps réel ci-dessous concerne Picsart Flow. Sa disponibilité dans l’éditeur classique reste à vérifier séparément.

- [x] Assistant conversationnel de type Aura (Commandes guidées en français, sans modèle de langage, 27 décembre 2026, test `vague6 flux-session`)
- [x] Modifications successives par conversation (27 décembre 2026, test `vague6 flux-session`)
- [x] Historique des conversations créatives (27 décembre 2026, test `vague6 flux-session`)
- [x] Partage de sessions de création IA (Fichier de session, 27 décembre 2026, test `vague6 flux-session`)
- [ ] Agents spécialisés en graphisme
- [ ] Agents spécialisés en montage vidéo
- [ ] Agents spécialisés en identité visuelle
- [ ] Agents spécialisés en traduction et localisation
- [x] Éditeur visuel de workflows de type Flow (Étapes ordonnées et deux branches, 27 décembre 2026, test `vague6 flux`)
- [x] Enchaînement automatique de plusieurs modèles IA (27 décembre 2026, test `vague6 flux-session`)
- [x] Comparaison des résultats de plusieurs modèles (27 décembre 2026, test `vague6 flux`)
- [x] Workflows réutilisables avec différentes entrées (27 décembre 2026, test `vague6 flux-session`)
- [x] Collaboration en temps réel dans les workflows (Entre membres d’une équipe du Club, 27 décembre 2026, test `club`)
- [x] Commentaires et réponses sur les workflows (recettes du Club) (27 décembre 2026, test `club`)
- [x] Partage des workflows par lien (lien réservé aux membres autorisés) (27 décembre 2026, test `club`)
- [x] API publique de traitement d’images (API HTTP locale, `api/art.py`, 27 décembre 2026, test `interfaces.py`)
- [x] Serveur MCP (Entrée et sortie standard, 27 décembre 2026, test `interfaces.py`)
- [x] Interface en ligne de commande (27 décembre 2026, test `interfaces.py`)

Références — [Agents](https://picsart.com/ai-agents/) · [Collaboration dans Flow](https://picsart.com/blog/picsart-flows-new-collaboration-feature/) · [API](https://docs.picsart.io/) · [CLI et MCP](https://picsart.com/pricing/)

## Bilan qualitatif au 27 décembre 2026

| Couverture estimée | Domaines |
|---|---|
| Très bonne | Retouche photo classique, filtres et effets |
| Bonne | Dessin, pinceaux, calques, composition, retouche du visage, détourage, suppression d’objets et collages |
| Intermédiaire | Traitement par lot, typographie, montage vidéo, audio et PDF (mis à jour le 27 décembre) |
| Basique ou limitée | Bibliothèque de ressources, stockage en ligne, communauté privée et synchronisation manuelle |
| Absente | Génération d’images et de vidéos par prompt, assistant à modèle de langage, agents spécialisés |

Les plus grands écarts concernent l’IA générative, le catalogue de ressources, le cloud et la communauté. Ce bilan est une appréciation qualitative, sans score de parité.
