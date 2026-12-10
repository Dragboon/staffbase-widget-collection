import { screen } from "@testing-library/dom";

import "../dev/bootstrap";

function mockFetch(routes: Record<string, { status: number; body: unknown }>): jest.Mock {
  const mock = jest.fn((url: string) => {
    const key = Object.keys(routes).find((suffix) => url.split("?")[0].endsWith(suffix));
    const { status, body } = key ? routes[key] : { status: 404, body: {} };
    return Promise.resolve({ ok: status >= 200 && status < 300, status, json: () => Promise.resolve(body) });
  });
  global.fetch = mock as unknown as typeof fetch;
  return mock;
}

describe("Widget integration", () => {
  beforeAll(async () => {
    document.body.innerHTML = `<div id="preview"></div><div id="config"></div>`;
    await import("./index");
  });

  it("lists the files of the collection with the reader's cookies", async () => {
    const fetchMock = mockFetch({
      "/collections/abc123": { status: 200, body: { name: "Notes de service" } },
      "/collections/abc123/entries": {
        status: 200,
        // format MediaLibraryEntryDto de la spec OpenAPI
        body: {
          entries: [
            {
              id: "1",
              created: "2026-11-02T12:00:00Z",
              mimeType: "application/pdf",
              type: "pdf",
              fileName: "Note 2.pdf",
              fileExtension: "pdf",
              original: { size: 2048, url: "/api/media/secure/external/v2/raw/upload/1.pdf" },
            },
          ],
          cursor: null,
          total: 1,
          limit: 500,
        },
      },
    });
    const widget = document.createElement("collection-widget");
    widget.setAttribute("collection-id", "abc123");
    document.body.appendChild(widget);

    expect(await screen.findByText("Notes de service")).toBeInTheDocument();
    const link = await screen.findByRole("link", { name: /^Note 2\.pdf/ });
    expect(link).toHaveAttribute("href", `${window.location.origin}/api/media/secure/external/v2/raw/upload/1.pdf`);
    expect(screen.getByText("2 Ko · 2 nov. 2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Télécharger Note 2.pdf" })).toHaveAttribute("download");
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/medialibrary\/collections\/abc123\/entries\?limit=500$/),
      expect.objectContaining({ credentials: "include" }),
    );
    widget.remove();
  });

  it("shows a neutral message to readers when the API refuses access", async () => {
    mockFetch({ "/collections/zzz/entries": { status: 403, body: {} } });
    const widget = document.createElement("collection-widget");
    widget.setAttribute("collection-id", "zzz");
    widget.setAttribute("heading", "-");
    document.body.appendChild(widget);
    expect(await screen.findByText("Les fichiers ne peuvent pas être affichés.")).toBeInTheDocument();
    widget.remove();
  });

  it("calls nothing when no collection is configured", () => {
    const fetchMock = mockFetch({});
    const widget = document.createElement("collection-widget");
    document.body.appendChild(widget);
    expect(fetchMock).not.toHaveBeenCalled();
    widget.remove();
  });
});
