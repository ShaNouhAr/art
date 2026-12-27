# Art et Picsart — inventaire des écarts

Comparaison du 26 décembre 2026 entre le code d’Art et les fonctions publiquement documentées de Picsart sur Android et sur le Web. Le périmètre inclut les offres Pro et Ultra, Flow, Quicktools et les services pour créateurs. Certaines fonctions varient selon le pays, la plateforme et l’abonnement. Les catalogues et les offres évoluent. Cet inventaire ne garantit pas une couverture exhaustive des services payants.

## Comment reprendre le travail

Chaque case décrit une capacité à vérifier dans Art. Une case vide indique une fonction absente au moment du relevé. **Partiel** indique qu’une partie existe déjà. Les fonctions proches peuvent se recouper entre rubriques.

Pour mettre ce suivi à jour, vérifier le code et tester le parcours utilisateur, puis cocher la case, retirer la mention « Partiel » et noter la date et le test. Distinguer une validation locale d’une mise en production. La liste ne fixe ni priorité ni engagement de réalisation.

## 1. IA générative et images

- [ ] Générer une image à partir d’un texte
- [ ] Modifier une photo par instruction écrite
- [ ] Remplacer un objet sélectionné à partir d’une description
- [ ] Générer un arrière-plan personnalisé
- [ ] Produire plusieurs variantes d’une image
- [ ] Échanger des visages
- [ ] Générer des avatars à partir de selfies
- [ ] Générer des portraits professionnels
- [ ] Conserver l’identité d’un personnage entre plusieurs images
- [ ] Transformer un croquis en image réaliste
- [ ] Transformer une photo en personnage animé ou manga par IA
- [ ] Créer un personnage 3D
- [ ] Générer un modèle 3D
- [ ] Transférer le style artistique d’une image de référence
- [ ] Générer des tatouages
- [ ] Générer des stickers par description
- [ ] Générer des GIF par description
- [ ] Créer une bande dessinée personnalisée de type ComicMe
- [ ] Décrire une image sous forme de prompt réutilisable
- [ ] Choisir entre plusieurs modèles d’IA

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
- [ ] Coloriser des photos noir et blanc
- [ ] Reconstruire les détails fortement pixelisés
- [ ] Corriger le flou de mouvement
- [ ] Supprimer automatiquement des ombres indésirables
- [ ] Restaurer spécifiquement les visages dégradés
- [ ] **Partiel** — Amélioration IA complète en un clic. **Améliorer** corrige lumière, couleurs, netteté et grain sans modèle génératif.
- [ ] **Partiel** — Extension générative de scènes complexes. Étendre IA utilise déjà MI-GAN pour prolonger les bords.
- [ ] **Partiel** — Débruitage neuronal avancé. Art dispose déjà d’un réglage de débruitage.

