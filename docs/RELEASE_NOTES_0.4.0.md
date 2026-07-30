# TOSU AI Coach 0.4.0

Cette version permet au coach de publier ses réponses dans l’overlay TOSU ou dans le chat Twitch.

## Twitch

- Connexion avec un bouton « Se connecter avec Twitch ».
- Autorisation officielle par Device Code OAuth, sans Client Secret distribué.
- Détection automatique du compte et de sa chaîne.
- Renouvellement automatique de la session.
- Token et jeton de renouvellement conservés localement et masqués dans l’API.
- Messages longs découpés et espacés pour respecter les limites du chat.

## Personnalisation

- Langue du coach configurable indépendamment de Windows.
- Nouveau mode « Roast sanglant » : un seul message Twitch court, sans coaching.
- Mémoire des huit derniers roasts afin de limiter les structures et analogies répétitives.

## Mise à jour

Relance `scripts\install.ps1` depuis le dossier extrait. L’historique et la configuration existants dans `%LOCALAPPDATA%\TosuAICoach` sont conservés.

## Validation

- 105 tests automatisés.
- 23 fichiers JavaScript vérifiés syntaxiquement.
