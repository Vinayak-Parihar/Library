import Groq from "groq-sdk";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { Book } from "../models/index.js";
import { parseRecommendations, withAvailability } from "../utils/recommendations.js";

const MAX_REQUEST_LENGTH = 500;
const MAX_TITLES_IN_PROMPT = 500;

const isSetUp = () => Boolean(process.env.GROQ_API_KEY);
const UNAVAILABLE = "Recommendations are not available right now. Please try again later.";

// Lets the page say "not set up" before the reader types anything
export const getAiStatus = (req, res) => res.status(200).json({ success: true, available: isSetUp() });

// The AI service's error text names models and keys: it is logged, never sent
const serviceError = (error) => {
  console.error("❌ AI request failed:", error.status || "", error.message);
  if (error instanceof Groq.APIConnectionTimeoutError) {
    return new ErrorHandler("The recommendation service took too long. Please try again.", 504);
  }
  if (error.status === 429) {
    return new ErrorHandler("The recommendation service is busy. Please try again in a minute.", 503);
  }
  return new ErrorHandler(UNAVAILABLE, 502);
};

export const getBookRecommendations = catchAsyncErrors(async (req, res, next) => {
  const genres = (Array.isArray(req.body.genres) ? req.body.genres : [])
    .filter((genre) => typeof genre === "string")
    .slice(0, 10)
    .map((genre) => genre.slice(0, 40));
  const userInput = typeof req.body.userInput === "string" ? req.body.userInput.trim() : "";

  if (!userInput && genres.length === 0) {
    return next(new ErrorHandler("Please provide preferences or genres", 400));
  }
  if (userInput.length > MAX_REQUEST_LENGTH) {
    return next(new ErrorHandler(`Please keep your request under ${MAX_REQUEST_LENGTH} characters`, 400));
  }
  if (!isSetUp()) {
    return next(new ErrorHandler("AI recommendations are not set up on this server yet.", 503));
  }

  const books = await Book.findAll({ attributes: ["title", "author", "quantity"], order: [["createdAt", "DESC"]] });
  const catalog = books
    .slice(0, MAX_TITLES_IN_PROMPT)
    .map((book) => `${book.title} by ${book.author}`)
    .join("\n");

  const prompt = `You are a library book recommendation assistant for Panchavati College of Management and Computer Science.

${catalog ? `Books in the library:\n${catalog}` : ""}

User preferences:
${genres.length ? `- Preferred genres: ${genres.join(", ")}` : ""}
${userInput ? `- Looking for: ${userInput}` : ""}

Recommend exactly 4 books, preferring books from the library list when they fit.
Respond ONLY with a valid JSON array, no markdown, no explanation:
[{ "title": "Book Title", "author": "Author Name", "reason": "One sentence why this matches", "match": 95, "category": "Genre" }]

Match is 70-99.`;

  let completion;
  try {
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY, timeout: 20000, maxRetries: 1 });
    completion = await groq.chat.completions.create({
      messages: [{ role: "user", content: prompt }],
      model: "llama-3.3-70b-versatile",
      temperature: 0.7,
      max_tokens: 1000,
    });
  } catch (error) {
    return next(serviceError(error));
  }

  const recommendations = parseRecommendations(completion.choices[0]?.message?.content || "");
  if (!recommendations) {
    console.error("❌ AI reply could not be read:", completion.choices[0]?.message?.content);
    return next(new ErrorHandler(UNAVAILABLE, 502));
  }

  res.status(200).json({ success: true, recommendations: withAvailability(recommendations, books) });
});
