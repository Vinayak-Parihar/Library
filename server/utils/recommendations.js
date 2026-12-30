// Reads the AI model's reply and checks each suggestion against the real catalog.

const key = (title) => String(title || "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

// The model is asked for a bare JSON array but may wrap it in words or code fences
export const parseRecommendations = (text) => {
  const start = String(text).indexOf("[");
  const end = String(text).lastIndexOf("]");
  if (start === -1 || end < start) return null;
  try {
    const list = JSON.parse(String(text).slice(start, end + 1));
    const usable = Array.isArray(list) ? list.filter((item) => item && typeof item.title === "string") : [];
    return usable.length ? usable : null;
  } catch {
    return null;
  }
};

// Whether a book is here is decided by the catalog, never by the model
export const withAvailability = (recommendations, books) => {
  const copies = new Map();
  for (const book of books) copies.set(key(book.title), (copies.get(key(book.title)) || 0) + book.quantity);

  return recommendations.map((item) => ({
    title: item.title,
    author: String(item.author || "Unknown author"),
    reason: String(item.reason || ""),
    category: String(item.category || ""),
    match: Math.min(99, Math.max(0, Math.round(Number(item.match)) || 0)),
    inLibrary: copies.has(key(item.title)),
    available: (copies.get(key(item.title)) || 0) > 0,
  }));
};
