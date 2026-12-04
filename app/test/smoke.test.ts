import { describe, expect, it } from "vitest";
import { createAdmin } from "../src/index.js";
import { users } from "./fixtures/schema-sqlite.js";

describe("public entry", () => {
  it("exports createAdmin and can register a table", () => {
    const admin = createAdmin({
      db: {},
      dialect: "sqlite",
      basePath: "/admin",
      secret: "s".repeat(32),
      auth: { verifyCredentials: async () => null },
    });
    expect(() => admin.register(users)).not.toThrow();
    expect(admin.app).toBeDefined();
  });
});
