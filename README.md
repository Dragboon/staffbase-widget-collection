collection-widget 📁
====================

Widget Staffbase qui affiche la liste des fichiers d'une **collection du File Manager** dans une Page ou une News.

Le widget appelle la File Management API depuis l'application, avec la session de la personne qui lit la page : **aucun jeton d'API n'est nécessaire** et chaque lecteur ne voit que ce que la plateforme l'autorise à voir.

Installation
------------

1. Dans Staffbase Studio, installez un widget personnalisé avec l'URL :

   ```
   https://<compte>.github.io/<dépôt>/staffbase.collection-widget.js
   ```

2. Ouvrez une Page dans l'éditeur, insérez le bloc **Collection de fichiers**, sélectionnez-le, cliquez sur **Modifier**, indiquez l'identifiant de la collection, puis publiez.

Configuration
-------------

| Champ | Effet |
|---|---|
| Identifiant de la collection | Obligatoire. L'identifiant seul, ou l'adresse de la collection copiée depuis Studio > Fichiers. |
| Titre | Vide : nom de la collection. « - » : aucun titre. |
| Tri | Par nom (défaut), les plus récents d'abord, ou ordre de la collection. |
| Nombre maximal de fichiers | 0 : tous. |
| Afficher le type et la taille | Ajoute « PDF · 2 Ko » à droite de chaque fichier. |

Dans l'éditeur, un texte sous la liste indique combien de fichiers ont été trouvés et, en cas de problème, pourquoi (accès refusé, collection introuvable, champs non reconnus). Les lecteurs ne voient jamais ce texte : en cas d'erreur, ils voient seulement « Les fichiers ne peuvent pas être affichés. »

Développement
-------------

Nécessite Node.js 22 (Staffbase demande Node.js 20 ou plus et npm 9 ou plus).

```
npm install
npm test
npm start        # aperçu local sur http://localhost:9000 (l'API n'y est pas joignable)
npm run build    # bundle dans dist/
```

Chaque push sur `main` lance les vérifications (types, lint, tests), construit le bundle et le publie sur GitHub Pages à la même URL. Les navigateurs gardent l'ancienne version jusqu'à 10 minutes ; si le formulaire de configuration ou l'icône ont changé, réinstallez le widget dans Studio.

Licence
-------

Apache 2.0 — voir [LICENSE](LICENSE) et [NOTICE](NOTICE).
