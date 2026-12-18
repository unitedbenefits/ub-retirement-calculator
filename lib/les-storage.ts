/**
 * Server-only upload into the private `les-uploads` bucket.
 * Import this from API routes only — it uses the service-role key.
 */

import {
  buildLesObjectPath,
  isLesMimeType,
  LES_BUCKET,
  LES_FILE_NOT_CONFIGURED_MESSAGE,
  LES_FILE_SAVED_MESSAGE,
  LES_FILE_UPLOAD_FAILED_MESSAGE,
  LES_MAX_BYTES,
  sanitizeLesFilename,
  type LesMimeType,
} from "@/lib/les-files";
import { supabaseConfigured, supabaseStorageUpload } from "@/lib/supabase-server";

export interface LesFileUploadFields {
  lesFilePath: string | null;
  lesFileName: string | null;
  lesFileMime: string | null;
  lesFileSize: number | null;
  lesFileSaved: boolean;
  lesFileMessage: string;
}

function unsaved(filename: string, mime: string, size: number, message: string): LesFileUploadFields {
  return {
    lesFilePath: null,
    lesFileName: sanitizeLesFilename(filename, mime),
    lesFileMime: mime,
    lesFileSize: size,
    lesFileSaved: false,
    lesFileMessage: message,
  };
}

/**
 * Upload one LES into private storage. A storage or configuration failure
 * does not throw — parsing can still succeed and report that the file was not saved.
 */
export async function uploadLesFile(input: {
  bytes: Uint8Array;
  filename: string;
  mime: string;
  now?: Date;
  id?: string;
}): Promise<LesFileUploadFields> {
  const filename = input.filename || "les";
  const size = input.bytes.byteLength;
  if (!isLesMimeType(input.mime) || size < 1 || size > LES_MAX_BYTES) {
    return unsaved(filename, input.mime, size, LES_FILE_UPLOAD_FAILED_MESSAGE);
  }
  const mime: LesMimeType = input.mime;
  if (!supabaseConfigured()) {
    return unsaved(filename, mime, size, LES_FILE_NOT_CONFIGURED_MESSAGE);
  }

  const objectPath = buildLesObjectPath({ filename, mime, now: input.now, id: input.id });
  try {
    await supabaseStorageUpload(LES_BUCKET, objectPath, input.bytes, mime);
  } catch (error) {
    console.error("LES storage upload failed:", error instanceof Error ? error.message : error);
    return unsaved(filename, mime, size, LES_FILE_UPLOAD_FAILED_MESSAGE);
  }

  return {
    lesFilePath: objectPath,
    lesFileName: sanitizeLesFilename(filename, mime),
    lesFileMime: mime,
    lesFileSize: size,
    lesFileSaved: true,
    lesFileMessage: LES_FILE_SAVED_MESSAGE,
  };
}
