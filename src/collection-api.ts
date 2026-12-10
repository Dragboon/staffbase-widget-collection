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

/**
 * Appels à la File Management API Staffbase, depuis la même origine que
 * l'app, authentifiés par les cookies de session du lecteur
 * (`credentials: "include"`) — même principe que date-widget avec l'API Pages.
 * Aucun jeton n'est embarqué : le lecteur ne voit que ce que la plateforme
 * l'autorise à voir.
 *
 *   GET {base}/api/medialibrary/collections/{id}           → la collection (nom)
 *   GET {base}/api/medialibrary/collections/{id}/entries   → ses fichiers, par pages (limit, cursor)
 *
 * Format documenté par la spec OpenAPI « File Management API »
 * (developers.staffbase.com/openapi/filemanagementapi.yaml) : un fichier est un
 * MediaLibraryEntryDto, avec adresse et taille dans `original`, date dans `created`.
 * La spec ne documente que l'accès par jeton d'API : l'accès par session reste
 * à valider sur une vraie plateforme. La lecture reste tolérante à d'autres
 * noms de champs (fichier éventuellement imbriqué dans `medium` / `media` / `file`).
 */

export interface CollectionFile {
  id: string;
  name: string;
  url: string | null;
  mimeType: string | null;
  size: number | null;
  /** Date ISO de dernière modification ou d'ajout, si fournie. */
  date: string | null;
  /** Miniature fournie par la plateforme (`thumbnail.url`), si elle existe. */
  thumbnail: string | null;
}

export interface CollectionResult {
  files: CollectionFile[];
  /** Entrées reçues mais dont ni le nom ni l'URL n'ont été reconnus (diagnostic). */
  unrecognized: number;
  /** Clés de la première entrée brute (diagnostic dans l'éditeur). */
  sampleKeys: string[];
}

export class ApiError extends Error {
  public constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);

/** Un identifiant ne contient que lettres, chiffres, `-` et `_` : il ne peut pas sortir du chemin prévu. */
const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Identifiant de collection à partir de la saisie de l'éditeur : l'identifiant
 * seul, ou une adresse copiée depuis Studio (segment qui suit `collections/`,
 * sinon dernier segment au format ObjectId). Undefined si rien de sûr.
 */
export function parseCollectionId(input: string | null | undefined): string | undefined {
  const raw = (input ?? "").trim();
  if (raw === "") {
    return undefined;
  }
  if (ID_PATTERN.test(raw)) {
    return raw;
  }
  const afterCollections = /collections?\/([A-Za-z0-9_-]{1,64})(?=[/?#]|$)/i.exec(raw);
  if (afterCollections) {
    return afterCollections[1];
  }
  const objectIds = raw.match(/[0-9a-f]{24}/gi);
  return objectIds ? objectIds[objectIds.length - 1] : undefined;
}

const firstString = (sources: Json[], keys: string[]): string | null => {
  for (const source of sources) {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === "string" && value.trim() !== "") {
        return value.trim();
      }
    }
  }
  return null;
};

const firstNumber = (sources: Json[], keys: string[]): number | null => {
  for (const source of sources) {
    for (const key of keys) {
      const value = source[key];
      if (typeof value === "number" && Number.isFinite(value)) {
        return value;
      }
      if (typeof value === "string" && /^\d+$/.test(value)) {
        return Number(value);
      }
    }
  }
  return null;
};

/** L'entrée elle-même, puis les objets imbriqués où se trouve souvent le fichier. */
const sourcesOf = (entry: Json): Json[] => {
  const sources: Json[] = [entry];
  for (const key of ["original", "medium", "media", "file", "asset", "entry", "resourceInfo", "metadata"]) {
    const nested = entry[key];
    if (isObject(nested)) {
      sources.push(nested);
      for (const inner of ["resourceInfo", "metadata", "asset"]) {
        if (isObject(nested[inner])) {
          sources.push(nested[inner] as Json);
        }
      }
    }
  }
  return sources;
};

