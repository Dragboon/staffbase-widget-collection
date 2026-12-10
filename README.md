collection-widget 📁
====================

Widget Staffbase **« Collection de fichiers »** : affiche, dans une Page ou une News, la liste des fichiers d'une collection du File Manager. Chaque ligne montre une miniature (images) ou une tuile colorée portant le type (PDF, XLSX…), le nom, la taille et la date. Un clic sur la ligne ouvre le fichier dans un nouvel onglet ; le bouton à droite le télécharge.

Le widget interroge la File Management API avec la session de la personne qui lit la page : **aucun jeton d'API n'est embarqué**, et chaque lecteur ne voit que les collections que la plateforme l'autorise à consulter.

Installation
------------

1. Dans Staffbase Studio, installez un widget personnalisé avec l'URL :

   ```
   https://dragboon.github.io/staffbase-widget-collection/staffbase.collection-widget.js
   ```

2. Ouvrez une Page ou une News dans l'éditeur, insérez le bloc **Collection de fichiers**, sélectionnez-le, cliquez sur **Modifier**, indiquez l'identifiant de la collection, puis publiez.

La fonctionnalité Collections doit être activée sur la plateforme.

Configuration
-------------

| Champ | Effet |
|---|---|
| Identifiant de la collection | Obligatoire. L'identifiant seul, ou l'adresse de la collection copiée depuis Studio > Fichiers. |
| Titre | Vide : nom de la collection. « - » : aucun titre. |
| Tri | Par nom (défaut, ordre naturel : « Doc 2 » avant « Doc 10 »), les plus récents d'abord (date de dépôt du fichier sur la plateforme), ou ordre de la collection (ordre renvoyé par la plateforme). |
| Nombre de fichiers affichés d'abord | Les suivants apparaissent avec le bouton « Afficher les N autres fichiers ». 0 : tous. |
| Afficher la taille et la date | Ajoute « 64 Ko · 30 juil. 2026 » sous le nom de chaque fichier. |

Les textes vus par les lecteurs sont en français, ou en anglais si la langue de la page commence par `en`.

Couleurs et typographie suivent le thème de la plateforme : variables CSS `--designer-*` et `--sb-*` de la nouvelle interface, puis les anciennes variables `--sb-color-legacy-*` et `--sb-typography-*` à défaut.

Droits d'accès
--------------

Un lecteur ne voit les fichiers que s'il fait partie des personnes ou groupes autorisés à consulter la collection (réglages de la collection dans Studio > Fichiers). Sinon, il voit seulement « Les fichiers ne peuvent pas être affichés. »

Dans l'éditeur, un texte sous la liste indique combien de fichiers ont été trouvés et, en cas de problème, pourquoi (accès refusé, collection introuvable, champs non reconnus). Les lecteurs ne voient jamais ce texte.

Fonctionnement
--------------

Le widget fait ces appels depuis la même origine que l'app, avec les cookies de session du lecteur :

| Appel | Usage |
|---|---|
| `GET /api/medialibrary/collections/{id}` | Nom de la collection (titre par défaut). |
| `GET /api/medialibrary/collections/{id}/entries?limit=500&cursor=…` | Fichiers, par pages de 500, en suivant `cursor` jusqu'à la dernière page. |

Pour chaque fichier, il lit les champs `fileName`, `mimeType`, `original.url`, `original.size`, `created` et `thumbnail.url` (format `MediaLibraryEntryDto` de la [File Management API](https://developers.staffbase.com/api/api-file-management/)).

Les liens pointent vers `/api/media/secure/…` : ils ne fonctionnent que pour une personne connectée. La plateforme sert le fichier en `inline` : la ligne l'ouvre donc dans le navigateur, et le bouton de téléchargement force l'enregistrement avec l'attribut HTML `download`, qui n'agit que parce que ces adresses sont sur la même origine que l'app.

> Staffbase ne documente l'accès à cette API que par jeton d'API. L'accès avec la session du lecteur a été vérifié le 10 décembre 2026 sur une plateforme de test, avec un compte autorisé sur la collection, mais il n'est pas garanti par Staffbase.

Limites connues
---------------

- Une seule collection par bloc : pas encore de navigation entre collections.
- Bouton de téléchargement non vérifié dans l'application mobile, dont la vue web peut ignorer l'attribut `download`.
- Au-delà de 10 000 fichiers (20 pages de 500), la liste est tronquée sans avertissement.

Développement
-------------

Nécessite Node.js 22 (Staffbase demande Node.js 20 ou plus et npm 9 ou plus).

```
npm install
npm test             # tests Jest
npm run type-check   # TypeScript
npm run lint         # ESLint
npm start            # aperçu local sur http://localhost:9000
npm run build        # bundle dans dist/
```

En local, l'API Staffbase n'est pas joignable : l'aperçu affiche « Les fichiers ne peuvent pas être affichés. » Il sert surtout à vérifier l'icône et le formulaire de configuration (colonne de droite).

| Fichier | Rôle |
|---|---|
| `src/index.tsx` | Déclaration du bloc auprès de Staffbase : attributs, icône, rendu lecteur et éditeur. |
| `src/configuration-schema.ts` | Formulaire de configuration affiché dans Studio. |
| `src/collection-api.ts` | Appels à la File Management API et lecture des réponses. |
| `src/collection-widget.tsx` | Liste des fichiers vue par les lecteurs : tri, miniature ou tuile de type, téléchargement, « Afficher les autres ». |
| `src/editor-preview.tsx` | Aperçu dans l'éditeur, avec le diagnostic. |
| `src/platform-style.ts` | Typographie et couleurs du thème Staffbase. |
| `src/installation-id.ts` | Langue de la page. |
| `dev/` | Simulation de la plateforme pour `npm start` et les tests. |

Déploiement
-----------

Chaque push sur `main` lance [le workflow de déploiement](.github/workflows/deploy.yml) : types, lint, tests, build, puis publication sur GitHub Pages à l'URL d'installation ci-dessus. Prérequis : Settings > Pages > Build and deployment > Source = « GitHub Actions ». Si une vérification échoue, rien n'est publié et la version précédente reste en ligne.

Le script est servi avec un cache de 10 minutes : une nouvelle version peut mettre ce temps à apparaître sur les pages. Si le formulaire de configuration ou l'icône ont changé, réinstallez le widget dans Studio.

Licence
-------

Apache 2.0 — voir [LICENSE](LICENSE) et [NOTICE](NOTICE).
