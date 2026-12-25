// Makes the two keys for notifications. Run it once with
//   npm run push-keys
// and put both lines into .env.local, and into Vercel's settings. With new keys,
// everybody has to turn notifications on again.
import { createECDH } from "node:crypto";

const pair = createECDH("prime256v1");
pair.generateKeys();
// A private key can start with a zero, and then Node leaves that byte out.
const privateKey = Buffer.concat([Buffer.alloc(32), pair.getPrivateKey()]).subarray(-32);

console.log(`PUSH_PUBLIC_KEY=${pair.getPublicKey("base64url")}`);
console.log(`PUSH_PRIVATE_KEY=${privateKey.toString("base64url")}`);
