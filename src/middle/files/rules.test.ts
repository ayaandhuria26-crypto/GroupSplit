import { describe, expect, it } from "vitest";
import { demoFileId } from "@/middle/demo/fileIds";
import {
  canUnlink,
  checkFileName,
  checkLinkable,
  closedProblem,
  fileKind,
  isFileKind,
  isUnlinkFailure,
  isValidDriveFileId,
  linkedFileUrl,
  mimeTypeFor,
  openInGoogleUrl,
  pickedFileIds,
} from "./rules";

const DOC = "application/vnd.google-apps.document";
const SLIDES = "application/vnd.google-apps.presentation";

describe("fileKind", () => {
  it("recognises Docs and Slides", () => {
    expect(fileKind(DOC)).toBe("document");
    expect(fileKind(SLIDES)).toBe("presentation");
  });

  it("rejects everything else", () => {
    expect(fileKind("application/vnd.google-apps.spreadsheet")).toBeNull();
    expect(fileKind("application/pdf")).toBeNull();
    expect(fileKind(null)).toBeNull();
    expect(fileKind("")).toBeNull();
    expect(fileKind("constructor")).toBeNull();
  });

  it("matches the type a new file is made with", () => {
    expect(fileKind(mimeTypeFor("document"))).toBe("document");
    expect(fileKind(mimeTypeFor("presentation"))).toBe("presentation");
    expect(isFileKind("spreadsheet")).toBe(false);
  });
});

describe("openInGoogleUrl", () => {
  it("builds the editor link for each kind", () => {
    expect(openInGoogleUrl("document", "abc123XYZ_-")).toBe("https://docs.google.com/document/d/abc123XYZ_-/edit");
    expect(openInGoogleUrl("presentation", "abc123XYZ_-")).toBe(
      "https://docs.google.com/presentation/d/abc123XYZ_-/edit",
    );
  });

  it("falls back to the Drive viewer and escapes the id", () => {
    expect(openInGoogleUrl(null, "a/b")).toBe("https://drive.google.com/file/d/a%2Fb/view");
  });
});

describe("linkedFileUrl", () => {
  it("opens a real file in Google, and has nothing to open for a file of a demo", () => {
    expect(linkedFileUrl("document", "abc123XYZ_-")).toBe("https://docs.google.com/document/d/abc123XYZ_-/edit");
    expect(linkedFileUrl("document", demoFileId("286fdbec-4f90-4160-97ff-58e13907319c"))).toBeNull();
  });
});

describe("isValidDriveFileId", () => {
  it("accepts typical Drive ids", () => {
    expect(isValidDriveFileId("1AbCdEfGhIjKlMnOpQrStUvWxYz_0123456789-xy")).toBe(true);
  });

  it("rejects short, odd or non-string values", () => {
    expect(isValidDriveFileId("short")).toBe(false);
    expect(isValidDriveFileId("../../etc/passwd")).toBe(false);
    expect(isValidDriveFileId("abc def ghi jkl")).toBe(false);
    expect(isValidDriveFileId(42)).toBe(false);
    expect(isValidDriveFileId(undefined)).toBe(false);
  });
});

describe("pickedFileIds", () => {
  const id = (n: number) => `drive-file-id-${n}`;

  it("accepts up to 10 ids and drops repeats", () => {
    expect(pickedFileIds([id(1), id(2), id(1)])).toEqual([id(1), id(2)]);
    expect(pickedFileIds(Array.from({ length: 10 }, (_, n) => id(n)))).toHaveLength(10);
  });

  it("refuses the whole list when anything is off", () => {
    expect(pickedFileIds([])).toBeNull();
    expect(pickedFileIds("drive-file-id-1")).toBeNull();
    expect(pickedFileIds([id(1), "../../etc/passwd"])).toBeNull();
    expect(pickedFileIds(Array.from({ length: 11 }, (_, n) => id(n)))).toBeNull();
  });
});

describe("checkFileName", () => {
  it("tidies up spaces", () => {
    expect(checkFileName("  Volcano \n poster ")).toEqual({ ok: true, name: "Volcano poster" });
  });

  it("asks for a name, and for a shorter one", () => {
    expect(checkFileName("   ")).toMatchObject({ ok: false, error: expect.stringContaining("name") });
    expect(checkFileName(null)).toMatchObject({ ok: false });
    expect(checkFileName("x".repeat(200))).toMatchObject({ ok: true });
    expect(checkFileName("x".repeat(201))).toMatchObject({ ok: false, error: expect.stringContaining("200") });
  });
});

describe("checkLinkable", () => {
  const editable = { mimeType: DOC, trashed: false, canEdit: true, canReadRevisions: true };

  it("allows an editable Doc with readable history", () => {
    expect(checkLinkable(editable)).toBeNull();
    expect(checkLinkable({ ...editable, mimeType: SLIDES })).toBeNull();
  });

  it("refuses unsupported types first", () => {
    expect(checkLinkable({ ...editable, mimeType: "application/pdf", canEdit: false })).toBe("unsupported_type");
  });

  it("refuses trashed files", () => {
    expect(checkLinkable({ ...editable, trashed: true })).toBe("trashed");
  });

  it("refuses view-only files", () => {
    expect(checkLinkable({ ...editable, canEdit: false, canReadRevisions: false })).toBe("cannot_edit");
  });

  it("refuses files whose history can't be read", () => {
    expect(checkLinkable({ ...editable, canReadRevisions: false })).toBe("cannot_read_history");
  });
});

describe("canUnlink", () => {
  it("lets the person who linked it unlink", () => {
    expect(canUnlink({ viewerId: "u1", linkedBy: "u1", isCreator: false })).toBe(true);
  });

  it("lets the project creator unlink anything", () => {
    expect(canUnlink({ viewerId: "u2", linkedBy: "u1", isCreator: true })).toBe(true);
    expect(canUnlink({ viewerId: "u2", linkedBy: null, isCreator: true })).toBe(true);
  });

  it("stops other members", () => {
    expect(canUnlink({ viewerId: "u2", linkedBy: "u1", isCreator: false })).toBe(false);
    expect(canUnlink({ viewerId: "u2", linkedBy: null, isCreator: false })).toBe(false);
  });
});

describe("closedProblem", () => {
  it("lets a real, open project change its files", () => {
    expect(closedProblem({ status: "active", isDemo: false })).toBeNull();
    expect(closedProblem({ status: "submitted", isDemo: false })).toBe("turned_in");
    expect(closedProblem({ status: "archived", isDemo: false })).toBe("archived");
  });

  it("never lets a made-up project do that", () => {
    expect(closedProblem({ status: "active", isDemo: true })).toBe("demo");
    // Taking it back wouldn't help, so "turned in" isn't the reason to give.
    expect(closedProblem({ status: "submitted", isDemo: true })).toBe("demo");
  });
});

describe("isUnlinkFailure", () => {
  it("recognises only our own codes in the URL", () => {
    expect(isUnlinkFailure("has_history")).toBe(true);
    expect(isUnlinkFailure("demo")).toBe(true);
    expect(isUnlinkFailure("<script>")).toBe(false);
    expect(isUnlinkFailure("constructor")).toBe(false);
    expect(isUnlinkFailure(undefined)).toBe(false);
  });
});
