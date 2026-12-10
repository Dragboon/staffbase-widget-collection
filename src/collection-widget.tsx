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

import React, { ReactElement, useEffect, useState } from "react";

import { ApiError, CollectionFile, CollectionResult, getCollectionFiles, getCollectionName, parseCollectionId } from "./collection-api";
import { TEXT_STYLE } from "./platform-style";

export interface CollectionWidgetProps {
  webUrl?: string;
  collectionId?: string;
  heading?: string;
  sort?: string;
  maxItems?: string;
  showDetails?: string;
  pageLanguage?: string;
}

export type LoadState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "ready"; result: CollectionResult; name: string | null }
  | { status: "error"; httpStatus: number | null; message: string };

const isEnglish = (lang?: string): boolean => (lang ?? "").toLowerCase().startsWith("en");

const TEXTS = {
  fr: { empty: "Aucun fichier dans cette collection.", error: "Les fichiers ne peuvent pas être affichés.", loading: "Chargement…" },
  en: { empty: "No files in this collection.", error: "The files cannot be displayed.", loading: "Loading…" },
};

export const texts = (lang?: string) => (isEnglish(lang) ? TEXTS.en : TEXTS.fr);

/** Taille lisible : 532 o, 14 Ko, 2,3 Mo (Ko = 1024 octets, comme l'explorateur Windows). */
export function formatSize(bytes: number | null, lang?: string): string | null {
  if (bytes === null || bytes < 0) {
    return null;
  }
  const units = isEnglish(lang) ? ["B", "KB", "MB", "GB"] : ["o", "Ko", "Mo", "Go"];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 10 ? 0 : 1;
  return `${value.toLocaleString(isEnglish(lang) ? "en" : "fr", { maximumFractionDigits: digits })} ${units[unit]}`;
}

const MIME_LABELS: Record<string, string> = {
  "application/pdf": "PDF",
  "application/msword": "DOC",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCX",
  "application/vnd.ms-excel": "XLS",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "XLSX",
  "application/vnd.ms-powerpoint": "PPT",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": "PPTX",
  "application/zip": "ZIP",
  "text/csv": "CSV",
  "text/plain": "TXT",
};

/** Type court affiché : extension du nom, sinon déduit du type MIME. */
export function fileTypeLabel(file: Pick<CollectionFile, "name" | "mimeType">): string | null {
  const ext = /\.([A-Za-z0-9]{1,5})$/.exec(file.name);
  if (ext) {
    return ext[1].toUpperCase();
  }
  if (file.mimeType) {
    const known = MIME_LABELS[file.mimeType.toLowerCase()];
    if (known) {
      return known;
    }
    const sub = /^[a-z]+\/([a-z0-9]+)$/i.exec(file.mimeType);
    if (sub) {
      return sub[1].toUpperCase();
    }
  }
  return null;
}

export function sortFiles(files: CollectionFile[], sort?: string): CollectionFile[] {
  const copy = [...files];
  if (sort === "none") {
    return copy;
  }
  if (sort === "recent") {
    return copy.sort((a, b) => (b.date ? Date.parse(b.date) : 0) - (a.date ? Date.parse(a.date) : 0));
  }
  return copy.sort((a, b) => a.name.localeCompare(b.name, "fr", { numeric: true, sensitivity: "base" }));
}

export const parseMaxItems = (value?: string): number => {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Charge la collection ; recommence si l'identifiant ou l'origine changent. */
export function useCollection(webUrl: string | undefined, collectionId: string | undefined, wantName: boolean): LoadState {
  const [state, setState] = useState<LoadState>({ status: "idle" });
  useEffect(() => {
    if (!webUrl || !collectionId) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });
    Promise.all([
      getCollectionFiles(webUrl, collectionId, { signal: controller.signal }),
      wantName ? getCollectionName(webUrl, collectionId, { signal: controller.signal }) : Promise.resolve(null),
    ])
      .then(([result, name]) => setState({ status: "ready", result, name }))
      .catch((error: unknown) => {
        if ((error as Error)?.name === "AbortError") {
          return;
        }
        setState({
          status: "error",
          httpStatus: error instanceof ApiError ? error.status : null,
          message: (error as Error)?.message ?? String(error),
        });
      });
    return () => controller.abort();
  }, [webUrl, collectionId, wantName]);
  return state;
}

