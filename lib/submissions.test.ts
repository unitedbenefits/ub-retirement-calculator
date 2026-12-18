import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildLesObjectPath, isLesObjectPath, submissionLesFileFields } from "@/lib/les-files";
import { buildSubmissionRow, insertSubmissionWithFallback, omitUnmigratedColumns } from "@/lib/submissions";

const FILE = {
  saved: true,
  path: "2026/12/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee-My-LES.pdf",
  name: "My LES.pdf",
  mime: "application/pdf",
  size: 4096,
};

const intake = {
  filler: "individual",
  name: "Ada Lovelace",
  phone: "555-0100",
  email: "ada@example.gov",
  description: "Client notes",
};

describe("submission LES file metadata", () => {
  it("stores the private object path, name, mime, and size", () => {
    const fields = submissionLesFileFields({ lesUpload: FILE, lesAutofill: {} });
    expect(fields).toEqual({
      les_uploaded: true,
      les_file_path: FILE.path,
      les_file_name: "My-LES.pdf",
      les_file_mime: "application/pdf",
      les_file_size: 4096,
    });
    expect(isLesObjectPath(buildLesObjectPath({
      filename: "My LES.pdf",
      mime: "application/pdf",
      now: new Date("2026-12-18T12:00:00Z"),
      id: "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee",
    }))).toBe(true);
  });

  it("marks the submission uploaded from auto-fill even when the file was not saved", () => {
    expect(
      submissionLesFileFields({
        lesAutofill: { scd: true },
        lesUpload: { saved: false, path: FILE.path, name: "les.pdf", mime: "application/pdf", size: 10 },
      })
    ).toEqual({
      les_uploaded: true,
      les_file_path: null,
      les_file_name: null,
      les_file_mime: null,
      les_file_size: null,
    });
  });

  it("drops a path that is not a private object key", () => {
    expect(
      submissionLesFileFields({
        lesUpload: { ...FILE, path: "../les-uploads/secret.pdf" },
      }).les_file_path
    ).toBeNull();
    expect(
      submissionLesFileFields({
        lesUpload: { ...FILE, path: "https://example.supabase.co/storage/v1/object/public/les-uploads/a.pdf" },
      })
    ).toMatchObject({ les_uploaded: false, les_file_path: null });
  });

  it("puts the file columns on the submissions row", () => {
    const built = buildSubmissionRow({
      intake,
      state: {
        advisorName: "Sam",
        federal: { salary: 85000, system: "FERS", maritalStatus: "single", union: "None" },
        tsp: { contributionMode: "percent", contributionValue: 5, taxType: "traditional" },
        fegli: { enrollment: "basic", optionBMultiple: 1 },
        goals: {},
        outside: {},
        lesUpload: FILE,
      },
      results: { gapMonthly: 100 },
      aiNarratives: null,
      advisorId: null,
    });
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    expect(built.row.salary).toBe(85000);
    expect(built.row.les_uploaded).toBe(true);
    expect(built.row.les_file_path).toBe(FILE.path);
    expect(built.row.les_file_name).toBe("My-LES.pdf");
    expect(built.row.les_file_mime).toBe("application/pdf");
    expect(built.row.les_file_size).toBe(4096);
  });
});

describe("optional column retry", () => {
  const row = {
    contact_email: "ada@example.gov",
    les_uploaded: true,
    les_file_path: FILE.path,
    les_file_name: "My-LES.pdf",
    les_file_mime: "application/pdf",
    les_file_size: 4096,
  };

  it("removes the whole LES file group when one new column is missing", () => {
    const error = new Error(
      `Supabase POST submissions failed (400): {"code":"PGRST204","message":"Could not find the 'les_file_path' column of 'submissions' in the schema cache"}`
    );
    expect(omitUnmigratedColumns(row, error)).toEqual({
      contact_email: "ada@example.gov",
      les_uploaded: true,
    });
  });

  it("does not retry a real database error", () => {
    const error = new Error(
      `Supabase POST submissions failed (400): {"code":"23514","message":"new row violates check constraint submissions_retirement_system_check"}`
    );
    expect(omitUnmigratedColumns(row, error)).toBeNull();
  });

  it("strips Clerk ids and then LES file columns when both migrations are missing", async () => {
    const attempts: Record<string, unknown>[] = [];
    const saved = await insertSubmissionWithFallback(
      { ...row, clerk_user_id: "user_123", advisor_clerk_user_id: "user_123" },
      async (body) => {
        attempts.push(body);
        if ("clerk_user_id" in body) {
          throw new Error(
            "Could not find the 'clerk_user_id' column of 'submissions' in the schema cache"
          );
        }
        if ("les_file_path" in body) {
          throw new Error("column \"les_file_name\" of relation \"submissions\" does not exist");
        }
        return [{ id: "row-2" }];
      }
    );
    expect(saved).toEqual([{ id: "row-2" }]);
    expect(attempts).toHaveLength(3);
    expect(attempts[2]).not.toHaveProperty("clerk_user_id");
    expect(attempts[2]).not.toHaveProperty("les_file_path");
    expect(attempts[2].les_uploaded).toBe(true);
    expect(attempts[2].contact_email).toBe("ada@example.gov");
  });

  it("retries the insert once without the unmigrated columns", async () => {
    const attempts: Record<string, unknown>[] = [];
    const saved = await insertSubmissionWithFallback(row, async (body) => {
      attempts.push(body);
      if ("les_file_path" in body) {
        throw new Error("column \"les_file_name\" of relation \"submissions\" does not exist");
      }
      return [{ id: "row-1" }];
    });
    expect(saved).toEqual([{ id: "row-1" }]);
    expect(attempts).toHaveLength(2);
    expect(attempts[1]).not.toHaveProperty("les_file_path");
    expect(attempts[1]).not.toHaveProperty("les_file_size");
    expect(attempts[1].les_uploaded).toBe(true);
  });
});

describe("LES storage migration", () => {
  const sql = readFileSync("supabase/migrations/20261218120000_les_private_storage.sql", "utf8");

  it("creates a private bucket and the submission columns idempotently", () => {
    expect(sql).toContain("insert into storage.buckets");
    expect(sql).toContain("on conflict (id) do nothing");
    expect(sql).toContain("'les-uploads'");
    expect(sql).toContain("false");
    expect(sql).toContain("10485760");
    expect(sql).toContain("'application/pdf'");
    expect(sql).toContain("'image/jpeg'");
    expect(sql).toContain("'image/png'");
    expect(sql).toContain("'image/gif'");
    expect(sql).toContain("'image/webp'");
    expect(sql.toLowerCase()).toContain("add column if not exists les_file_path text");
    expect(sql.toLowerCase()).toContain("add column if not exists les_file_name text");
    expect(sql.toLowerCase()).toContain("add column if not exists les_file_mime text");
    expect(sql.toLowerCase()).toContain("add column if not exists les_file_size bigint");
    expect(sql.toLowerCase()).not.toContain("create policy");
    expect(sql).not.toContain("/object/public/");
  });
});
