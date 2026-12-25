import "server-only";
import { createCipheriv, createECDH, hkdfSync, randomBytes, sign } from "node:crypto";

// The two parts of a notification that need secret keys. Both follow the
// standard for all browsers (RFC 8291 and RFC 8292), so no extra service is needed.

const CURVE = "prime256v1";
// One block is enough: the services take at most 4 KB.
const BLOCK_SIZE = 4096;

const fromText = (text: string) => Buffer.from(text, "base64url");
const derive = (secret: Uint8Array, salt: Uint8Array, info: Uint8Array | string, length: number) =>
  Buffer.from(hkdfSync("sha256", secret, salt, info, length));

// Locks a text so that only this one browser can read it. The company that
// carries it sees that something was sent, but not what.
export function encryptFor(browser: { p256dh: string; auth: string }, text: string): Buffer {
  const browserKey = fromText(browser.p256dh);
  const ours = createECDH(CURVE);
  const ourKey = ours.generateKeys();
  const salt = randomBytes(16);

  // Both sides can work out the same secret, each from their own private key.
  const shared = ours.computeSecret(browserKey);
  const info = Buffer.concat([Buffer.from("WebPush: info\0"), browserKey, ourKey]);
  const secret = derive(shared, fromText(browser.auth), info, 32);
  const key = derive(secret, salt, "Content-Encoding: aes128gcm\0", 16);
  const nonce = derive(secret, salt, "Content-Encoding: nonce\0", 12);

  const cipher = createCipheriv("aes-128-gcm", key, nonce);
  // The 2 marks the end of the last block.
  const locked = Buffer.concat([cipher.update(text), cipher.update(Buffer.from([2])), cipher.final(), cipher.getAuthTag()]);

  const blockSize = Buffer.alloc(4);
  blockSize.writeUInt32BE(BLOCK_SIZE);
  return Buffer.concat([salt, blockSize, Buffer.from([ourKey.length]), ourKey, locked]);
}

export type PushKeys = { publicKey: string; privateKey: string; contact: string };

const HOURS_VALID = 12;

// Proves to the service that the notification comes from this site.
export function senderHeader(endpoint: string, { publicKey, privateKey, contact }: PushKeys, now = new Date()): string {
  const toText = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires = Math.floor(now.getTime() / 1000) + HOURS_VALID * 60 * 60;
  const claims = `${toText({ typ: "JWT", alg: "ES256" })}.${toText({ aud: new URL(endpoint).origin, exp: expires, sub: contact })}`;

  // A public key is one byte, then two numbers of 32 bytes each.
  const point = fromText(publicKey);
  const key = {
    kty: "EC",
    crv: "P-256",
    x: point.subarray(1, 33).toString("base64url"),
    y: point.subarray(33).toString("base64url"),
    d: privateKey,
  };
  const signature = sign("sha256", Buffer.from(claims), { key, format: "jwk", dsaEncoding: "ieee-p1363" });
  return `vapid t=${claims}.${signature.toString("base64url")}, k=${publicKey}`;
}
