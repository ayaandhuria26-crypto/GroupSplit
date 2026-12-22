import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// AES-256-GCM: encrypts and also detects any change to the stored text.
// Stored format: v1.<iv>.<auth tag>.<ciphertext>, each part base64url.
// The version prefix lets us rotate to a new key or algorithm later.

const VERSION = "v1";
const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export class TokenKeyError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenKeyError";
  }
}

export class TokenDecryptError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TokenDecryptError";
  }
}

export function parseEncryptionKey(raw: string | undefined): Buffer {
  if (!raw?.trim()) {
    throw new TokenKeyError(
      "Missing environment variable TOKEN_ENCRYPTION_KEY. Generate one with: " +
        `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`,
    );
  }

  const key = Buffer.from(raw.trim(), "base64");
  if (key.length !== KEY_BYTES) {
    throw new TokenKeyError(`TOKEN_ENCRYPTION_KEY must be ${KEY_BYTES} bytes encoded as base64 (got ${key.length} bytes).`);
  }
  return key;
}

function keyFromEnv(): Buffer {
  return parseEncryptionKey(process.env.TOKEN_ENCRYPTION_KEY);
}

export function encryptToken(plaintext: string, key: Buffer = keyFromEnv()): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return [VERSION, iv, tag, ciphertext].map((part) => (typeof part === "string" ? part : part.toString("base64url"))).join(".");
}

export function decryptToken(payload: string, key: Buffer = keyFromEnv()): string {
  const parts = payload.split(".");
  if (parts.length !== 4 || parts[0] !== VERSION) {
    throw new TokenDecryptError("Encrypted token has an unknown format.");
  }

  const [, ivText, tagText, cipherText] = parts as [string, string, string, string];
  const iv = Buffer.from(ivText, "base64url");
  const tag = Buffer.from(tagText, "base64url");
  const ciphertext = Buffer.from(cipherText, "base64url");

  if (iv.length !== IV_BYTES || tag.length !== TAG_BYTES) {
    throw new TokenDecryptError("Encrypted token has an unknown format.");
  }

  try {
    const decipher = createDecipheriv(ALGORITHM, key, iv, { authTagLength: TAG_BYTES });
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  } catch {
    // Wrong key or tampered data. Deliberately vague: never echo token material.
    throw new TokenDecryptError("Encrypted token could not be decrypted (wrong key or modified data).");
  }
}