/** N'accepte que des liens http(s) ou relatifs : jamais `javascript:` ni `data:`. */
export const safeUrl = (value: string | null, base: string): string | null => {
  if (!value) {
    return null;
  }
  try {
    const url = new URL(value, base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
};

const fileNameFromUrl = (url: string | null): string | null => {
  if (!url) {
    return null;
  }
  try {
    const last = new URL(url).pathname.split("/").filter(Boolean).pop();
    return last ? decodeURIComponent(last) : null;
  } catch {
    return null;
  }
};

export function normalizeEntry(entry: unknown, index: number, base: string): CollectionFile | null {
  if (!isObject(entry)) {
    return null;
  }
  const sources = sourcesOf(entry);
  const url = safeUrl(
    firstString(sources, ["url", "downloadUrl", "downloadURL", "fileUrl", "publicUrl", "href", "src", "link"]),
    base,
  );
  const name =
    firstString(sources, ["fileName", "filename", "name", "title", "originalFileName", "originalFilename", "label"]) ??
    fileNameFromUrl(url);
  if (!name && !url) {
    return null;
  }
  const date = firstString(sources, ["updatedAt", "modifiedAt", "addedAt", "createdAt", "uploadedAt", "created"]);
  return {
    id: firstString(sources, ["id", "mediumId", "mediaId", "_id"]) ?? `entry-${index}`,
    name: name ?? "Fichier",
    url,
    mimeType: firstString(sources, ["mimeType", "mimetype", "contentType", "type", "format"]),
    size: firstNumber(sources, ["size", "fileSize", "sizeInBytes", "bytes", "contentLength"]),
    date: date && !Number.isNaN(Date.parse(date)) ? date : null,
    thumbnail: isObject(entry.thumbnail) ? safeUrl(firstString([entry.thumbnail], ["url"]), base) : null,
  };
}

/** Liste des entrées : tableau direct, ou sous `data` / `entries` / `items` / `content` / `results`. */
export function entriesOf(payload: unknown): unknown[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (isObject(payload)) {
    for (const key of ["data", "entries", "items", "content", "results"]) {
      const value = payload[key];
      if (Array.isArray(value)) {
        return value;
      }
      if (isObject(value)) {
        const nested = entriesOf(value);
        if (nested.length > 0) {
          return nested;
        }
      }
    }
  }
  return [];
}

export function normalizeEntries(payload: unknown, base: string): CollectionResult {
  const raw = entriesOf(payload);
  const files: CollectionFile[] = [];
  raw.forEach((entry, index) => {
    const file = normalizeEntry(entry, index, base);
    if (file) {
      files.push(file);
    }
  });
  return {
    files,
    unrecognized: raw.length - files.length,
    sampleKeys: isObject(raw[0]) ? Object.keys(raw[0]) : [],
  };
}

export interface FetchOptions {
  signal?: AbortSignal;
}

const getJson = async (url: string, { signal }: FetchOptions): Promise<unknown> => {
  const res = await fetch(url, {
    credentials: "include",
    headers: { Accept: "application/json" },
    signal,
  });
  if (!res.ok) {
    throw new ApiError(res.status, `File Management API : HTTP ${res.status} pour ${url}`);
  }
  return res.json();
};

const apiRoot = (webUrl: string): string => `${webUrl.replace(/\/+$/, "")}/api/medialibrary/collections`;

/** Taille de page maximale acceptée par l'API (10 par défaut). */
const PAGE_SIZE = 500;
/** Plafond contre un curseur qui ne finirait jamais. */
// shortcut: au-delà de 10 000 fichiers la liste est tronquée sans avertissement, à revoir si une collection en approche
const MAX_PAGES = 20;

/** Tous les fichiers de la collection : pages suivies par `cursor` jusqu'à ce qu'il soit absent. */
export async function getCollectionFiles(
  webUrl: string,
  collectionId: string,
  options: FetchOptions = {},
): Promise<CollectionResult> {
  const url = `${apiRoot(webUrl)}/${encodeURIComponent(collectionId)}/entries`;
  const entries: unknown[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const query = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (cursor) {
      query.set("cursor", cursor);
    }
    const payload = await getJson(`${url}?${query}`, options);
    const batch = entriesOf(payload);
    entries.push(...batch);
    cursor = isObject(payload) && typeof payload.cursor === "string" && payload.cursor !== "" ? payload.cursor : null;
    if (!cursor || batch.length === 0) {
      break;
    }
  }
  return normalizeEntries(entries, webUrl);
}

/** Nom de la collection, ou null si l'appel échoue (le titre est alors simplement omis). */
export async function getCollectionName(
  webUrl: string,
  collectionId: string,
  options: FetchOptions = {},
): Promise<string | null> {
  try {
    const payload = await getJson(`${apiRoot(webUrl)}/${encodeURIComponent(collectionId)}`, options);
    const source = isObject(payload) && isObject(payload.data) ? payload.data : payload;
    return isObject(source) ? firstString([source], ["name", "title", "label"]) : null;
  } catch (error) {
    if ((error as Error)?.name === "AbortError") {
      throw error;
    }
    return null;
  }
}
