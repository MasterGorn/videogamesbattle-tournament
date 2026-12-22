# Déployer le tournoi en accès privé

Le dépôt prévoit deux usages. **Vercel héberge une recette avec des identités temporaires.** Le serveur Node.js continu gère les comptes, l’administration et l’édition avec une base persistante. Les deux modes exigent le mot de passe en production. Ce guide décrit la configuration à appliquer. L’état réel de l’hébergement et des domaines doit être contrôlé séparément.

## Préparer le code et l’accès

À la racine du dépôt, utiliser Node.js 24 et exécuter les contrôles avec le fichier de verrouillage fourni.

```bash
npm ci
npm run check
npm test
```

[Le contrôle d’accès](../src/access.mjs) attend dans `VGB_ACCESS_KEY` **l’empreinte SHA-256 du mot de passe**, sous la forme de 64 caractères hexadécimaux minuscules. Générer localement un mot de passe aléatoire d’au moins 18 octets encodés en base64url. Exécuter cette commande dans un terminal privé, sans journalisation ni capture.

```bash
node -e "const c=require('node:crypto'),p=c.randomBytes(24).toString('base64url');console.log('Mot de passe',p);console.log('VGB_ACCESS_KEY',c.createHash('sha256').update(p).digest('hex'))"
```

Enregistrer le mot de passe dans un gestionnaire de mots de passe et renseigner uniquement la valeur hexadécimale dans la variable serveur. **Garder les deux valeurs secrètes.** L’empreinte sert également à signer les sessions. Ne rien intégrer au dépôt, aux fichiers publics, aux URL ou aux journaux de construction. Générer une paire distincte par environnement. Pour invalider les sessions existantes, changer la clé et redémarrer ou redéployer les instances concernées.

La session d’accès dure 12 heures. Son cookie signé est lié à l’origine du site et porte les attributs `HttpOnly`, `Secure` en HTTPS et `SameSite=Lax`. La limite des tentatives de mot de passe est en mémoire par instance. Elle ne s’applique donc pas globalement à toutes les instances.

