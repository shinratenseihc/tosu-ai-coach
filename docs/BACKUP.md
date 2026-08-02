# Sauvegarder et restaurer les statistiques

L’onglet **Sauvegarde** du dashboard permet de télécharger un fichier JSON portable avant une réinstallation de Windows ou un changement de PC.

## Données exportées

- historique des parties et analyses ;
- progression du profil osu! ;
- réglages du Coach et préférences du joueur.

Le Client Secret osu!, le token OAuth Twitch et le refresh token Twitch ne sont jamais exportés. Après une réinstallation, il faut donc reconnecter osu! et Twitch normalement.

## Restaurer

1. Réinstalle TOSU AI Coach.
2. Ouvre le dashboard puis l’onglet **Sauvegarde**.
3. Choisis le fichier JSON précédemment exporté.
4. Clique sur **Importer le fichier** et confirme.

Avant toute modification, le Coach enregistre automatiquement les données actuelles dans `%LOCALAPPDATA%\TosuAICoach\backups\pre-import-*.json`. Un fichier invalide ou incompatible est refusé sans écraser les statistiques.
