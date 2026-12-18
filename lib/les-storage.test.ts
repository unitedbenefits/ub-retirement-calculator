import { afterEach, describe, expect, it, vi } from "vitest";
import {
  LES_FILE_NOT_CONFIGURED_MESSAGE,
  LES_FILE_SAVED_MESSAGE,
  LES_FILE_UPLOAD_FAILED_MESSAGE,
  buildLesObjectPath,
  lesStorageUploadUrl,
  sanitizeLesFilename,
} from "@/lib/les-files";
import { uploadLesFile } from "@/lib/les-storage";

const ID = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const NOW = new Date("2026-12-18T15:00:00Z");

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("LES object paths", () => {
  it("sanitizes the filename and keeps the object out of a public URL", () => {
    expect(sanitizeLesFilename("../../etc/passwd.pdf", "application/pdf")).toBe("passwd.pdf");
    expect(sanitizeLesFilename("My LES (final).PNG", "image/png")).toBe("My-LES-final.png");
    const path = buildLesObjectPath({
      filename: "My LES.pdf",
      mime: "application/pdf",
      now: NOW,
      id: ID,
    });
    expect(path).toBe(`2026/12/${ID}-My-LES.pdf`);
    const url = lesStorageUploadUrl("https://example.supabase.co/", path);
    expect(url).toBe(`https://example.supabase.co/storage/v1/object/les-uploads/${path}`);
    expect(url).not.toContain("/object/public/");
  });
});

describe("uploadLesFile", () => {
  const bytes = new Uint8Array([1, 2, 3, 4]);

  it("reports that the file was not saved when Supabase is not configured", async () => {
    vi.stubEnv("SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SECRET_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await uploadLesFile({
      bytes,
      filename: "les.pdf",
      mime: "application/pdf",
      now: NOW,
      id: ID,
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(result.lesFileSaved).toBe(false);
    expect(result.lesFilePath).toBeNull();
    expect(result.lesFileMessage).toBe(LES_FILE_NOT_CONFIGURED_MESSAGE);
  });

  it("uploads to the private object endpoint and returns the metadata", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "test-service-role");
    const fetchMock = vi.fn(async (_url: string, _init?: RequestInit) => new Response("", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await uploadLesFile({
      bytes,
      filename: "Quarter LES.pdf",
      mime: "application/pdf",
      now: NOW,
      id: ID,
    });

    expect(result).toMatchObject({
      lesFileSaved: true,
      lesFilePath: `2026/12/${ID}-Quarter-LES.pdf`,
      lesFileName: "Quarter-LES.pdf",
      lesFileMime: "application/pdf",
      lesFileSize: 4,
      lesFileMessage: LES_FILE_SAVED_MESSAGE,
    });
    const [url, init] = fetchMock.mock.calls[0];
    if (!init) throw new Error("expected fetch init");
    expect(url).toBe(
      `https://example.supabase.co/storage/v1/object/les-uploads/2026/12/${ID}-Quarter-LES.pdf`
    );
    expect(url).not.toContain("/object/public/");
    const headers = new Headers(init.headers);
    expect(headers.get("apikey")).toBe("test-service-role");
    expect(headers.get("authorization")).toBe("Bearer test-service-role");
    expect(headers.get("content-type")).toBe("application/pdf");
    expect(headers.get("x-upsert")).toBe("false");
  });

  it("still reports a readable failure when storage rejects the upload", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_SECRET_KEY", "test-service-role");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("bucket not found", { status: 404 })));
    const result = await uploadLesFile({
      bytes,
      filename: "les.pdf",
      mime: "application/pdf",
      now: NOW,
      id: ID,
    });
    expect(result.lesFileSaved).toBe(false);
    expect(result.lesFilePath).toBeNull();
    expect(result.lesFileMessage).toBe(LES_FILE_UPLOAD_FAILED_MESSAGE);
    expect(result.lesFileName).toBe("les.pdf");
  });
});
