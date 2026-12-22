# Video Games Battle

**256 légendes. Une seule couronne.**

Le tournoi réunit **250 jeux présélectionnés, 3 jeux élus par la communauté et les 3 GOTY de 2027, 2028 et 2029**. Les premiers duels s’ouvrent pendant les propositions. L’édition reste privée sur les deux configurations de production prévues dans ce dépôt.

## Essayer le tournoi

Depuis la racine du dépôt, avec Node.js 24 recommandé (minimum déclaré dans [package.json](package.json) de 22.13.0) et npm, installer les dépendances et lancer les contrôles.

```bash
npm ci
npm run check
npm test
```

Choisir ensuite une des deux commandes.

| Commande | Adresse par défaut | Utilisation |
| --- | --- | --- |
| `npm run preview` | [127.0.0.1:3100](http://127.0.0.1:3100) | Tester le parcours sous mot de passe. Le terminal affiche un nouveau mot de passe temporaire à chaque démarrage. |
| `npm start -- --host 127.0.0.1` | [localhost:3000](http://localhost:3000) | Tester le serveur complet. En développement sans configuration Resend, saisir une adresse fictive puis utiliser le bouton de connexion locale. |

Les deux commandes utilisent des bases locales distinctes par défaut. L’aperçu conserve ses essais dans `runtime/private-preview/`. Le serveur complet utilise `DATA_DIR`, qui vaut `runtime/` par défaut. Garder les essais locaux sur la boucle locale. Ouvrir directement `public/index.html` ne démarre ni l’API ni les votes.

## Quel mode utiliser en ligne ?

| | Recette privée Vercel | Serveur Node.js persistant |
| --- | --- | --- |
| Point d’entrée | [api/index.js](api/index.js) | [src/server.mjs](src/server.mjs) |
| Accès | Mot de passe partagé et identité temporaire par session | Mot de passe en production, puis compte par e-mail pour voter |
| Données | Instantané SQLite dans un stockage Vercel Blob privé, limité à 16 Mio par le code | Fichier SQLite sur le disque persistant du serveur |
| Usage | Essais de propositions, soutiens et duels entre testeurs | Édition avec comptes, administration, sauvegardes et suivi des seuils |
| Attribution des GOTY | Indisponible | Formulaire dans `/admin` ou commande `npm run tournament:goty` |

La recette crée une nouvelle identité à chaque connexion. Elle ne permet pas de dédupliquer les personnes. Ses votes restent séparés de l’édition avec comptes. **Le passage à un tournoi public nécessite une modification explicite du contrôle d’accès** et une validation de l’infrastructure. Retirer simplement `VGB_ACCESS_KEY` bloque l’accès en production.

Voir le [guide de déploiement](docs/DEPLOIEMENT.md) pour le mot de passe, les variables à configurer, les vérifications du domaine et les limites de chaque mode.

## Comment les 256 places sont-elles attribuées ?

| Rangs | Attribution | Ouverture des duels |
| --- | --- | --- |
| 1 à 250 | 250 premières fiches du catalogue de référence | 854 duels à l’initialisation |
| 251 à 253 | Les trois premiers titres qui atteignent chacun **2 501 soutiens** | 7 duels par qualification |
| 254 | GOTY 2027 | 7 duels à l’attribution |
| 255 | GOTY 2028 | 7 duels à l’attribution |
| 256 | GOTY 2029 | 7 duels à l’attribution |

Chaque compte peut proposer des titres absents de la sélection et **soutenir trois propositions au maximum**. Il peut retirer un soutien tant que le jeu n’est pas élu et que les propositions restent ouvertes. À la troisième qualification, les propositions et les soutiens ferment.

L’administrateur enregistre chaque GOTY après vérification de l’annonce officielle. Le serveur vérifie notamment l’année et le format du lien HTTPS. Il ne consulte pas le lien pour authentifier le palmarès. La place reste libre en attendant l’attribution. Aucun lauréat futur n’est prérempli.

- Si le lauréat figurait parmi les propositions encore non qualifiées, son attribution libère les soutiens et laisse les trois places communautaires disponibles pour des jeux distincts.
- Si le jeu fait déjà partie des 250 présélectionnés, des élus ou des GOTY attribués, le moteur refuse le doublon. Le choix d’un éventuel remplaçant reste une décision éditoriale.
- Chaque nouvelle attribution conserve les rangs, les duels et les votes déjà ouverts. Il y a 854 + 6 × 7 = **896 duels de poule** lorsque la sélection est complète.

**Conséquence sur le calendrier** — la phase finale doit attendre le GOTY 2029, les cinq autres attributions et le seuil de voix de chacun des 896 duels. Il n’y a pas de date de clôture garantie. Les règles et les cas de reprise sont vérifiables dans [le moteur](src/tournament.mjs) et [ses tests GOTY](tests/goty.test.mjs).

## Poules et phase finale

Le tirage en serpentin répartit les jeux dans **32 poules de 8**. Chaque poule reçoit un jeu de chacune des huit tranches de 32 rangs. La poule 01 réunit les rangs 1, 64, 65, 128, 129, 192, 193 et 256. Chaque jeu dispute sept duels. Un compte peut voter une seule fois par duel. Les voix de chaque camp restent masquées dans la fiche du duel ouvert jusqu’au vote de ce compte.

| Situation | Résultat |
| --- | --- |
| Plus de 55 % des voix en poule | 3 points au vainqueur, 0 au perdant |
| Plus de 50 % et jusqu’à 55 % inclus | 2 points au vainqueur, 1 au perdant |
| Égalité à la clôture des poules | 0 point chacun |
| Un duel de poule atteint 10 000 voix | Son cercle devient orange et le vote reste ouvert |
| Les 896 duels de poule ont chacun au moins 10 000 voix | Clôture simultanée des poules |
| Phase finale | Clôture après au moins 14 jours, 10 000 votes et une majorité stricte. Une égalité prolonge le duel. |

Le classement se fait aux points, puis au nombre total de voix reçues par le jeu, puis au meilleur rang initial. Dès que les 28 duels d’une poule atteignent le seuil, ses quatre premiers apparaissent dans le tableau provisoire. Le classement peut évoluer jusqu’à la clôture collective.

Les **128 qualifiés** jouent en double élimination. Une deuxième défaite élimine le jeu. Si le finaliste repêché gagne la grande finale, une seconde finale démarre avec son propre délai de 14 jours et son propre seuil de 10 000 votes. Le serveur Node.js continu vérifie les clôtures toutes les cinq secondes et à chaque vote.

Le minimum de bulletins de duel est de 896 × 10 000 = **8 960 000** en poules et de 254 × 10 000 = **2 540 000** en phase finale. Cela donne **11 500 000** bulletins au total, ou **11 510 000** avec la seconde finale. Ces chiffres excluent les soutiens aux propositions. Ils comptent les votes sur l’ensemble des duels, une même personne pouvant participer à plusieurs duels. Ils ne constituent pas une mesure de capacité du serveur.

## Catalogue et interface

Le [catalogue de référence](data/games.json) conserve 256 fiches pour la traçabilité et la validation. Le moteur de cette édition charge uniquement les **250 premières** comme présélection. Les six dernières fiches historiques n’occupent aucune des places réservées.

L’[instantané éditorial du 11 novembre 2026](docs/README-DONNEES.md) documente la sélection à partir des notes de presse Metacritic, les regroupements des rééditions, les exclusions et les départages. L’année et la plateforme correspondent à la version retenue. La couverture des sources est limitée aux fiches consultées. Consulter [la méthode](data/catalogue-metadata.json), [les regroupements](data/deduplication.json) et [les sources](data/sources.json).

L’interface propose huit langues, le catalogue, les favoris locaux, le suivi des duels et le tableau. Sur le serveur complet, les annonces et les sponsors se configurent par langue dans `ADS_JSON` et `SPONSORS_JSON`. La recette privée transmet des listes vides pour ces emplacements.

## Références du projet

- [Accès protégé](src/access.mjs), [parcours de recette](src/preview.mjs) et [stockage privé](src/preview-store.mjs).
- [Administration en ligne de commande](scripts/admin.mjs), [validation du catalogue](scripts/validate-data.mjs) et [tests automatisés](tests/).
- [Provenance des jaquettes](data/assets.json) et [licences des polices Inter et Barlow Condensed](docs/licenses/). Les illustrations et les marques restent la propriété de leurs ayants droit. Le projet est indépendant de Metacritic.
