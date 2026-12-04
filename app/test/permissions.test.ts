import { describe, expect, it } from "vitest";
import { ACTION_PERMISSION, can, canAny } from "../src/request/permissions.js";
import type { ResolvedModel } from "../src/types.js";

const user = { id: "u1", name: "User" };

/** 権限だけを持つ最小限のモデル。 */
const model = (perms: Partial<Record<"view" | "add" | "change" | "delete", boolean>>) =>
  ({
    permissions: {
      view: () => perms.view ?? false,
      add: () => perms.add ?? false,
      change: () => perms.change ?? false,
      delete: () => perms.delete ?? false,
    },
  }) as unknown as ResolvedModel;

describe("can / canAny", () => {
  it("asks the model's permission function", () => {
    expect(can(model({ view: true }), "view", user)).toBe(true);
    expect(can(model({ view: true }), "delete", user)).toBe(false);
  });

  it("hides a model only when no permission is held", () => {
    expect(canAny(model({}), user)).toBe(false);
    expect(canAny(model({ view: true }), user)).toBe(true);
    expect(canAny(model({ delete: true }), user)).toBe(true);
  });

  it("gives custom actions the change permission", () => {
    expect(ACTION_PERMISSION).toBe("change");
  });
});
