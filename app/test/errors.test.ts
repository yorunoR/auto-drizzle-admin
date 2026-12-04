import { DrizzleQueryError } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { classifyDbError, describeForLog, isDbError } from "../src/data/errors.js";

const coded = (code: string, name = "SqliteError") =>
  Object.assign(new Error("boom"), { code, name });

describe("classifyDbError", () => {
  it("maps driver codes to kinds", () => {
    expect(classifyDbError(coded("SQLITE_CONSTRAINT_UNIQUE"))).toBe("unique");
    expect(classifyDbError(coded("SQLITE_CONSTRAINT_PRIMARYKEY"))).toBe("unique");
    expect(classifyDbError(coded("23505"))).toBe("unique");
    expect(classifyDbError(coded("SQLITE_CONSTRAINT_FOREIGNKEY"))).toBe("foreignKey");
    expect(classifyDbError(coded("23503"))).toBe("foreignKey");
    expect(classifyDbError(coded("SQLITE_CONSTRAINT_NOTNULL"))).toBe("notNull");
    expect(classifyDbError(coded("23502"))).toBe("notNull");
    expect(classifyDbError(coded("SQLITE_BUSY"))).toBe("other");
  });

  it("looks into the cause chain, which is where drizzle keeps the driver error", () => {
    const inner = coded("SQLITE_CONSTRAINT_UNIQUE");
    const wrapped = new DrizzleQueryError("insert into ...", [], inner);
    expect(classifyDbError(wrapped)).toBe("unique");
    expect(classifyDbError(new Error("outer", { cause: inner }))).toBe("unique");
  });

  it("returns other for values that are not errors", () => {
    expect(classifyDbError(new Error("plain"))).toBe("other");
    expect(classifyDbError(undefined)).toBe("other");
    expect(classifyDbError("string")).toBe("other");
  });

  it("does not loop forever on a cyclic cause", () => {
    const a = new Error("a");
    Object.assign(a, { cause: a });
    expect(classifyDbError(a)).toBe("other");
  });
});

describe("describeForLog", () => {
  it("returns the kind, name and code only", () => {
    expect(describeForLog(coded("SQLITE_CONSTRAINT_UNIQUE"))).toBe(
      "unique SqliteError SQLITE_CONSTRAINT_UNIQUE",
    );
  });

  it("falls back to '-' for unsafe tokens", () => {
    const err = Object.assign(new Error("x"), { code: "25\n005", name: "evil name" });
    expect(describeForLog(err)).toBe("other - -");
  });

  it("never includes the message", () => {
    const err = Object.assign(new Error("insert into users values (secret)"), {
      code: "SQLITE_BUSY",
      name: "SqliteError",
    });
    expect(describeForLog(err)).not.toContain("secret");
  });
});

describe("isDbError", () => {
  it("is true for a drizzle query error or anything with a string code", () => {
    expect(isDbError(new DrizzleQueryError("select 1", [], new Error("x")))).toBe(true);
    expect(isDbError(coded("SQLITE_BUSY"))).toBe(true);
    expect(isDbError(new Error("plain"))).toBe(false);
    expect(isDbError({ code: 42 })).toBe(false);
  });
});
