// Installing the site on a phone's home screen. Chrome offers it once, early, with
// "beforeinstallprompt", so this file is imported at start-up to catch that event.

// Opened from the home screen icon
export const isInstalledApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

// Remembered, so a normal browser tab does not offer an app that is already there
const INSTALLED = "appInstalled";
let offer = null;
let installed = localStorage.getItem(INSTALLED) === "true";
const listeners = new Set();
const update = (nextOffer, nextInstalled) => {
  offer = nextOffer;
  installed = nextInstalled;
  if (installed) localStorage.setItem(INSTALLED, "true");
  else localStorage.removeItem(INSTALLED);
  listeners.forEach((listener) => listener());
};

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); // our own Install button replaces Chrome's banner
  update(event, false); // Chrome offers only when not installed, e.g. after an uninstall
});
window.addEventListener("appinstalled", () => update(null, true));
if (isInstalledApp()) update(offer, true);
// Chrome can also tell a normal tab (see related_applications in the manifest)
window.navigator.getInstalledRelatedApps?.()
  .then((apps) => apps.length && update(null, true))
  .catch(() => {});

export const subscribeInstall = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const installOffer = () => offer;
export const knownInstalled = () => installed;

// Shows Chrome's install dialog; true when the student accepted. An offer works once.
export const install = async () => {
  const event = offer;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  update(null, outcome === "accepted");
  return outcome === "accepted";
};

// "android", "ios", or null for computers. iPadOS says it is a Mac, but has a touch screen.
export const phoneType = () => {
  const { userAgent, maxTouchPoints } = window.navigator;
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  return null;
};
