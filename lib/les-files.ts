/**
 * Pure LES file helpers shared by the upload route, wizard mapping, and
 * submission row. No Supabase client — safe to import from tests and UI.
 */

export const LES_BUCKET = "les-uploads";
export const LES_MAX_BYTES = 10 * 1024 * 1024;

export const LES_ALLOWED_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
] as const;

export type LesMimeType = (typeof LES_ALLOWED_MIME_TYPES)[number];

const MIME_EXTENSION: Record<LesMimeType, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/gif": "gif",
  "image/webp": "webp",
};

/** YYYY/MM/uuid-filename.ext — no `..`, no leading slash. */
const LES_OBJECT_PATH =
  /^[0-9]{4}\/(0[1-9]|1[0-2])\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9][A-Za-z0-9._-]{0,80}$/;

export const LES_FILE_SAVED_MESSAGE =
  "Your LES file was saved in private storage and will be included with your results.";
export const LES_FILE_NOT_CONFIGURED_MESSAGE =
  "File storage isn't configured, so this LES was not saved.";
export const LES_FILE_UPLOAD_FAILED_MESSAGE =
  "We couldn't save this LES file.";

export function isLesMimeType(value: string): value is LesMimeType {
  return (LES_ALLOWED_MIME_TYPES as readonly string[]).includes(value);
}

export function isLesObjectPath(value: string): boolean {
  return LES_OBJECT_PATH.test(value);
}

/** Display/storage filename: no directories, mime-matched extension, safe characters only. */
export function sanitizeLesFilename(filename: string, mime: string): string {
  const ext = isLesMimeType(mime) ? MIME_EXTENSION[mime] : "bin";
  const base = (filename || "les").split(/[/\\]/).pop() || "les";
  const withoutExt = base.replace(/\.[^.]+$/, "");
  const stem = withoutExt
    .normalize("NFKD")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[._-]+|[._-]+$/g, "")
    .slice(0, 60);
  return `${stem || "les"}.${ext}`;
}

export function buildLesObjectPath(input: {
  filename: string;
  mime: string;
  now?: Date;
  id?: string;
}): string {
  const now = input.now ?? new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const id = input.id ?? crypto.randomUUID();
  return `${yyyy}/${mm}/${id}-${sanitizeLesFilename(input.filename, input.mime)}`;
}

export function lesStorageUploadUrl(projectUrl: string, objectPath: string): string {
  const base = projectUrl.replace(/\/+$/, "");
  const encoded = objectPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `${base}/storage/v1/object/${LES_BUCKET}/${encoded}`;
}

export interface SubmissionLesFileColumns {
  les_uploaded: boolean;
  les_file_path: string | null;
  les_file_name: string | null;
  les_file_mime: string | null;
  les_file_size: number | null;
}

const AUTOFILL_FLAGS = [
  "salary",
  "scd",
  "retirementSystem",
  "tsp",
  "tspTax",
  "fegli",
  "fehb",
  "hsa",
] as const;

/**
 * Columns for public.submissions. A file is stored only when the upload was
 * saved and the path, mime, and size still match what the server wrote.
 */
export function submissionLesFileFields(state: {
  lesAutofill?: Record<string, unknown> | null;
  lesUpload?: Record<string, unknown> | null;
} | null | undefined): SubmissionLesFileColumns {
  const autofill = state?.lesAutofill ?? {};
  const filled = AUTOFILL_FLAGS.some((key) => autofill[key] === true);
  const upload = state?.lesUpload;
  const empty: SubmissionLesFileColumns = {
    les_uploaded: filled,
    les_file_path: null,
    les_file_name: null,
    les_file_mime: null,
    les_file_size: null,
  };
  if (!upload || upload.saved !== true) return empty;

  const path = typeof upload.path === "string" ? upload.path : "";
  const mime = typeof upload.mime === "string" ? upload.mime : "";
  const size = upload.size;
  if (!isLesObjectPath(path) || !isLesMimeType(mime)) return empty;
  if (typeof size !== "number" || !Number.isInteger(size) || size < 1 || size > LES_MAX_BYTES) return empty;

  const name = sanitizeLesFilename(typeof upload.name === "string" ? upload.name : "les", mime);
  return {
    les_uploaded: true,
    les_file_path: path,
    les_file_name: name,
    les_file_mime: mime,
    les_file_size: size,
  };
}
