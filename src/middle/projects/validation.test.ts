import { describe, expect, it } from "vitest";
import { isUuid, isValidIsoDate, validateNewProject } from "./validation";

describe("validateNewProject", () => {
  it("accepts a name with no optional fields", () => {
    expect(validateNewProject({ name: "Civil War podcast", className: "", dueDate: "" })).toEqual({
      ok: true,
      value: { name: "Civil War podcast", className: null, dueDate: null },
    });
  });

  it("trims and collapses whitespace", () => {
    const result = validateNewProject({ name: "  Civil   War  ", className: " APUSH  p3 ", dueDate: " 2027-02-21 " });
    expect(result).toEqual({
      ok: true,
      value: { name: "Civil War", className: "APUSH p3", dueDate: "2027-02-21" },
    });
  });

  it("requires a name", () => {
    const result = validateNewProject({ name: "   ", className: "", dueDate: "" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.name).toBeDefined();
  });

  it("treats a missing or non-text name as empty", () => {
    expect(validateNewProject({ name: null, className: undefined, dueDate: 42 }).ok).toBe(false);
  });

  it("enforces the 120-character limits", () => {
    expect(validateNewProject({ name: "x".repeat(120), className: "", dueDate: "" }).ok).toBe(true);

    const longName = validateNewProject({ name: "x".repeat(121), className: "", dueDate: "" });
    expect(longName.ok).toBe(false);
    if (!longName.ok) expect(longName.errors.name).toMatch(/120/);

    const longClass = validateNewProject({ name: "ok", className: "y".repeat(121), dueDate: "" });
    expect(longClass.ok).toBe(false);
    if (!longClass.ok) expect(longClass.errors.className).toBeDefined();
  });

  it("rejects an invalid due date and reports every bad field at once", () => {
    const result = validateNewProject({ name: "", className: "", dueDate: "2027-02-30" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.name).toBeDefined();
      expect(result.errors.dueDate).toBeDefined();
    }
  });
});

describe("isValidIsoDate", () => {
  it("accepts real calendar dates", () => {
    expect(isValidIsoDate("2027-02-21")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true);
  });

  it("rejects impossible dates and other formats", () => {
    expect(isValidIsoDate("2027-02-29")).toBe(false);
    expect(isValidIsoDate("2027-13-01")).toBe(false);
    expect(isValidIsoDate("02/21/2027")).toBe(false);
    expect(isValidIsoDate("2027-2-21")).toBe(false);
  });
});

describe("isUuid", () => {
  it("accepts UUIDs in either case", () => {
    expect(isUuid("a1000000-0000-0000-0000-000000000001")).toBe(true);
    expect(isUuid("A1000000-0000-0000-0000-00000000000F")).toBe(true);
  });

  it("rejects anything else", () => {
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("a1000000-0000-0000-0000-000000000001x")).toBe(false);
    expect(isUuid("")).toBe(false);
  });
});
