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

import React, { CSSProperties, ReactElement, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { ApiError, CollectionFile, CollectionResult, getCollectionFiles, getCollectionName, parseCollectionId } from "./collection-api";
import { TEXT_STYLE, THEME } from "./platform-style";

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
  fr: {
    empty: "Aucun fichier dans cette collection.",
    error: "Les fichiers ne peuvent pas être affichés.",
    loading: "Chargement…",
    download: (name: string) => `Télécharger ${name}`,
    more: (n: number) => (n === 1 ? "Afficher 1 autre fichier" : `Afficher les ${n} autres fichiers`),
  },
  en: {
    empty: "No files in this collection.",
    error: "The files cannot be displayed.",
    loading: "Loading…",
    download: (name: string) => `Download ${name}`,
    more: (n: number) => (n === 1 ? "Show 1 more file" : `Show ${n} more files`),
  },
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

/** Date courte dans la langue de la page : 30 juil. 2026, Jul 30, 2026. */
export function formatDate(date: string | null, lang?: string): string | null {
  const parsed = date ? new Date(date) : null;
  if (!parsed || Number.isNaN(parsed.getTime())) {
    return null;
  }
  return parsed.toLocaleDateString(isEnglish(lang) ? "en" : "fr", { day: "numeric", month: "short", year: "numeric" });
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

export type FileKind = "pdf" | "text" | "sheet" | "slides" | "image" | "media" | "other";

const KIND_BY_TYPE: Record<string, FileKind> = {
  PDF: "pdf",
  DOC: "text",
  DOCX: "text",
  ODT: "text",
  RTF: "text",
  TXT: "text",
  XLS: "sheet",
  XLSX: "sheet",
  ODS: "sheet",
  CSV: "sheet",
  PPT: "slides",
  PPTX: "slides",
  ODP: "slides",
  KEY: "slides",
};

/** Famille du fichier, qui donne la couleur de sa tuile de type. */
export function fileKind(file: Pick<CollectionFile, "name" | "mimeType">): FileKind {
  const byType = KIND_BY_TYPE[fileTypeLabel(file) ?? ""];
  if (byType) {
    return byType;
  }
  const mime = (file.mimeType ?? "").toLowerCase();
  if (mime.startsWith("image/")) {
    return "image";
  }
  return mime.startsWith("video/") || mime.startsWith("audio/") ? "media" : "other";
}

/** Tuile de type : fond pâle et texte foncé de la même teinte (contraste supérieur à 4,5:1). */
const KIND_COLORS: Record<FileKind, [string, string]> = {
  pdf: ["#FCEBEB", "#A32D2D"],
  text: ["#E6F1FB", "#185FA5"],
  sheet: ["#EAF3DE", "#3B6D11"],
  slides: ["#FAECE7", "#993C1D"],
  image: ["#EEEDFE", "#534AB7"],
  media: ["#FBEAF0", "#993556"],
  other: ["#F1EFE8", "#5F5E5A"],
};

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

const DownloadIcon = (): ReactElement => (
  <svg
    width="18"
    height="18"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 4v11" />
    <path d="m7 10 5 5 5-5" />
    <path d="M5 20h14" />
  </svg>
);

/**
 * Survol et focus, impossibles en style inline. Classes préfixées `cwg-` :
 * la feuille est rendue dans la shadow root du bloc et ne vise rien d'autre.
 */
const ROW_CSS = `
.cwg-open .cwg-name{text-decoration:${THEME.linkDecoration}}
.cwg-open:hover .cwg-name,.cwg-open:focus-visible .cwg-name{text-decoration:underline}
.cwg-more{background:none}
.cwg-open:hover,.cwg-download:hover,.cwg-more:hover{background:${THEME.hover}}
.cwg-open:focus-visible,.cwg-download:focus-visible,.cwg-more:focus-visible{outline:2px solid ${THEME.link};outline-offset:-2px}
`;

const TILE: CSSProperties = { width: 36, height: 36, borderRadius: 6, flex: "0 0 auto" };

/** Miniature pour une image, sinon tuile colorée portant le type (PDF, XLSX…). */
const FileThumb = ({ file }: { file: CollectionFile }): ReactElement => {
  const [failed, setFailed] = useState(false);
  const kind = fileKind(file);
  if (file.thumbnail && kind === "image" && !failed) {
    return <img src={file.thumbnail} alt="" loading="lazy" onError={() => setFailed(true)} style={{ ...TILE, objectFit: "cover" }} />;
  }
  const [background, color] = KIND_COLORS[kind];
  return (
    <span
      aria-hidden="true"
      style={{ ...TILE, display: "flex", alignItems: "center", justifyContent: "center", background, color, fontSize: "10px", fontWeight: 700, lineHeight: 1 }}
    >
      {fileTypeLabel(file) ?? <FileIcon />}
    </span>
  );
};

/** Toute la ligne ouvre le fichier ; le bouton à droite le télécharge. */
const ROW: CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "12px",
  flex: 1,
  minWidth: 0,
  padding: "8px 6px",
  borderRadius: 6,
  color: "inherit",
  textDecoration: "none",
};

const FileRow = ({ file, showDetails, lang }: { file: CollectionFile; showDetails: boolean; lang?: string }): ReactElement => {
  const t = texts(lang);
  const details = showDetails ? [formatSize(file.size, lang), formatDate(file.date, lang)].filter(Boolean).join(" · ") : "";
  const content = (
    <>
      <FileThumb file={file} />
      <span style={{ minWidth: 0 }}>
        <span className="cwg-name" style={{ display: "block", wordBreak: "break-word", color: file.url ? THEME.link : undefined }}>
          {file.name}
        </span>
        {details && <span style={{ display: "block", fontSize: "0.85em", color: THEME.muted }}>{details}</span>}
      </span>
    </>
  );
  return (
    <li style={{ display: "flex", alignItems: "center", gap: "4px", borderBottom: `1px solid ${THEME.divider}` }}>
      {file.url ? (
        <>
          <a className="cwg-open" href={file.url} target="_blank" rel="noopener noreferrer" style={ROW}>
            {content}
          </a>
          {/* download : les fichiers sont servis en `inline` ; l'attribut n'agit que sur la même origine, ce qui est le cas des URL de la plateforme */}
          <a
            className="cwg-download"
            href={file.url}
            download
            aria-label={t.download(file.name)}
            title={t.download(file.name)}
            style={{ flex: "0 0 auto", padding: "10px", lineHeight: 0, borderRadius: 6, color: THEME.muted }}
          >
            <DownloadIcon />
          </a>
        </>
      ) : (
        <div style={ROW}>{content}</div>
      )}
    </li>
  );
};

/** Titre à afficher : saisi, sinon nom de la collection ; "-" pour aucun titre. */
export const resolveHeading = (heading: string | undefined, name: string | null): string | null => {
  const typed = (heading ?? "").trim();
  if (typed === "-") {
    return null;
  }
  return typed !== "" ? typed : name;
};

/** Rendu pour les lecteurs, à partir d'un état déjà chargé. */
export const CollectionView = ({ state, ...props }: CollectionWidgetProps & { state: LoadState }): ReactElement | null => {
  const t = texts(props.pageLanguage);
  const [expanded, setExpanded] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  if (state.status === "idle") {
    return null;
  }
  if (state.status === "loading") {
    return <div style={{ ...TEXT_STYLE, color: THEME.muted }}>{t.loading}</div>;
  }
  if (state.status === "error") {
    return <div style={{ ...TEXT_STYLE, color: THEME.muted }}>{t.error}</div>;
  }
  const sorted = sortFiles(state.result.files, props.sort);
  const max = parseMaxItems(props.maxItems);
  const files = expanded || max === 0 ? sorted : sorted.slice(0, max);
  const hidden = sorted.length - files.length;
  const reveal = (): void => {
    flushSync(() => setExpanded(true));
    // Le bouton disparaît : le focus clavier passe au premier fichier révélé.
    listRef.current?.children[max]?.querySelector("a")?.focus();
  };
  const heading = resolveHeading(props.heading, state.name);
  return (
    <section style={TEXT_STYLE} data-testid="collection-widget">
      <style>{ROW_CSS}</style>
      {heading && <h3 style={{ margin: "0 0 8px", ...THEME.heading }}>{heading}</h3>}
      {files.length === 0 ? (
        <p style={{ margin: 0, color: THEME.muted }}>{t.empty}</p>
      ) : (
        <ul ref={listRef} style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {files.map((file) => (
            <FileRow key={file.id} file={file} showDetails={props.showDetails !== "false"} lang={props.pageLanguage} />
          ))}
        </ul>
      )}
      {hidden > 0 && (
        <button
          type="button"
          className="cwg-more"
          onClick={reveal}
          style={{
            display: "block",
            width: "100%",
            margin: "6px 0 0",
            padding: "8px 6px",
            border: 0,
            borderRadius: 6,
            font: "inherit",
            textAlign: "left",
            color: THEME.link,
            cursor: "pointer",
          }}
        >
          {t.more(hidden)}
        </button>
      )}
    </section>
  );
};

export const CollectionWidget = (props: CollectionWidgetProps): ReactElement | null => {
  const collectionId = parseCollectionId(props.collectionId);
  const state = useCollection(props.webUrl, collectionId, (props.heading ?? "").trim() === "");
  return <CollectionView {...props} state={state} />;
};
