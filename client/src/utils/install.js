// Installing the site on a phone's home screen. Chrome offers it once, early, with
// "beforeinstallprompt", so this file is imported at start-up to catch that event.
let offer = null;
const listeners = new Set();
const setOffer = (next) => {
  offer = next;
  listeners.forEach((listener) => listener());
};

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault(); // our own Install button replaces Chrome's banner
  setOffer(event);
});
window.addEventListener("appinstalled", () => setOffer(null));

export const subscribeInstall = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
export const installOffer = () => offer;

// Shows Chrome's install dialog; true when the student accepted. An offer works once.
export const install = async () => {
  const event = offer;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  setOffer(null);
  return outcome === "accepted";
};

// Opened from the home screen icon
export const isInstalledApp = () =>
  window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;

// "android", "ios", or null for computers. iPadOS says it is a Mac, but has a touch screen.
export const phoneType = () => {
  const { userAgent, maxTouchPoints } = window.navigator;
  if (/android/i.test(userAgent)) return "android";
  if (/iphone|ipad|ipod/i.test(userAgent) || (/macintosh/i.test(userAgent) && maxTouchPoints > 1)) return "ios";
  return null;
};
