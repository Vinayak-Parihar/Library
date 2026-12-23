// Strictly parse a numeric primary key from a route param / body value.
// MySQL silently casts strings like "6b2baf..." (old MongoDB ObjectIds) to 6,
// so anything that is not a plain positive integer is rejected.
export const parseId = (value) => {
  const str = String(value ?? "").trim();
  if (!/^\d+$/.test(str)) return null;
  const id = Number(str);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
};
