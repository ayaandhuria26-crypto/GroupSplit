// Shows our own "You're offline" page when there is no internet, and the
// notifications that somebody turned on. School laptops are shared, so this keeps a copy of that one
// public page with its styles and font, and never a page, a name or an answer
// that belongs to somebody.

// Raise the number whenever the offline page changes. Browsers then fetch the
// new one and delete the old copy.
const STORE = "offline-1";
const OFFLINE_PAGE = "/offline";

// To turn this off for everyone, change it to true and publish: each browser
// deletes its copy and removes this script.
const SWITCHED_OFF = false;

// 1. The first visit: save the offline page.
self.addEventListener("install", (event) => {
  self.skipWaiting();
  if (!SWITCHED_OFF) event.waitUntil(saveOfflinePage());
});

async function saveOfflinePage() {
  // "omit" leaves out the sign-in, so we get the page every stranger gets.
  const page = await fetch(OFFLINE_PAGE, { credentials: "omit", cache: "reload" });
  if (!page.ok) throw new Error("The offline page did not load");

  // The page and its "Link" header name the styles and the font it uses.
  const text = (await page.clone().text()) + page.headers.get("Link");
  const files = new Set(text.match(/\/_next\/static\/[^"'\\<>\s]+\.(css|woff2)/g));

  const store = await caches.open(STORE);
  await store.put(OFFLINE_PAGE, page);
  await store.addAll([...files]);
}

// 2. This version takes over: delete what older versions saved.
self.addEventListener("activate", (event) => {
  event.waitUntil(cleanUp());
});

async function cleanUp() {
  for (const name of await caches.keys()) {
    if (SWITCHED_OFF || name !== STORE) await caches.delete(name);
  }
  if (SWITCHED_OFF) await self.registration.unregister();
  else await self.clients.claim();
}

// 3. Every request: always ask the internet first. The copy is only for when
// that fails. Returning early means "carry on as if this script isn't here".
self.addEventListener("fetch", (event) => {
  const { request } = event;
  const { origin, pathname } = new URL(request.url);

  if (SWITCHED_OFF || request.method !== "GET" || origin !== self.location.origin) return;
  if (pathname.startsWith("/auth/") || pathname.startsWith("/api/")) return;

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).catch(() => caches.match(OFFLINE_PAGE)));
  } else if (/\.(css|woff2)$/.test(pathname)) {
    event.respondWith(fetch(request).catch(async () => (await caches.match(pathname)) ?? Response.error()));
  }
});

// 4. A notification came in. The browser has already unlocked it.
self.addEventListener("push", (event) => {
  if (!event.data) return;
  const { title, body, url } = event.data.json();
  event.waitUntil(
    // The same tag means that a new one about the same page replaces the old one.
    self.registration.showNotification(title, { body, tag: url, renotify: true, icon: "/apple-icon.png", data: { url } }),
  );
});

// Somebody pressed it: go to the page it is about.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(openPage(event.notification.data.url));
});

async function openPage(url) {
  const [open] = await self.clients.matchAll({ type: "window" });
  if (!open) return self.clients.openWindow(url);
  await open.focus();
  // Only pages that this script looks after can be moved on.
  return open.navigate(url).catch(() => self.clients.openWindow(url));
}
