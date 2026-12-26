# Art pour Android

L’APK lance https://art.shanouhar.fr dans une Trusted Web Activity. Le navigateur vérifie la signature avec /.well-known/assetlinks.json. Sans prise en charge, le site s’ouvre dans le navigateur. Les comptes et projets restent liés au profil de ce navigateur.

Pour reconstruire, monter dans un conteneur JDK 17 le répertoire android dans /work, le SDK Android 34 dans /sdk, static/icons/512.png dans /icon.png, static dans /public et le répertoire privé de signature dans /sign. Exécuter sh /work/build.sh. Conserver art.p12 et password hors du dépôt pour signer les mises à jour. Incrémenter le code de version à chaque diffusion.