Références — [Outils IA](https://picsart.com/ai/) · [Colorisation](https://picsart.com/photo-effects/colorize-images/) · [Ombres](https://picsart.com/blog/remove-shadow-from-photo-easily/)

## 4. Sélection et détourage

Art sait sélectionner le sujet principal, détourer, inverser un masque, effacer un objet et séparer le sujet du fond reconstruit.

- [x] Sélection automatique du ciel (par couleur) (27 décembre 2026, test `vague2 zones`)
- [x] Sélection automatique des vêtements (27 décembre 2026, test `vague2 zones`)
- [x] Sélection automatique de la tête (27 décembre 2026, test `vague2 zones`)
- [x] Masque automatique du visage réutilisable pour les effets (27 décembre 2026, test `vague2 zones`)
- [ ] **Partiel** — Réutiliser la sélection des cheveux dans tous les outils
- [ ] **Partiel** — Séparer plusieurs objets indépendants en calques au-delà du duo sujet et fond
- [x] Harmoniser automatiquement le sujet avec un nouveau décor (27 décembre 2026, test `vague2 photo`)
- [x] Suppression dédiée des fonds verts (27 décembre 2026, test `ajouts vert`)

Références — [AI Select](https://picsart.com/blog/meet-ai-select-the-fastest-way-to-edit-photos/) · [Image to Layers](https://picsart.com/image-to-layers/)

## 5. Texte et typographie

- [x] Importer des polices personnelles (27 décembre 2026, test `ajouts texte`)
- [ ] Générer des polices par IA
- [ ] Créer des effets de texte 3D par IA
- [x] Générer des caractères Unicode décoratifs (27 décembre 2026, test `ajouts texte`)
- [ ] Générer du texte artistique
- [ ] Générer des slogans
- [ ] Générer des légendes pour les réseaux sociaux
- [ ] Générer des hashtags
- [ ] Générer des biographies
- [ ] Traduire les textes automatiquement
- [ ] Réécrire et corriger l’orthographe par IA
- [ ] Générer des descriptions de produits
- [ ] Générer des textes pour mèmes
- [ ] **Partiel** — Étendre la bibliothèque à plusieurs centaines de polices et styles

Références — [Éditeur de texte](https://picsart.com/text-editor/) · [Polices IA](https://picsart.com/ai-font-generator/) · [Quicktools](https://tools.picsart.com/)

## 6. Montage vidéo

Art ouvre un clip, permet de sélectionner un début et une fin, de recadrer, de retourner horizontalement, de modifier la vitesse, d’ajouter un titre, d’extraire une image et d’exporter en MP4 ou WebM selon le navigateur.

- [x] Importer plusieurs vidéos dans un projet (27 décembre 2026, test `montage`)
- [ ] **Partiel** — Monter sur une timeline multipiste. Vidéos posées dessus, textes, stickers, sous-titres, voix et musique ont leurs rangées ; la piste principale reste unique.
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
- [ ] **Partiel** — Étendre les filtres et effets vidéo. Montage en a 19, dont neuf animés.
- [x] Choisir précisément le format et la résolution d’export (27 décembre 2026, MP4 ou WebM, 480p à 1440p, 24 à 60 i/s, test `montage`)

Références — [Éditeur vidéo](https://picsart.com/video-editor/) · [Video Studio](https://picsart.com/video-studio/) · [Video Maker](https://picsart.com/video-maker/)

## 7. IA vidéo

- [ ] Générer une vidéo à partir d’un texte
- [ ] Générer une vidéo à partir d’une photo
- [ ] Transformer une vidéo par instruction écrite
- [ ] Générer une vidéo à partir d’un audio
- [ ] Générer des avatars parlants
- [x] Supprimer automatiquement le fond d’une vidéo (27 décembre 2026, test `vague2 traits`)
- [x] Remplacer le fond d’une vidéo (27 décembre 2026, test `vague2 traits`)
- [ ] Effacer un objet dans une vidéo
- [x] Flouter les visages avec suivi automatique (27 décembre 2026, test `vague2 traits`)
- [ ] Augmenter la résolution vidéo par IA
- [ ] Restaurer des vidéos dégradées
- [ ] Appliquer des filtres vidéo génératifs
- [ ] Générer des transitions par IA
- [ ] Générer automatiquement des Reels
- [ ] Générer des mini-films
- [ ] Générer des vidéos publicitaires
- [ ] Générer des mouvements de caméra
- [ ] Modifier l’éclairage d’une vidéo
- [ ] Extraire un prompt d’une vidéo
- [x] Monter automatiquement plusieurs médias (sur le rythme de la musique) (27 décembre 2026, test `vague2 rythme`)

Références — [Éditeur vidéo IA](https://picsart.com/ai-video-editor/) · [Détourage vidéo](https://picsart.com/video-background-remover/) · [Suivi des visages](https://picsart.com/video-studio/face-blur/)

## 8. Audio et sous-titres

Art conserve ou coupe la piste d’origine et incruste des sous-titres importés en SRT ou VTT.

- [x] Importer sa propre musique (27 décembre 2026, test `montage couches`)
- [x] Parcourir une bibliothèque musicale intégrée (huit musiques et dix bruitages synthétisés) (27 décembre 2026, test `vague2 son`)
- [x] Ajouter une voix off (27 décembre 2026, test `ajouts diapo`)
- [x] Régler séparément le volume des pistes (27 décembre 2026, test `montage couches`)
- [x] Mixer plusieurs pistes audio (27 décembre 2026, test `montage couches`)
- [x] Extraire l’audio d’une vidéo (27 décembre 2026, test `ajouts son`)
- [x] Convertir un MP4 en MP3 (27 décembre 2026, test `ajouts son`)
- [ ] Transcrire automatiquement la parole en sous-titres
- [ ] Traduire automatiquement les sous-titres
- [ ] Doubler une vidéo dans une autre langue
- [ ] Synthétiser la parole à partir d’un texte
- [ ] Générer des voix par IA
- [x] Personnaliser l’apparence des sous-titres (27 décembre 2026, test `vague2 srt`)

Références — [Éditeur vidéo](https://picsart.com/video-editor/) · [Générateur de voix](https://picsart.com/ai-voice-generator/) · [Doublage](https://picsart.com/ai-models/seed-audio-1-5/)

## 9. Design et modèles

- [ ] Générateur de logos par IA
- [ ] Générateur d’affiches par IA
- [ ] Générateur de présentations
- [x] Générateur de calendriers (27 décembre 2026, test `vague2 design`)
- [ ] Générateur de modèles personnalisés
- [ ] Générateur de stories Instagram
- [ ] Générateur de photos de profil
- [x] Maquettes de produits (t-shirt, mug, affiche, téléphone) (27 décembre 2026, test `vague2 design`)
- [x] Simulation d’un visuel sur un t-shirt (27 décembre 2026, test `vague2 design`)
- [ ] Toile infinie
- [x] Saisie libre des dimensions exactes de la toile en pixels (27 décembre 2026, test `ajouts son`)
- [ ] Déclinaison automatique d’un design en plusieurs variantes
- [ ] **Partiel** — Collages libres avec compositions prédéfinies
- [ ] **Partiel** — Modèles classés par usage, événement et tendance
- [ ] **Partiel** — Élargir les formats prédéfinis pour les plateformes sociales

Référence — [Catalogue créatif](https://picsart.com/ai/)

## 10. Bibliothèque de ressources

| Ressource | Art au relevé | Picsart selon ses pages publiques |
|---|---|---|
| Stickers | 1 591 | Plus de 60 millions annoncés |
| Modèles | 12 | Des milliers |
| Polices | Quelques dizaines | Des centaines |
| Banque de photos | Aucune intégrée | Millions de ressources photo et vidéo |
| Banque vidéo | Aucune | Disponible |
| Bibliothèque musicale | Aucune | Disponible |

- [ ] Banque de photographies intégrée
- [ ] Banque de vidéos avec conditions de licence
- [ ] Accès aux ressources Getty Images
- [ ] Recherche de ressources en ligne depuis l’éditeur
- [ ] Stickers communautaires
- [ ] Bibliothèque de créations remixables
- [ ] Collections de contenus en tendance
- [ ] Modèles vidéo professionnels
- [ ] **Partiel** — Enrichir les fonds
- [ ] **Partiel** — Enrichir les textures
- [ ] **Partiel** — Enrichir les cadres
- [ ] **Partiel** — Enrichir les stickers
- [ ] **Partiel** — Enrichir les modèles

Références — [Application Android](https://play.google.com/store/apps/details?id=com.picsart.studio&hl=en) · [Offres de Picsart](https://picsart.com/pricing/)

## 11. Traitement par lot

Art applique déjà des réglages, des filtres, des formats et des filigranes à une série de photos, puis exporte un ZIP.

- [x] Détourer plusieurs photos automatiquement (27 décembre 2026, test `ajouts lot`)
- [x] Supprimer ou remplacer les arrière-plans en masse (27 décembre 2026, test `ajouts lot`)
- [ ] Générer des fonds par IA en série
- [ ] Améliorer plusieurs photos par IA en une opération
- [x] Appliquer une rotation ou un retournement en masse (27 décembre 2026, test `ajouts lot`)
- [ ] Mettre en scène plusieurs produits automatiquement
- [x] Décliner un visuel en plusieurs formats simultanément (27 décembre 2026, test `ajouts son`)

Référence — [Batch Photo Editor](https://picsart.com/batch-photo-editor/)

## 12. Export et conversion

Art exporte déjà en JPEG, PNG et WebP avec une limite de poids facultative pour JPEG et WebP. Les conversions vidéo ci-dessous désignent des outils dédiés indépendants du choix automatique de format du navigateur.

- [ ] Exporter un projet en PDF
- [x] JPG vers PDF (27 décembre 2026, test `ajouts pdf`)
- [x] PNG vers PDF (27 décembre 2026, test `ajouts pdf`)
- [x] PDF vers JPG (27 décembre 2026, test `ajouts pdf`)
- [x] Vectorisation PNG vers SVG (27 décembre 2026, test `vague2 convertir`)
- [x] Conversion dédiée HEIC vers JPG (27 décembre 2026, test `vague2 convertir`)
- [ ] **Partiel** — Conversion dédiée MOV vers MP4, si le navigateur sait lire le fichier
- [ ] **Partiel** — Conversion dédiée MKV vers MP4, si le navigateur sait lire le fichier
- [x] Conversion dédiée WebM vers MP4 (27 décembre 2026, test `vague2 convertir`)
- [x] Fusionner des PDF (27 décembre 2026, test `ajouts pdf`)
- [x] Scinder des PDF (27 décembre 2026, test `ajouts pdf`)
- [x] Compresser des PDF (27 décembre 2026, test `vague2 fichiers`)
- [ ] Convertir Word, Excel et PowerPoint vers PDF
- [ ] Convertir un PDF en Word

Références — [Quicktools](https://tools.picsart.com/) · [Formats et offres](https://picsart.com/pricing/)

## 13. Cloud et projets

Les projets d’Art restent dans le profil du navigateur. La connexion à un compte ne synchronise pas les projets. Une évolution sur ce point toucherait la promesse de traitement local et la confidentialité des photos.

- [ ] Sauvegarder les projets sur le serveur
- [ ] Synchroniser les projets entre téléphone et ordinateur
- [ ] Fournir un espace de stockage personnel en ligne
- [ ] **Partiel** — Accéder aux mêmes fichiers depuis plusieurs appareils. **Sauvegarde** transfère tout par un fichier, sans synchronisation.
- [ ] Gérer les ressources partagées d’une équipe
- [ ] Créer des équipes
- [x] Créer des kits de marque (27 décembre 2026, test `vague2 design`)
- [x] Regrouper logos, couleurs et polices d’une marque (27 décembre 2026, test `vague2 design`)
- [ ] Gérer plusieurs identités visuelles
- [ ] **Partiel** — Gestion des comptes et des espaces utilisateurs. Art dispose déjà d’un accès administrateur et d’une connexion Google sur liste autorisée.

Référence — [Comparatif des offres](https://picsart.com/pricing/)

## 14. Communauté et réseau social

Art conserve déjà des recettes Replay et des stickers personnels en local.

- [ ] Créer un profil public de créateur
- [ ] Publier des créations
- [ ] Parcourir un fil d’actualité
- [ ] Parcourir une page Découvrir
- [ ] S’abonner à des créateurs
- [ ] Suivre des hashtags
- [ ] Rechercher des créateurs
- [ ] Rechercher des créations publiques
- [ ] Consulter les tendances et hashtags populaires
- [ ] Recevoir des notifications d’activité
- [ ] Remixer les créations d’autres utilisateurs
- [ ] Publier ses Replay
- [ ] Utiliser les Replay de la communauté
- [ ] Rejoindre des communautés thématiques de type Spaces
- [ ] Participer à des concours créatifs
- [ ] Voter pour des créations
- [ ] Attribuer des récompenses de concours
- [ ] Participer à des campagnes rémunérées
- [ ] Publier et partager ses stickers personnalisés

Références — [Découverte](https://support.picsart.com/hc/en-us/articles/35449622554141-How-to-navigate-the-home-page-and-discover-section-on-Picsart) · [Spaces](https://support.picsart.com/hc/en-us/articles/10966324422429-What-are-Spaces) · [Concours](https://support.picsart.com/hc/en-us/articles/34832256087325-How-to-participate-in-Picsart-challenges) · [Earn](https://picsart.com/earn/)

## 15. Marketing et commerce en ligne

- [ ] Générer des photos de produits
- [ ] Générer des décors commerciaux
- [ ] Générer des campagnes publicitaires
- [ ] Générer des publicités avec avatars
- [ ] Générer du contenu de type UGC
- [ ] Décliner une publicité en variantes
- [ ] Adapter automatiquement des visuels en plusieurs langues
- [ ] Générer des noms d’entreprise
- [ ] Générer des descriptions commerciales
- [ ] Générer des textes publicitaires
- [ ] Générer des profils d’audiences marketing
- [ ] Automatiser la création de campagnes dans un studio marketing

Référence — [Picsart AI](https://picsart.com/ai/)

## 16. Assistants IA et automatisation

La collaboration en temps réel ci-dessous concerne Picsart Flow. Sa disponibilité dans l’éditeur classique reste à vérifier séparément.

- [ ] Assistant conversationnel de type Aura
- [ ] Modifications successives par conversation
- [ ] Historique des conversations créatives
- [ ] Partage de sessions de création IA
- [ ] Agents spécialisés en graphisme
- [ ] Agents spécialisés en montage vidéo
- [ ] Agents spécialisés en identité visuelle
- [ ] Agents spécialisés en traduction et localisation
- [ ] Éditeur visuel de workflows de type Flow
- [ ] Enchaînement automatique de plusieurs modèles IA
- [ ] Comparaison des résultats de plusieurs modèles
- [ ] Workflows réutilisables avec différentes entrées
- [ ] Collaboration en temps réel dans les workflows
- [ ] Commentaires et réponses sur les workflows
- [ ] Partage des workflows par lien
- [ ] API publique de traitement d’images
- [ ] Serveur MCP
- [ ] Interface en ligne de commande

Références — [Agents](https://picsart.com/ai-agents/) · [Collaboration dans Flow](https://picsart.com/blog/picsart-flows-new-collaboration-feature/) · [API](https://docs.picsart.io/) · [CLI et MCP](https://picsart.com/pricing/)

## Bilan qualitatif au 26 décembre 2026

| Couverture estimée | Domaines |
|---|---|
| Très bonne | Retouche photo classique, filtres et effets |
| Bonne | Dessin, pinceaux, calques, composition, retouche du visage, détourage, suppression d’objets et collages |
| Intermédiaire | Traitement par lot, typographie, montage vidéo, audio et PDF (mis à jour le 27 décembre) |
| Basique ou limitée | Bibliothèque de ressources |
| Absente | Génération par prompt, IA vidéo, synchronisation cloud, communauté, agents et automatisation avancée |

Les plus grands écarts concernent l’IA générative, le catalogue de ressources, le cloud et la communauté. Ce bilan est une appréciation qualitative, sans score de parité.
