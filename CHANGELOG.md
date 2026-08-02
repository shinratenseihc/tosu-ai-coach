# Historique des versions

Les changements importants de TOSU AI Coach sont documentés ici.

## Non publié

### Ajouté

- Onglet de découvertes en ligne basé sur la recherche officielle osu! API v2.
- Recommandations limitées à la zone d’étoiles du joueur, avec exclusion des maps déjà jouées localement ou présentes dans son top 100.
- Cache de dix minutes et consentement explicite dans le profil joueur.
- Export et import portables des statistiques, de la progression et des réglages non secrets.
- Sauvegarde automatique des données actuelles avant chaque import.
- Personnalité Pote équilibré désormais sarcastique par paliers d’accuracy : léger dès 95%, plus mordant entre 90% et 95%, full force sous 90%, avec reconnaissance humoristique des gains de PP.
- Intensité du Pote équilibré adaptée au gain de PP par paliers ; au-delà de +50 PP, il célèbre le run comme un pote complètement surexcité.

## 0.4.0 — 2026-07-30

### Ajouté

- Sortie du coach au choix dans l’overlay TOSU ou directement dans le chat Twitch.
- Connexion Twitch simplifiée avec OAuth Device Code, détection automatique du compte et renouvellement des jetons.
- Découpage anti-spam des conseils longs dans Twitch ; le mode Roast reste volontairement dans un seul message.
- Sélecteur de langue indépendant de la langue de Windows.
- Personnalité « Roast sanglant » dédiée au divertissement, avec mémoire des huit dernières sorties pour varier les blagues.

### Modifié

- Le mode Roast utilise un prompt indépendant du coaching : aucun conseil, un seul message court et une limite stricte de 500 caractères.
- Les secrets Twitch sont stockés localement, masqués dans l’API et exclus des logs.
- Les mises à jour partielles de configuration préservent désormais les champs non envoyés.

### Tests

- Couverture portée à 105 tests, incluant OAuth Twitch, renouvellement, découpage des messages, choix de langue et règles du mode Roast.

## 0.3.1 — 2026-07-22

### Corrigé

- Accès cross-origin limité à la lecture de l’état par l’overlay ; les actions refusent désormais les origines web externes.
- Routes d’analyse et d’aperçu limitées aux requêtes `POST`.
- Options de recommandations et de mises à jour en ligne désactivées dans le dashboard tant qu’elles ne sont pas disponibles.

### Modifié

- Vérification syntaxique automatique de tous les fichiers JavaScript du projet.
- Validation de configuration, gestion de l’état, limitation des rapports et client osu! centralisés dans des modules testables.
- Couverture de tests étendue aux règles CORS, à la configuration, au client osu! et aux transitions d’état.

## 0.3.0 — 2026-07-21

### Ajouté

- Détection de la beatmap dès sa sélection dans TOSU.
- Message immédiat avant lancement avec motivation ou taunt adapté à la personnalité.
- Compteur officiel osu! des maps les plus jouées, tentatives de session et meilleur passage connu.
- Tableau de bord local pour le profil, les sessions, la progression et la personnalisation de l’overlay.
- Intégration osu! optionnelle pour le profil, le rank, les PP et les scores publics.
- Six personnalités, dont le compagnon d’entraînement.
- Routine d’échauffement, mémoire de session et suivi de progression.
- Autoscroll des rapports longs et réglages de couleur, logo et opacité.
- CI GitHub Actions sur Node.js 20.

### Modifié

- Architecture découpée en modules spécialisés sous `lib/`.
- Sorties volontaires avec `Échap` désormais silencieuses et non enregistrées.
- Conseils de pause et d’offset rendus plus prudents.
- Documentation d’installation, des fournisseurs IA et de l’intégration osu! entièrement révisée.

### Sécurité

- Service et dashboard limités à `127.0.0.1`.
- Client Secret osu! masqué dans l’API locale.
- Codex exécuté en sandbox lecture seule et Claude sans persistance de session.

## 0.2.0 — 2026-07-20

- Première version publique du coach local TOSU avec overlay, historique et fallback Claude/Codex.
