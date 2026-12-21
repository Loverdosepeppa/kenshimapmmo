# Politique de sécurité

## Signaler une vulnérabilité

Ne publiez pas de faille dans une issue publique. Utilisez le **signalement privé de vulnérabilité** de GitHub : onglet **Security** du dépôt, puis **Report a vulnerability**.

Indiquez, si possible :

- la description du problème et son impact ;
- les étapes pour le reproduire (navigateur, version, langue, fond de carte) ;
- un fichier d'import minimal, sans données personnelles, si le problème vient de l'import JSON.

Vous recevrez une réponse dès que possible. Les correctifs concernent la dernière version publiée sur la branche `main` ; aucune ancienne version n'est maintenue.

## Modèle de sécurité

Kenshi Map est une application **entièrement locale, sans serveur** :

- aucun compte, aucune authentification, aucune base de données distante ;
- aucune requête réseau vers l'extérieur (ni `fetch`, ni WebSocket, ni télémétrie) ;
- les données personnelles (marqueurs, joueurs, factions, annotations, sauvegardes locales) sont stockées dans **IndexedDB**, et les préférences dans **`localStorage`**, uniquement dans votre navigateur ;
- une politique de sécurité du contenu (CSP) restrictive est définie dans `index.html` ;
- tout ce qui est relu (stockage local, fichiers importés) est validé avant usage : schémas Zod, tailles et nombres bornés, clés dangereuses (`__proto__`, `constructor`, `prototype`, etc.) refusées, aucune injection de HTML ou de CSS.

### Origine partagée sur GitHub Pages

Sur GitHub Pages, tous les sites de projet d'un même compte sont publiés sous la **même origine** : `https://<utilisateur>.github.io`. Les navigateurs isolent les données (IndexedDB, `localStorage`) par origine, donc :

- une autre page publiée sous le même compte `<utilisateur>.github.io` peut, en théorie, lire, modifier ou effacer les données de Kenshi Map ;
- la CSP `script-src 'self'` y autorise les scripts de tous les sites du même compte.

Pour limiter ce risque : ne publiez pas de site non fiable sous le même compte, ou utilisez un **domaine personnalisé** (origine dédiée, avec HTTPS imposé).

### Sauvegarde

Les données ne quittent jamais votre navigateur : les vider (nettoyage du navigateur, mode privé, changement d'appareil) les supprime. **Exportez régulièrement vos marqueurs au format JSON** depuis l'application : c'est la sauvegarde recommandée. Relisez un export avant de le partager, car il contient vos marqueurs et notes.
