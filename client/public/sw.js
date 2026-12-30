// Service worker with one job: show "No internet" when a page cannot load.
// It stores no app files, so students always get the newest version after a deploy.
const OFFLINE_PAGE = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>No internet</title>
<body style="margin:0;min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;background:#faf6f0;color:#2d1f0e;font-family:system-ui,sans-serif">
<h1 style="font-size:22px">No internet</h1>
<p>Connect to the internet to scan in or out of the library.</p>
<button onclick="location.reload()" style="height:44px;padding:0 24px;border:0;border-radius:12px;background:#c2410c;color:#fff;font-weight:700">Try again</button>
</body>
</html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return; // everything else goes to the network as usual
  event.respondWith(
    fetch(event.request).catch(
      () => new Response(OFFLINE_PAGE, { headers: { "Content-Type": "text/html; charset=utf-8" } })
    )
  );
});
