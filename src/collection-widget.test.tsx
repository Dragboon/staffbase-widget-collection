import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";

import { CollectionView, fileKind, fileTypeLabel, formatDate, formatSize, parseMaxItems, resolveHeading, sortFiles } from "./collection-widget";
import { CollectionFile, CollectionResult } from "./collection-api";
import { THEME, TYPOGRAPHY } from "./platform-style";

const f = (name: string, date: string | null = null, extra: Partial<CollectionFile> = {}): CollectionFile => ({
  id: name,
  name,
  url: null,
  mimeType: null,
  size: null,
  date,
  thumbnail: null,
  ...extra,
});

const ready = (files: CollectionFile[]) => ({
  status: "ready" as const,
  result: { files, unrecognized: 0, sampleKeys: [] } as CollectionResult,
  name: "Ma collection",
});

describe("helpers", () => {
  it("formats sizes", () => {
    expect(formatSize(null)).toBeNull();
    expect(formatSize(532)).toBe("532 o");
    expect(formatSize(1536)).toBe("1,5 Ko");
    expect(formatSize(5 * 1024 * 1024, "en")).toBe("5 MB");
  });
  it("formats dates in the page language", () => {
    expect(formatDate("2026-07-30T12:00:00Z")).toBe("30 juil. 2026");
    expect(formatDate("2026-07-30T12:00:00Z", "en")).toBe("Jul 30, 2026");
    expect(formatDate(null)).toBeNull();
  });
  it("labels file types", () => {
    expect(fileTypeLabel({ name: "a.pdf", mimeType: null })).toBe("PDF");
    expect(fileTypeLabel({ name: "sans extension", mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" })).toBe("DOCX");
    expect(fileTypeLabel({ name: "x", mimeType: null })).toBeNull();
  });
  it("groups files by kind for the type tile", () => {
    expect(fileKind({ name: "a.pdf", mimeType: null })).toBe("pdf");
    expect(fileKind({ name: "b.xlsx", mimeType: null })).toBe("sheet");
    expect(fileKind({ name: "c.png", mimeType: "image/png" })).toBe("image");
    expect(fileKind({ name: "d", mimeType: null })).toBe("other");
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

describe("theme", () => {
  it("reads the platform theme variables first, the legacy ones as fallback", () => {
    expect(TYPOGRAPHY["font-family"]).toMatch(/^var\(--designer-body-font-family, var\(--sb-typography-body-font-family,/);
    expect(TYPOGRAPHY.color).toMatch(/^var\(--sb-text-color-neutral-strong, var\(--sb-color-legacy-text-color,/);
    expect(THEME.link).toMatch(/^var\(--designer-link-color, var\(--sb-link-text-color-primary, var\(--sb-color-legacy-link-color,/);
  });
});

describe("CollectionView", () => {
  it("opens a file from the whole row and offers a separate download", () => {
    const file = f("Note.pdf", "2026-11-02T12:00:00Z", { url: "https://app.example.com/api/media/n.pdf", mimeType: "application/pdf", size: 2048 });
    render(<CollectionView state={ready([file])} />);
    const open = screen.getByRole("link", { name: /^Note\.pdf/ });
    expect(open).toHaveAttribute("href", file.url);
    expect(open).toHaveAttribute("target", "_blank");
    expect(within(open).getByText("PDF")).toBeInTheDocument();
    expect(within(open).getByText("2 Ko · 2 nov. 2026")).toBeInTheDocument();
    const download = screen.getByRole("link", { name: "Télécharger Note.pdf" });
    expect(download).toHaveAttribute("href", file.url);
    expect(download).toHaveAttribute("download");
  });

  it("shows the image thumbnail, and the type tile if it fails to load", () => {
    const image = f("photo.png", null, { url: "https://app.example.com/p.png", mimeType: "image/png", thumbnail: "https://app.example.com/t.png" });
    const { container } = render(<CollectionView state={ready([image])} />);
    const thumb = container.querySelector("img") as HTMLImageElement;
    expect(thumb).toHaveAttribute("src", "https://app.example.com/t.png");
    fireEvent.error(thumb);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("PNG")).toBeInTheDocument();
  });

  it("shows the first files and reveals the others on demand, keeping keyboard focus", () => {
    const files = ["A.pdf", "B.pdf", "C.pdf"].map((n) => f(n, null, { url: `https://app.example.com/${n}` }));
    render(<CollectionView state={ready(files)} maxItems="2" />);
    expect(screen.queryByRole("link", { name: /^C\.pdf/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Afficher 1 autre fichier" }));
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: /^C\.pdf/ })).toHaveFocus();
  });

  it("words the reveal button in the page language", () => {
    const files = ["A.pdf", "B.pdf", "C.pdf"].map((n) => f(n));
    render(<CollectionView state={ready(files)} maxItems="1" pageLanguage="en" />);
    expect(screen.getByRole("button", { name: "Show 2 more files" })).toBeInTheDocument();
  });
});
