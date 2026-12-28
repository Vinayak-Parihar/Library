// The page to open after logging in, taken from ?next=. Only paths on this site are
// accepted, so a link cannot send anyone to another website.
export const safeNext = (search, origin = window.location.origin) => {
  const next = new URLSearchParams(search).get("next");
  if (!next?.startsWith("/")) return null;
  const url = new URL(next, origin); // reads "/\host" the way the browser does: another site
  const path = url.pathname + url.search + url.hash;
  return url.origin === origin && !path.startsWith("//") ? path : null;
};
