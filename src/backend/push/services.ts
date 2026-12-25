// Every browser has one company that carries its notifications. The browser
// tells us the address, so without this list somebody could make our server
// call any address they like.
const SERVICES = [
  "fcm.googleapis.com", // Chrome, Android
  "updates.push.services.mozilla.com", // Firefox
  ".push.apple.com", // Safari, iPhone
  ".notify.windows.com", // Edge
];

export function isPushAddress(endpoint: string): boolean {
  if (!URL.canParse(endpoint)) return false;
  const { protocol, host } = new URL(endpoint);
  return protocol === "https:" && SERVICES.some((name) => (name.startsWith(".") ? host.endsWith(name) : host === name));
}
