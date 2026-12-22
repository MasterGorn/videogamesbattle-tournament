# Recette privée sur OVH

Cette branche déploie le site sur un hébergement mutualisé Apache / PHP 8.4. Elle reprend l’interface et le catalogue du tournoi. Apache doit appliquer le fichier `.htaccess` à la racine du dossier Git, sans exposer `public/` séparément.

- Le contrôleur `index.php` exige HTTPS et un mot de passe. Le dossier privé frère du répertoire Git contient l’empreinte bcrypt, les compteurs de tentatives et la base SQLite de recette. Ne pas rendre ce dossier accessible sur le Web.
- La première installation utilise deux valeurs aléatoires indépendantes. Seule l’empreinte d’un jeton de mise en service à usage unique figure dans le code. Une fois la configuration créée, l’initialisation est verrouillée. Pour réinitialiser l’accès, remplacer le fichier d’empreinte par une nouvelle valeur bcrypt via un accès autorisé à l’hébergement. Le changement invalide les sessions.
- La recette utilise une identité temporaire par session. Les votes sont séparés de l’édition publique. Le serveur PHP applique les trois soutiens par personne connectée, le seuil de 2 501 voix et la réservation des trois GOTY. L’administration, l’envoi d’e-mails et le tableau final complet restent sur le serveur Node de l’édition avec comptes.
- Garder sur ce site une branche vérifiée. Après une mise à jour, lancer le déploiement Git depuis le Manager OVH du site du tournoi, puis vérifier l’accès aux pages, à une image et à l’API sans et avec une session. Un échec de configuration doit bloquer l’accès.
- Pour valider le moteur, utiliser `npm ci`, `npm run check`, puis `npm test` sous Node 24 avec PHP 8.1 ou ultérieur, PDO SQLite et mbstring. Le test de parité utilise le binaire `php` ou celui désigné par `PHP_BIN`. L’extension intl améliore la normalisation des noms de jeu.