const FileIcon = (): ReactElement => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" strokeLinejoin="round" />
    <path d="M14 3v5h5" strokeLinejoin="round" />
  </svg>
);

export const FileList = ({
  files,
  showDetails,
  lang,
}: {
  files: CollectionFile[];
  showDetails: boolean;
  lang?: string;
}): ReactElement => (
  <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
    {files.map((file) => {
      const details = showDetails ? [fileTypeLabel(file), formatSize(file.size, lang)].filter(Boolean).join(" · ") : "";
      return (
        <li
          key={file.id}
          style={{ display: "flex", alignItems: "center", gap: "10px", padding: "6px 0", borderBottom: "1px solid rgba(0,0,0,0.08)" }}
        >
          <span style={{ opacity: 0.6, lineHeight: 0, flex: "0 0 auto" }}>
            <FileIcon />
          </span>
          {file.url ? (
            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              style={{ color: "var(--sb-color-legacy-link-color, inherit)", wordBreak: "break-word" }}
            >
              {file.name}
            </a>
          ) : (
            <span style={{ wordBreak: "break-word" }}>{file.name}</span>
          )}
          {details && <span style={{ marginLeft: "auto", opacity: 0.6, fontSize: "0.85em", whiteSpace: "nowrap" }}>{details}</span>}
        </li>
      );
    })}
  </ul>
);

/** Titre à afficher : saisi, sinon nom de la collection ; "-" pour aucun titre. */
export const resolveHeading = (heading: string | undefined, name: string | null): string | null => {
  const typed = (heading ?? "").trim();
  if (typed === "-") {
    return null;
  }
  return typed !== "" ? typed : name;
};

export const visibleFiles = (state: LoadState, props: CollectionWidgetProps): CollectionFile[] => {
  if (state.status !== "ready") {
    return [];
  }
  const sorted = sortFiles(state.result.files, props.sort);
  const max = parseMaxItems(props.maxItems);
  return max > 0 ? sorted.slice(0, max) : sorted;
};

/** Rendu pour les lecteurs, à partir d'un état déjà chargé. */
export const CollectionView = ({ state, ...props }: CollectionWidgetProps & { state: LoadState }): ReactElement | null => {
  const t = texts(props.pageLanguage);
  if (state.status === "idle") {
    return null;
  }
  if (state.status === "loading") {
    return <div style={{ ...TEXT_STYLE, opacity: 0.6 }}>{t.loading}</div>;
  }
  if (state.status === "error") {
    return <div style={{ ...TEXT_STYLE, opacity: 0.6 }}>{t.error}</div>;
  }
  const files = visibleFiles(state, props);
  const heading = resolveHeading(props.heading, state.name);
  return (
    <section style={TEXT_STYLE} data-testid="collection-widget">
      {heading && <h3 style={{ margin: "0 0 8px", fontSize: "1.15em", fontWeight: 600 }}>{heading}</h3>}
      {files.length === 0 ? (
        <p style={{ margin: 0, opacity: 0.6 }}>{t.empty}</p>
      ) : (
        <FileList files={files} showDetails={props.showDetails !== "false"} lang={props.pageLanguage} />
      )}
    </section>
  );
};

export const CollectionWidget = (props: CollectionWidgetProps): ReactElement | null => {
  const collectionId = parseCollectionId(props.collectionId);
  const state = useCollection(props.webUrl, collectionId, (props.heading ?? "").trim() === "");
  return <CollectionView {...props} state={state} />;
};
