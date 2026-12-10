/*!
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import { UiSchema } from "@rjsf/utils";
import { JSONSchema7 } from "json-schema";

/** Identifiant de la collection du File Manager à afficher. */
export const COLLECTION_ID_ATTR = "collection-id";
/** Titre affiché au-dessus de la liste. Vide : nom de la collection. "-" : aucun titre. */
export const HEADING_ATTR = "heading";
/** Tri : "name" (nom, défaut), "recent" (plus récents d'abord), "none" (ordre de l'API). */
export const SORT_ATTR = "sort";
/** Nombre de fichiers affichés d'abord, les autres derrière un bouton (0 ou vide : tous). */
export const MAX_ITEMS_ATTR = "max-items";
/** "true" : affiche la taille et la date de chaque fichier. */
export const SHOW_DETAILS_ATTR = "show-details";

/** Attributs déclarés : exactement les champs du formulaire. */
export const WIDGET_ATTRIBUTES = [COLLECTION_ID_ATTR, HEADING_ATTR, SORT_ATTR, MAX_ITEMS_ATTR, SHOW_DETAILS_ATTR];

/**
 * Formulaire de configuration du bloc dans Studio (react-jsonschema-form).
 * Pas de `title` comme nom d'attribut : il entrerait en conflit avec
 * l'attribut HTML natif `title` (infobulle sur tout le bloc).
 */
export const configurationSchema: JSONSchema7 = {
  type: "object",
  required: [COLLECTION_ID_ATTR],
  properties: {
    [COLLECTION_ID_ATTR]: {
      type: "string",
      title: "Identifiant de la collection",
      description:
        "Visible dans l'adresse de la collection quand on l'ouvre dans Studio > Fichiers. On peut aussi coller l'adresse entière.",
    },
    [HEADING_ATTR]: {
      type: "string",
      title: "Titre",
      description: "Si le champ est vide, le nom de la collection est affiché. Saisir « - » pour n'afficher aucun titre.",
    },
    [SORT_ATTR]: {
      type: "string",
      title: "Tri",
      oneOf: [
        { const: "name", title: "Par nom" },
        { const: "recent", title: "Les plus récents d'abord" },
        { const: "none", title: "Ordre de la collection" },
      ],
      default: "name",
    },
    [MAX_ITEMS_ATTR]: {
      type: "integer",
      title: "Nombre de fichiers affichés d'abord",
      description: "Les suivants s'affichent avec le bouton « Afficher les autres fichiers ». 0 : tous les fichiers.",
      minimum: 0,
      default: 0,
    },
    [SHOW_DETAILS_ATTR]: {
      type: "boolean",
      title: "Afficher la taille et la date des fichiers",
      default: true,
    },
  },
};

export const uiSchema: UiSchema = {
  "ui:order": [COLLECTION_ID_ATTR, HEADING_ATTR, SORT_ATTR, MAX_ITEMS_ATTR, SHOW_DETAILS_ATTR],
};
