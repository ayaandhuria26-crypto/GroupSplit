import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, parseEncryptionKey, TokenDecryptError, TokenKeyError } from "./tokenCipher";

const key = randomBytes(32);
const secret = JSON.stringify({ accessToken: "ya29.example", refreshToken: "1//example" });

describe("encryptToken / decryptToken", () => {
  it("round-trips the original text", () => {
    const payload = encryptToken(secret, key);
    expect(decryptToken(payload, key)).toBe(secret);
  });

  it("uses the v1 format and never contains the plaintext", () => {
    const payload = encryptToken(secret, key);
    expect(payload.split(".")).toHaveLength(4);
    expect(payload.startsWith("v1.")).toBe(true);
    expect(payload).not.toContain("ya29");
  });

  it("uses a fresh IV each time", () => {
    expect(encryptToken(secret, key)).not.toBe(encryptToken(secret, key));
  });

  it("rejects modified ciphertext", () => {
    const [version, iv, tag, ciphertext] = encryptToken(secret, key).split(".") as [string, string, string, string];
    const bytes = Buffer.from(ciphertext, "base64url");
    bytes[0] = (bytes[0] ?? 0) ^ 0xff;
    const tampered = [version, iv, tag, bytes.toString("base64url")].join(".");

    expect(() => decryptToken(tampered, key)).toThrow(TokenDecryptError);
  });

  it("rejects a modified auth tag", () => {
    const [version, iv, tag, ciphertext] = encryptToken(secret, key).split(".") as [string, string, string, string];
    const bytes = Buffer.from(tag, "base64url");
    bytes[0] = (bytes[0] ?? 0) ^ 0xff;

    expect(() => decryptToken([version, iv, bytes.toString("base64url"), ciphertext].join("."), key)).toThrow(TokenDecryptError);
  });

  it("rejects the wrong key", () => {
    const payload = encryptToken(secret, key);
    expect(() => decryptToken(payload, randomBytes(32))).toThrow(TokenDecryptError);
  });

  it.each(["", "not-a-token", "v2.a.b.c", "v1.a.b", "v1.AAAA.BBBB.CCCC"])("rejects bad format %j", (payload) => {
    expect(() => decryptToken(payload, key)).toThrow(TokenDecryptError);
  });

  it("does not leak token text in error messages", () => {
    expect.assertions(1);
    const payload = encryptToken(secret, key);
    try {
      decryptToken(payload, randomBytes(32));
    } catch (error) {
      expect((error as Error).message).not.toContain("ya29");
    }
  });
});

describe("parseEncryptionKey", () => {
  it("accepts a 32-byte base64 key", () => {
    expect(parseEncryptionKey(randomBytes(32).toString("base64"))).toHaveLength(32);
  });

  it("explains how to create a missing key", () => {
    expect(() => parseEncryptionKey(undefined)).toThrow(/TOKEN_ENCRYPTION_KEY/);
    expect(() => parseEncryptionKey("  ")).toThrow(TokenKeyError);
  });

  it("rejects keys of the wrong length", () => {
    expect(() => parseEncryptionKey(randomBytes(16).toString("base64"))).toThrow(/32 bytes/);
  });
});
