# Votes officiels avec Gmail sur OVH

Cette édition utilise Apache et PHP 8.4. Le fichier `.htaccess` dirige toutes les requêtes vers `index.php`. Garder le dossier frère `.vgb-tournoi-private` hors de la racine Web et ne jamais exposer directement `public/` ou les fichiers de configuration.

## Accès au tournoi

1. Le mot de passe ouvre la page de connexion Google. L’empreinte bcrypt reste dans `access.hash`. Une nouvelle empreinte ou un changement de client OAuth invalide les sessions. Le mécanisme de première installation reste verrouillé sur une installation existante.
2. Le bouton Google Identity Services utilise un [client OAuth Web](https://developers.google.com/identity/gsi/web/guides/get-google-api-clientid) avec l’origine JavaScript autorisée `https://www.videogamesbattle.com`. Le domaine sans www redirige vers cette origine. En mode de test Google, vérifier l’audience autorisée dans la console. L’identifiant public se trouve dans `google.php`. La variable `VGB_GOOGLE_CLIENT_ID` a priorité, puis le fichier privé `google-client-id.txt`. Aucun secret client ou accès aux messages Gmail n’est utilisé.
3. Le serveur [vérifie le jeton](https://developers.google.com/identity/gsi/web/guides/verify-google-id-token) avec les certificats publics de Google, l’audience, l’émetteur, les dates et un nonce lié à la session de dix minutes pour la connexion. Il exige une adresse vérifiée en `@gmail.com`. Le cookie de session HTTPS/HttpOnly reste valable au plus douze heures. Ni le jeton ni l’adresse réelle ne sont enregistrés dans la base.
4. L’identité de vote est dérivée de `sub`, identifiant Google stable. L’unicité couvre un compte par duel. Une personne disposant de plusieurs comptes peut encore utiliser chacun d’eux. Le PHP de cette branche s’applique au tournoi OVH, les autres serveurs de démonstration et d’administration restent indépendants.

## Intégrité des votes

- Conserver le fichier SQLite existant `official.sqlite` hors du dépôt. Les bulletins dans `votes` ont pour clé primaire `(user_id,match_id)`. La transaction `BEGIN IMMEDIATE` écrit le bulletin et incrémente le score dans `matches` ensemble. Les points des poules sont calculés à partir de ces scores. Seuls les favoris et la langue utilisent le stockage local du navigateur.
- Les anciens cookies de vote ne permettent plus de voter. Si le navigateur d’origine présente son ancien cookie, son utilisateur peut confirmer le rattachement au compte Gmail choisi. Vérifier ce choix avant de poursuivre sur un appareil partagé. Le transfert réaffecte les bulletins, propositions et soutiens en une transaction, sans recalculer ni incrémenter les scores. Un conflit de duel, de soutien ou de quota interrompt le transfert. Sans cookie, les anciens bulletins restent comptabilisés sans rattachement automatique.
- Ne pas importer les essais de `rehearsal.sqlite`. Les règles prévoient trois soutiens par compte, un seuil de 2 501 voix et trois places GOTY réservées. Les opérations du serveur Node restent séparées.

## Contrôles de livraison

- Utiliser Node 24, PHP 8.1 ou ultérieur avec OpenSSL, PDO SQLite, mbstring et cURL ou les flux HTTPS. Le serveur doit pouvoir joindre `https://www.googleapis.com/oauth2/v1/certs`. Le cache des certificats respecte la durée indiquée par Google. Pour la bibliothèque PHP, consulter [sa version et sa licence](third_party/php-jwt/SOURCE.md).
- Exécuter `npm ci`, `npm run check` et `npm test`. Définir `PHP_BIN` au besoin et vérifier qu’aucun test PHP n’est ignoré. Les tests de connexion utilisent des clés éphémères et des bases jetables, sans requête Google.
- Déployer la branche vérifiée depuis le Manager OVH uniquement pour le répertoire du tournoi. Vérifier le mot de passe, le bouton Google sur le domaine canonique, le refus de l’API avant connexion et la reprise du profil sur un second appareil. Ne pas ajouter de vote fictif à la base officielle.
