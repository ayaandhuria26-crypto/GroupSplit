import { describe, expect, it } from "vitest";
import {
  canUnlink,
  checkLinkable,
  fileKind,
  isUnlinkFailure,
  isValidDriveFileId,
  linkFailureMessage,
  openInGoogleUrl,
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

describe("messages", () => {
  it("has a plain-language message for every failure", () => {
    expect(linkFailureMessage("cannot_edit")).toMatch(/edit access/);
    expect(linkFailureMessage("reconnect")).toMatch(/Reconnect/);
  });

  it("recognises unlink failure codes from the URL", () => {
    expect(isUnlinkFailure("has_history")).toBe(true);
    expect(isUnlinkFailure("<script>")).toBe(false);
    expect(isUnlinkFailure(undefined)).toBe(false);
  });
});