Pour un essai sur son poste, `npm run preview` génère sa propre paire temporaire et écoute par défaut sur [127.0.0.1:3100](http://127.0.0.1:3100). La base locale reste dans `runtime/private-preview/` d’un démarrage à l’autre.

## Recette privée sur Vercel

1. Créer ou sélectionner un projet Vercel dédié au dépôt `MasterGorn/videogamesbattle-tournament`. Conserver séparément le projet et le dépôt du jeu d’échecs.
2. Choisir Node.js 24. Conserver [vercel.json](../vercel.json) et la racine du dépôt. Le répertoire de sortie `private-output` doit rester vide. Les fichiers de `public/` sont inclus dans la fonction. Une publication statique de ce répertoire contournerait le contrôle d’accès.
3. Définir `VGB_ACCESS_KEY` dans les variables serveur de chaque environnement à tester. Sans empreinte valide, [la fonction](../api/index.js) renvoie une erreur 503.
4. Connecter un stockage **Vercel Blob privé** dédié à la recette. Le SDK utilise les identifiants OIDC de l’environnement avec `BLOB_STORE_ID`, ou `BLOB_READ_WRITE_TOKEN` si la connexion utilise un jeton de lecture-écriture. Vérifier les droits de chaque environnement. Les identifiants doivent rester côté serveur.
5. Déployer d’abord à une adresse propre au projet et effectuer les contrôles ci-dessous. Tester à nouveau après toute modification des variables ou des domaines.

### Comment les données de test sont-elles conservées ?

[Le serveur de recette](../src/preview.mjs) crée une identité par session. Les testeurs peuvent voter, proposer un jeu, soutenir des titres et exporter les données de la session. Une nouvelle connexion reçoit une nouvelle identité. Les comptes e-mail, Turnstile, l’administration et l’attribution des prix ne font pas partie de cette recette.

[Le stockage](../src/preview-store.mjs) lit l’instantané SQLite sans cache à chaque appel qui utilise le tournoi. Il travaille dans un répertoire temporaire puis enregistre les écritures sous condition de version. Les lectures seules ne créent pas d’objet distant. Le premier enregistrement interdit tout écrasement. Une mise à jour utilise l’ETag lu avec `ifMatch`.

- La clé est `vgb/private-preview/v1/<environnement>/tournament.sqlite`. Les valeurs de `VERCEL_ENV` reconnues sont `production` et `preview`. Les autres valeurs utilisent `development`. Les déploiements d’un même environnement partagent le même instantané dans le même stockage.
- En cas de conflit 409, actualiser la page et vérifier l’état avant de réessayer. En cas d’erreur 503, vérifier la configuration du stockage, les droits et la taille de l’objet. Conserver l’objet existant pour le diagnostic.
- La limite applicative est **16 Mio** par instantané. Le transfert du fichier entier et les conflits d’écriture réservent cette architecture à un petit groupe de testeurs. Les tests de stockage utilisent un client simulé. Ils ne valident pas les identifiants Vercel ni le trafic réel.

### Contrôles avant et après le changement de domaine

- Dans une session vierge, `/` et `/propositions` doivent afficher le formulaire. L’application renvoie 401 pour ces pages et bloque également `/api/state`, `/app.js` et `/assets/icon.png`. Vérifier les en-têtes `Cache-Control` et `X-Robots-Tag`. La clé et le mot de passe ne doivent pas apparaître dans les réponses.
- Essayer un mot de passe incorrect puis le bon. Vérifier le retour vers la page demandée, l’accès aux jaquettes, les trois places communautaires et les trois années réservées.
- Effectuer un vote de test, recharger la page et vérifier sa conservation. Vérifier qu’un second vote sur le même duel est refusé pour la session. Se déconnecter et contrôler que l’accès est à nouveau bloqué.
- Avant de réaffecter `www.videogamesbattle.com`, donner au jeu d’échecs une adresse distincte sur son projet existant, puis vérifier son HTTPS, son chargement et le démarrage d’une partie. Conserver son déploiement et noter l’affectation initiale du domaine pour pouvoir la rétablir.
- Affecter le domaine du tournoi uniquement après ces vérifications. Refaire les contrôles d’accès sur l’adresse définitive et vérifier les redirections du domaine sans `www`. En cas de problème, rétablir l’affectation précédente et conserver les deux projets.

## Serveur Node.js continu avec comptes

Prévoir un processus Node.js continu sur un serveur avec disque persistant. Utiliser une base dédiée dans un répertoire privé hors du dépôt. Écarter les bases locales et les instantanés Blob de la recette. La configuration de [src/server.mjs](../src/server.mjs) se fait dans l’environnement serveur ou dans un fichier `.env` privé à partir de [.env.example](../.env.example).

| Variable | Valeur à prévoir |
| --- | --- |
| `NODE_ENV` | `production` |
| `VGB_ACCESS_KEY` | Empreinte secrète générée ci-dessus. Son absence bloque le démarrage en production. |
| `PUBLIC_ORIGIN` | Origine HTTPS exacte utilisée par les visiteurs, sans chemin |
| `DATA_DIR` | Chemin du répertoire persistant qui contient `tournament.sqlite` |
| `APP_SECRET` et `ADMIN_KEY` | Deux secrets indépendants d’au moins 32 caractères, distincts de la clé d’accès |
| `RESEND_API_KEY` et `MAIL_FROM` | Identifiants d’envoi et expéditeur vérifié pour les liens de connexion |
| `TURNSTILE_SITE_KEY` et `TURNSTILE_SECRET_KEY` | Clés du widget autorisé sur le domaine pour les actions `login` et `vote` |
| `CONTACT_EMAIL` | Contact de l’exploitant à afficher aux visiteurs |
| `TRUST_PROXY` | `0` par défaut. Utiliser `1` uniquement derrière un proxy maîtrisé qui remplace `X-Forwarded-For`. |

Pour chaque secret d’application ou d’administration, générer une valeur indépendante via `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"` dans un terminal privé. Conserver `APP_SECRET` pendant toute l’édition, car il sert à retrouver l’identifiant associé à une adresse e-mail.

Sur le serveur, lancer `npm start -- --host 127.0.0.1` derrière un proxy HTTPS et prévoir un redémarrage automatique. L’alternative Docker utilise `docker compose up -d --build` et le [volume nommé de Compose](../compose.yaml) monté sur `/app/runtime`. Faire passer toutes les requêtes par le serveur, y compris les ressources statiques. Le contrôle d’accès s’applique également à `/health`.

**Une base vierge ouvre automatiquement les propositions et 854 duels.** La commande historique `tournament:start` vise la phase `setup`. Cette édition démarre directement en phase `community` et n’a pas besoin de cette commande. Vérifier l’envoi et l’ouverture du lien e-mail dans le même navigateur, Turnstile, les restrictions de vote et l’accès administrateur avant toute ouverture plus large.

### Attribuer un GOTY

Après publication et vérification de l’annonce officielle, ouvrir `/admin` avec la clé d’administration ou utiliser la commande ci-dessous sur le serveur qui contient la base. Remplacer les paramètres par les valeurs vérifiées.

```bash
npm run tournament:status
npm run backup
npm run tournament:goty -- "$ANNEE_PRIX" "$TITRE" "$PLATEFORME" "$ANNEE_SORTIE" "$URL_OFFICIELLE_HTTPS"
npm run tournament:status
```

Le moteur accepte 2027, 2028 et 2029, à partir de l’année correspondante en UTC. L’année de sortie doit être comprise entre 1950 et l’année du prix. L’attribution est définitive et ouvre sept duels. Une proposition encore non élue pour ce jeu est retirée et les soutiens sont libérés. Si un titre est déjà qualifié, l’attribution est refusée en attendant une décision éditoriale. Les poules ne peuvent se clore qu’après les trois élections, les trois attributions et les 896 quotas de vote atteints.

### Sauvegardes et changements d’édition

[La commande de sauvegarde](../scripts/admin.mjs) place une copie cohérente de SQLite dans `DATA_DIR/backups/`. Conserver également une copie protégée hors du serveur et tester sa restauration sur une autre base. Sous Docker, exécuter `docker compose exec vgb node scripts/admin.mjs backup`.

Pour restaurer, arrêter le processus, conserver l’ensemble des fichiers actuels et placer la sauvegarde dans un répertoire vide sous le nom `tournament.sqlite`. Redémarrer avec ce répertoire comme `DATA_DIR` et vérifier les résultats. Ne pas réutiliser d’anciens journaux `-wal` ou `-shm` avec la sauvegarde.

Avant une mise à jour, sauvegarder l’édition avec la version existante. Le moteur refuse une ancienne édition comptant plus de trois jeux élus, plus de trois soutiens par compte, ou des résultats d’un format sans places réservées. Conserver la base intacte et choisir un nouveau `DATA_DIR` pour une nouvelle édition. Contrôler tout changement de catalogue avec `npm run check`.

Le serveur continu reste protégé en production. Avant une édition publique, prévoir une décision explicite sur le contrôle d’accès, des essais de charge, les mentions de l’exploitant, le traitement des données et la restauration des sauvegardes. Éviter les instances qui enregistreraient des votes dans des bases indépendantes.

## Références techniques

- [Configuration Vercel](../vercel.json), [contrôle de l’accès privé](../src/access.mjs), [tests d’accès](../tests/private.test.mjs) et [tests du stockage](../tests/preview-store.test.mjs).
- Vercel, [stockage privé](https://vercel.com/docs/vercel-blob/private-storage) et [SDK JavaScript Vercel Blob](https://vercel.com/docs/vercel-blob/using-blob-sdk), consultés le 22 décembre 2026.
