import { describe, expect, it } from "vitest";
import { STORAGE_KEY } from "@/components/wizard-state";
import { loadIntake, saveIntake } from "@/lib/intake";
import { memoryStore, readEither, removeBoth, writeBoth } from "@/lib/persist";

describe("browser persistence", () => {
  it("prefers sessionStorage and falls back to localStorage", () => {
    const session = memoryStore({ draft: "session" });
    const local = memoryStore({ draft: "local", onlyLocal: "kept" });
    const stores = { session, local };

    expect(readEither("draft", stores)).toBe("session");
    expect(readEither("onlyLocal", stores)).toBe("kept");

    writeBoth("draft", "updated", stores);
    expect(session.getItem("draft")).toBe("updated");
    expect(local.getItem("draft")).toBe("updated");

    removeBoth("draft", stores);
    expect(readEither("draft", stores)).toBeNull();
  });

  it("keeps writing to localStorage when sessionStorage throws", () => {
    const session = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const local = memoryStore();
    writeBoth("ub-intake", "{\"ok\":true}", { session, local });
    expect(local.getItem("ub-intake")).toBe("{\"ok\":true}");
    expect(readEither("ub-intake", { session, local })).toBe("{\"ok\":true}");
  });

  it("round-trips intake across both stores", () => {
    const stores = { session: memoryStore(), local: memoryStore() };
    saveIntake(
      {
        filler: "individual",
        name: "Jane Client",
        phone: "555",
        email: "jane@example.gov",
        description: "notes",
        referralSource: "Email",
        referralEvent: "",
      },
      stores
    );
    stores.session.removeItem("ub-intake");
    expect(loadIntake(stores)?.name).toBe("Jane Client");
    expect(loadIntake(stores)?.filler).toBe("individual");
    expect(loadIntake(stores)?.referralSource).toBe("Email");
    expect(STORAGE_KEY).toBe("ub-calc-state");
  });
});
