/*!
 * Copyright 2026, Staffbase SE and contributors.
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

import React from "react";
import ReactDOM from "react-dom/client";

import { BlockFactory, BlockDefinition, ExternalBlockDefinition, BaseBlock } from "widget-sdk";
import { CollectionWidget, CollectionWidgetProps } from "./collection-widget";
import { EditorPreview } from "./editor-preview";
import { applyThemeTypography } from "./platform-style";
import { resolvePageLanguage } from "./installation-id";
import {
  configurationSchema,
  uiSchema,
  COLLECTION_ID_ATTR,
  HEADING_ATTR,
  MAX_ITEMS_ATTR,
  SHOW_DETAILS_ATTR,
  SORT_ATTR,
  WIDGET_ATTRIBUTES,
} from "./configuration-schema";
import icon from "../resources/collection-widget.svg";
import pkg from "../package.json";

const widgetAttributes: string[] = WIDGET_ATTRIBUTES;

const factory: BlockFactory = (BaseBlockClass, widgetApi) => {
  /**
   * Base de l'API : l'origine de la page affichée en priorité, car les
   * cookies de session ne partent sans blocage CORS qu'en même origine.
   * `webUrl` du SDK ne sert que de repli.
   */
  const resolveApiBaseUrl = (): string | undefined => {
    if (window.location.origin && window.location.origin !== "null") {
      return window.location.origin;
    }
    try {
      return widgetApi.getBranchInformation().webUrl;
    } catch {
      return undefined;
    }
  };

  /**
   *  <collection-widget collection-id="..."></collection-widget>
   */
  return class CollectionWidgetBlock extends BaseBlockClass implements BaseBlock {
    private _root: ReactDOM.Root | null = null;
    private _container: HTMLElement | null = null;

    public constructor() {
      super();
    }

    private get props(): CollectionWidgetProps {
      return {
        webUrl: resolveApiBaseUrl(),
        collectionId: this.getAttribute(COLLECTION_ID_ATTR) ?? undefined,
        heading: this.getAttribute(HEADING_ATTR) ?? undefined,
        sort: this.getAttribute(SORT_ATTR) ?? undefined,
        maxItems: this.getAttribute(MAX_ITEMS_ATTR) ?? undefined,
        showDetails: this.getAttribute(SHOW_DETAILS_ATTR) ?? undefined,
        pageLanguage: resolvePageLanguage(this),
      };
    }

    public renderBlock(container: HTMLElement): void {
      applyThemeTypography(container);
      this.rootFor(container).render(<CollectionWidget {...this.props} />);
    }

    /** Dans l'éditeur Studio : la vraie liste + un diagnostic pour l'éditeur. */
    public renderBlockInEditor(container: HTMLElement): void {
      applyThemeTypography(container);
      this.rootFor(container).render(<EditorPreview {...this.props} />);
    }

    /** Racine React liée au conteneur fourni (recréée si la plateforme en change). */
    private rootFor(container: HTMLElement): ReactDOM.Root {
      if (!this._root || this._container !== container) {
        this._root?.unmount();
        this._root = ReactDOM.createRoot(container);
        this._container = container;
      }
      return this._root;
    }

    public static get observedAttributes(): string[] {
      return widgetAttributes;
    }

    public attributeChangedCallback(...args: [string, string | undefined, string | undefined]): void {
      super.attributeChangedCallback.apply(this, args);
    }
  };
};

/** Nom du fichier d'icône publié à côté du bundle (GitHub Pages). */
export const ICON_FILE = "collection-widget.svg";

/**
 * URL de l'icône donnée à Studio : l'icône publiée à côté du bundle quand
 * celui-ci est servi en HTTPS (Studio affiche mieux une URL qu'une image
 * intégrée), l'image intégrée sinon (développement local).
 */
export const resolveIconUrl = (scriptSrc: string | null | undefined, embedded: string = icon): string => {
  if (scriptSrc) {
    try {
      const url = new URL(scriptSrc);
      if (url.protocol === "https:") {
        return new URL(ICON_FILE, url).href;
      }
    } catch {
      // URL invalide : image intégrée
    }
  }
  return embedded;
};

const blockDefinition: BlockDefinition = {
  name: "collection-widget",
  factory: factory,
  attributes: widgetAttributes,
  blockLevel: "block",
  configurationSchema: configurationSchema,
  uiSchema: uiSchema,
  label: "Collection de fichiers",
  // document.currentScript n'est connu que pendant l'exécution synchrone du bundle
  iconUrl: resolveIconUrl((document.currentScript as HTMLScriptElement | null)?.src),
};

const externalBlockDefinition: ExternalBlockDefinition = {
  blockDefinition,
  author: pkg.author,
  version: pkg.version,
};

window.defineBlock(externalBlockDefinition);
