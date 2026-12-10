import { entriesOf, getCollectionFiles, normalizeEntries, normalizeEntry, parseCollectionId, safeUrl } from "./collection-api";

const BASE = "https://app.example.com";

/** Fichier au format MediaLibraryEntryDto de la spec OpenAPI « File Management API ». */
const specEntry = (id: string, fileName: string) => ({
  id,
  created: "2026-11-02T09:00:00Z",
  createdBy: { id: "630629596ae70e075a76db43", firstName: "Jerry", lastName: "Johnson" },
  mimeType: "application/pdf",
  type: "pdf",
  fileName,
  fileExtension: "pdf",
  referenceCount: 0,
  original: { size: 3956, url: `/api/media/secure/external/v2/raw/upload/${id}.pdf` },
  thumbnail: { url: `/api/media/thumb/${id}.jpg`, width: 10, height: 10 },
});

/** fetch qui renvoie les corps donnés, un par appel, dans l'ordre. */
const mockPages = (...bodies: unknown[]): jest.Mock => {
  const mock = jest.fn();
  bodies.forEach((body) => mock.mockResolvedValueOnce({ ok: true, status: 200, json: () => Promise.resolve(body) }));
  global.fetch = mock as unknown as typeof fetch;
  return mock;
};

describe("parseCollectionId", () => {
  it("accepts a bare id", () => {
    expect(parseCollectionId(" 6afc78e4000e7511c05ac171 ")).toBe("6afc78e4000e7511c05ac171");
  });
  it("extracts the id from a Studio URL", () => {
    expect(parseCollectionId("https://app.example.com/studio/files/collections/abc_123/view")).toBe("abc_123");
    expect(parseCollectionId("https://app.example.com/studio/files?c=6afc78e4000e7511c05ac171")).toBe("6afc78e4000e7511c05ac171");
  });
  it("rejects anything that could leave the API path", () => {
    expect(parseCollectionId("../users")).toBeUndefined();
    expect(parseCollectionId("")).toBeUndefined();
    expect(parseCollectionId(undefined)).toBeUndefined();
  });
});

describe("safeUrl", () => {
  it("keeps http(s) and resolves relative URLs", () => {
    expect(safeUrl("/api/media/x.pdf", BASE)).toBe("https://app.example.com/api/media/x.pdf");
  });
  it("drops javascript: and data: URLs", () => {
    expect(safeUrl("javascript:alert(1)", BASE)).toBeNull();
    expect(safeUrl("data:text/html,x", BASE)).toBeNull();
  });
});

describe("entriesOf", () => {
  it("reads arrays at the root or under common keys", () => {
    expect(entriesOf([1, 2])).toHaveLength(2);
    expect(entriesOf({ data: [1] })).toHaveLength(1);
    expect(entriesOf({ entries: [1, 2, 3] })).toHaveLength(3);
    expect(entriesOf({ data: { items: [1] } })).toHaveLength(1);
    expect(entriesOf({ total: 0 })).toHaveLength(0);
  });
});

describe("normalizeEntry", () => {
  it("reads the documented format: URL and size in original, date in created", () => {
    expect(normalizeEntry(specEntry("665ee36c", "Note.pdf"), 0, BASE)).toEqual({
      id: "665ee36c",
      name: "Note.pdf",
      url: "https://app.example.com/api/media/secure/external/v2/raw/upload/665ee36c.pdf",
      mimeType: "application/pdf",
      size: 3956,
      date: "2026-11-02T09:00:00Z",
      thumbnail: "https://app.example.com/api/media/thumb/665ee36c.jpg",
    });
  });
  it("reads flat entries", () => {
    expect(
      normalizeEntry({ id: "1", fileName: "Rapport.pdf", url: "https://cdn.example.com/r.pdf", mimeType: "application/pdf", size: 2048 }, 0, BASE),
    ).toEqual({ id: "1", name: "Rapport.pdf", url: "https://cdn.example.com/r.pdf", mimeType: "application/pdf", size: 2048, date: null, thumbnail: null });
  });
  it("reads files nested in medium / resourceInfo", () => {
    const file = normalizeEntry(
      { id: "e1", addedAt: "2026-12-01T10:00:00Z", medium: { fileName: "a.docx", resourceInfo: { url: "/m/a.docx", size: "10" } } },
      0,
      BASE,
    );
    expect(file).toMatchObject({ name: "a.docx", url: "https://app.example.com/m/a.docx", size: 10, date: "2026-12-01T10:00:00Z" });
  });
  it("derives the name from the URL when missing", () => {
    expect(normalizeEntry({ url: "https://cdn.example.com/dir/Note%20de%20service.pdf" }, 3, BASE)).toMatchObject({
      id: "entry-3",
      name: "Note de service.pdf",
    });
  });
  it("ignores entries with neither name nor URL", () => {
    expect(normalizeEntry({ id: "x" }, 0, BASE)).toBeNull();
    expect(normalizeEntry("nope", 0, BASE)).toBeNull();
  });
});

describe("normalizeEntries", () => {
  it("counts unrecognized entries and reports their keys", () => {
    const result = normalizeEntries({ data: [{ foo: 1 }, { name: "ok.pdf" }] }, BASE);
    expect(result.files).toHaveLength(1);
    expect(result.unrecognized).toBe(1);
    expect(result.sampleKeys).toEqual(["foo"]);
  });
});

describe("getCollectionFiles", () => {
  it("asks for the largest page and follows the cursor until there is none", async () => {
    const fetchMock = mockPages(
      { entries: [specEntry("a1", "A.pdf")], cursor: "NjYz__dHJ1ZQ==", total: 2, limit: 1 },
      { entries: [specEntry("b2", "B.pdf")], cursor: null, total: 2, limit: 1 },
    );
    const result = await getCollectionFiles(BASE, "col1");
    expect(result.files.map((f) => f.name)).toEqual(["A.pdf", "B.pdf"]);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual([
      "https://app.example.com/api/medialibrary/collections/col1/entries?limit=500",
      "https://app.example.com/api/medialibrary/collections/col1/entries?limit=500&cursor=NjYz__dHJ1ZQ%3D%3D",
    ]);
  });
  it("stops on an empty page even if a cursor is returned", async () => {
    const fetchMock = mockPages({ entries: [specEntry("a1", "A.pdf")], cursor: "c1" }, { entries: [], cursor: "c2" });
    expect((await getCollectionFiles(BASE, "col1")).files).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
