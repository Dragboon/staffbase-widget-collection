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

import React, { ReactElement } from "react";

import { parseCollectionId } from "./collection-api";
import { CollectionView, CollectionWidgetProps, LoadState, useCollection } from "./collection-widget";

/**
 * Explication affichée sous l'aperçu, pour l'éditeur uniquement : d'où vient
 * ce qu'il voit, et quoi faire en cas de problème. Les lecteurs ne voient
 * jamais ce texte.
 */
export function diagnostic(rawId: string | undefined, state: LoadState): string {
  if (!rawId || rawId.trim() === "") {
    return "Aucune collection choisie. Sélectionnez le widget, cliquez sur Modifier et indiquez l'identifiant de la collection.";
  }
  if (!parseCollectionId(rawId)) {
    return `« ${rawId} » n'est pas un identifiant de collection reconnu.`;
  }
  switch (state.status) {
    case "idle":
    case "loading":
      return "Chargement de la collection…";
    case "error":
      if (state.httpStatus === 401 || state.httpStatus === 403) {
        return `Accès refusé (HTTP ${state.httpStatus}). Vérifiez l'identifiant et les droits d'accès à la collection : les lecteurs de la page doivent pouvoir la consulter.`;
      }
      if (state.httpStatus === 404) {
        return "Collection introuvable (HTTP 404). Vérifiez l'identifiant.";
      }
      return `Erreur lors du chargement : ${state.message}`;
    case "ready": {
      const { files, unrecognized, sampleKeys } = state.result;
      const parts = [`${files.length} fichier(s) dans la collection.`];
      if (unrecognized > 0) {
        parts.push(
          `${unrecognized} entrée(s) non reconnue(s) : champs reçus ${sampleKeys.join(", ") || "(aucun)"}. Merci de signaler ce message au mainteneur du widget.`,
        );
      }
      if (files.some((f) => !f.url)) {
        parts.push("Certains fichiers n'ont pas d'adresse de téléchargement reconnue : ils sont affichés sans lien.");
      }
      return parts.join(" ");
    }
  }
}

export const EditorPreview = (props: CollectionWidgetProps): ReactElement => {
  const collectionId = parseCollectionId(props.collectionId);
  const state = useCollection(props.webUrl, collectionId, (props.heading ?? "").trim() === "");
  return (
    <div
      data-testid="collection-widget-editor-preview"
      style={{ padding: "10px 12px", border: "1px dashed currentColor", borderRadius: "6px" }}
    >
      <CollectionView {...props} state={state} />
      <div style={{ fontSize: "0.85em", opacity: 0.65, marginTop: "6px" }}>
        {diagnostic(props.collectionId, state)} Ce texte n'est visible que dans l'éditeur.
      </div>
    </div>
  );
};
