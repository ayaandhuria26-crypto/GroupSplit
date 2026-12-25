import { createDecipheriv, createECDH, createPublicKey, hkdfSync, randomBytes, verify } from "node:crypto";
import { describe, expect, it } from "vitest";
import { encryptFor, senderHeader } from "./encrypt";
import { isPushAddress } from "./services";

function browser() {
  const pair = createECDH("prime256v1");
  pair.generateKeys();
  const auth = randomBytes(16);
  return { pair, auth, keys: { p256dh: pair.getPublicKey("base64url"), auth: auth.toString("base64url") } };
}

// What a browser does with a notification, written down from RFC 8291.
function open({ pair, auth }: ReturnType<typeof browser>, message: Buffer): string {
  const salt = message.subarray(0, 16);
  const keyLength = message[20];
  const senderKey = message.subarray(21, 21 + keyLength);
  const locked = message.subarray(21 + keyLength);

  const info = Buffer.concat([Buffer.from("WebPush: info\0"), pair.getPublicKey(), senderKey]);
  const secret = Buffer.from(hkdfSync("sha256", pair.computeSecret(senderKey), auth, info, 32));
  const key = Buffer.from(hkdfSync("sha256", secret, salt, "Content-Encoding: aes128gcm\0", 16));
  const nonce = Buffer.from(hkdfSync("sha256", secret, salt, "Content-Encoding: nonce\0", 12));
  const decipher = createDecipheriv("aes-128-gcm", key, nonce);
  decipher.setAuthTag(locked.subarray(-16));
  const text = Buffer.concat([decipher.update(locked.subarray(0, -16)), decipher.final()]);
  expect(text.at(-1)).toBe(2);
  return text.subarray(0, -1).toString();
}

describe("encryptFor", () => {
  it("can be read by that browser, and by no other", () => {
    const maya = browser();
    const message = encryptFor(maya.keys, "Leo asked about “Slides”");
    expect(message.includes("Slides")).toBe(false);
    expect(open(maya, message)).toBe("Leo asked about “Slides”");
    expect(() => open(browser(), message)).toThrow();
  });

  // Makes sure that open() above reads messages the way the standard says. This
  // is the example from its appendix.
  it("follows the standard", () => {
    const pair = createECDH("prime256v1");
    pair.setPrivateKey(Buffer.from("q1dXpw3UpT5VOmu_cf_v6ih07Aems3njxI-JWgLcM94", "base64url"));
    const auth = Buffer.from("BTBZMqHH6r4Tts7J_aSIgg", "base64url");
    const example =
      "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27ml" +
      "mlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPT" +
      "pK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN";
    expect(open({ pair, auth, keys: { p256dh: "", auth: "" } }, Buffer.from(example, "base64url"))).toBe(
      "When I grow up, I want to be a watermelon",
    );
  });

  it("never looks the same twice", () => {
    const { keys } = browser();
    expect(encryptFor(keys, "Hi").equals(encryptFor(keys, "Hi"))).toBe(false);
  });
});

describe("senderHeader", () => {
  it("is signed for one service and runs out", () => {
    const pair = createECDH("prime256v1");
    pair.generateKeys();
    const publicKey = pair.getPublicKey("base64url");
    const privateKey = Buffer.concat([Buffer.alloc(32), pair.getPrivateKey()]).subarray(-32).toString("base64url");
    const now = new Date("2027-01-12T20:00:00Z");
    const header = senderHeader("https://fcm.googleapis.com/fcm/send/abc", { publicKey, privateKey, contact: "https://site.test" }, now);

    const [, head, claims, signature] = /^vapid t=([\w-]+)\.([\w-]+)\.([\w-]+), k=/.exec(header)!;
    expect(header.endsWith(`k=${publicKey}`)).toBe(true);
    expect(JSON.parse(Buffer.from(claims, "base64url").toString())).toEqual({
      aud: "https://fcm.googleapis.com",
      exp: now.getTime() / 1000 + 12 * 60 * 60,
      sub: "https://site.test",
    });

    const point = pair.getPublicKey();
    const key = createPublicKey({
      format: "jwk",
      key: { kty: "EC", crv: "P-256", x: point.subarray(1, 33).toString("base64url"), y: point.subarray(33).toString("base64url") },
    });
    const signed = Buffer.from(`${head}.${claims}`);
    expect(verify("sha256", signed, { key, dsaEncoding: "ieee-p1363" }, Buffer.from(signature, "base64url"))).toBe(true);
  });
});

describe("isPushAddress", () => {
  it("knows the services of the browsers", () => {
    expect(isPushAddress("https://fcm.googleapis.com/fcm/send/abc")).toBe(true);
    expect(isPushAddress("https://web.push.apple.com/abc")).toBe(true);
    expect(isPushAddress("https://wns2-by3p.notify.windows.com/w/?token=abc")).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/abc",
    "https://fcm.googleapis.com.evil.test/abc",
    "https://evilpush.apple.com.test/",
    "https://fcm.googleapis.com:8443/abc",
    "https://fcm.googleapis.com@localhost/abc",
    "https://localhost:3000/api/jobs/snapshots",
    "not an address",
    "",
  ])("refuses %s", (endpoint) => {
    expect(isPushAddress(endpoint)).toBe(false);
  });
});
