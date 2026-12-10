import { fileTypeLabel, formatSize, parseMaxItems, resolveHeading, sortFiles } from "./collection-widget";
import { CollectionFile } from "./collection-api";

const f = (name: string, date: string | null = null): CollectionFile => ({ id: name, name, url: null, mimeType: null, size: null, date });

describe("helpers", () => {
  it("formats sizes", () => {
    expect(formatSize(null)).toBeNull();
    expect(formatSize(532)).toBe("532 o");
    expect(formatSize(1536)).toBe("1,5 Ko");
    expect(formatSize(5 * 1024 * 1024, "en")).toBe("5 MB");
  });
  it("labels file types", () => {
    expect(fileTypeLabel({ name: "a.pdf", mimeType: null })).toBe("PDF");
    expect(fileTypeLabel({ name: "sans extension", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe("DOCX");
    expect(fileTypeLabel({ name: "x", mimeType: null })).toBeNull();
  });
  it("sorts by name (natural order), by date or keeps API order", () => {
    const files = [f("Doc 10.pdf", "2026-01-01"), f("doc 2.pdf", "2026-03-01"), f("Annexe.pdf", null)];
    expect(sortFiles(files).map((x) => x.name)).toEqual(["Annexe.pdf", "doc 2.pdf", "Doc 10.pdf"]);
    expect(sortFiles(files, "recent").map((x) => x.name)).toEqual(["doc 2.pdf", "Doc 10.pdf", "Annexe.pdf"]);
    expect(sortFiles(files, "none")).toEqual(files);
  });
  it("parses max items and headings", () => {
    expect(parseMaxItems("3")).toBe(3);
    expect(parseMaxItems("0")).toBe(0);
    expect(parseMaxItems(undefined)).toBe(0);
    expect(resolveHeading("", "Ma collection")).toBe("Ma collection");
    expect(resolveHeading("Titre", "Ma collection")).toBe("Titre");
    expect(resolveHeading(" - ", "Ma collection")).toBeNull();
  });
});
