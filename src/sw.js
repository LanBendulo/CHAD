// CHAD's service worker. scripts/build-sw.mjs fills in the version and file list, and writes it to the site root,
// so it controls every page.
const VERSION = "__VERSION__";
const FILES = __FILES__;

const store = (version) => `chad-${version}`;
const SETTINGS = "chad-current";

async function currentVersion() {
  const saved = await (await caches.open(SETTINGS)).match("/version");
  return saved ? saved.text() : null;
}

// Download everything first. If one file fails, nothing changes and the browser tries again later.
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(store(VERSION));
    await Promise.all(FILES.map(async (path) => {
      // Files under /_next/static never change, so reuse any copy already on the phone.
      const known = path.startsWith("/_next/static/") && (await caches.match(path));
      const response = known || (await fetch(path, { cache: "reload" }));
      if (!response.ok || response.redirected) throw new Error(`Could not store ${path}`);
      await cache.put(path, response);
    }));
  })());
});

// No automatic skipWaiting. The page sends this only when no workout is active.
self.addEventListener("message", (event) => {
  if (event.data === "start") self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if (!(await currentVersion())) await switchVersion();
    await self.clients.claim();
  })());
});

async function switchVersion() {
  await (await caches.open(SETTINGS)).put("/version", new Response(VERSION));
  for (const name of await caches.keys()) if (name !== SETTINGS && name !== store(VERSION)) await caches.delete(name);
}

/** Looks in the app's own database. It never creates or changes anything. */
function workoutActive() {
  return new Promise((resolve) => {
    const opening = indexedDB.open("chad");
    opening.onupgradeneeded = () => opening.transaction.abort(); // No database yet, so don't make one.
    opening.onerror = () => resolve(false);
    opening.onsuccess = () => {
      const db = opening.result;
      db.onversionchange = () => db.close();
      try {
        const count = db.transaction("workouts").objectStore("workouts").index("status").count("active");
        count.onsuccess = () => { db.close(); resolve(count.result > 0); };
        count.onerror = () => { db.close(); resolve(false); };
      } catch {
        db.close();
        resolve(false);
      }
    };
  });
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== location.origin || !["GET", "HEAD"].includes(request.method)) return;
  event.respondWith(answer(request, url));
});

async function answer(request, url) {
  let version = (await currentVersion()) ?? VERSION;
  // Only a page load can move to a new version, and never during a workout. Until then the old one keeps running whole.
  if (request.mode === "navigate" && version !== VERSION && !(await workoutActive())) {
    await switchVersion();
    version = VERSION;
  }
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/$/, "") : "/";
  const cached = await (await caches.open(store(version))).match(path);
  if (!cached) return fetch(request);
  return request.method === "HEAD" ? new Response(null, { status: cached.status, headers: cached.headers }) : cached;
}
