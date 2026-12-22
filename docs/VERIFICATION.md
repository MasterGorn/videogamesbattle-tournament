# Vérifications du 22 décembre 2026

Depuis la racine du dépôt sous Node.js 24, exécuter `npm ci`, `npm run check` et `npm test`.

Le catalogue source comprend 256 fiches avec jaquette. Le serveur du tournoi retient les 250 premières pour commencer. Les six autres fiches du fichier source ne sont pas des qualifiés automatiques.

## Contrôles automatisés

- Les trois premiers candidats qui atteignent chacun 2 501 soutiens sont retenus. Le quatrième soutien d’un compte est refusé. Retirer un soutien reste possible avant qualification et avant la clôture des places communautaires.
- Les trois années réservées gardent leurs poules quelle que soit la chronologie des annonces. Les tests simulent les années futures. Aucun lauréat fictif n’est chargé par le serveur.
- Les 854 duels ouverts deviennent 875 lorsque seuls les trois élus ont rejoint la sélection, puis 896 une fois les trois GOTY ajoutés. Le passage à 128 qualifiés attend les 896 quotas. Les tests couvrent les critères de départage, le double tableau, la seconde finale éventuelle et la reprise de la base.
- Les tests HTTP vérifient la connexion par lien local, les votes, l’export, la confidentialité des scores, les nominations et les droits d’administration.
- Les tests de l’accès privé vérifient les refus sans clé et sans mot de passe, les origines externes, les cookies modifiés, les accès directs aux fichiers, la déconnexion et les votes de deux sessions.
- Les tests Blob simulent le stockage distant, les écritures concurrentes, les erreurs, les restaurations incomplètes et le nettoyage des fichiers de travail.

## Recette locale

Exécuter `npm run preview` puis ouvrir l’adresse locale et saisir le mot de passe temporaire du terminal. Vérifier l’accès à une page interne, les trois soutiens, le vote en duel et le bouton Quitter. Dans une fenêtre sans cookie, vérifier le refus de `/api/state`, `/app.js` et `/covers/astro-bot.webp`.

Un test dans Chromium a parcouru ces étapes sur le serveur privé local avec des fenêtres de 390 et 1 390 pixels de large. Il ne couvre ni des téléphones physiques ni le comportement du domaine de production.

La suite locale ne valide pas les comptes de service, les DNS, le stockage Vercel distant, les messages Resend, Turnstile ou la charge d’une édition publique. Ces contrôles se font sur l’environnement concerné.
