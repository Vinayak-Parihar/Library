import ErrorHandler from '../middlewares/errorMiddleware.js';
import { Book, Notification, Category, categoryInclude } from '../models/index.js';
import { v2 as cloudinary } from 'cloudinary';
import catchAsyncErrors from '../middlewares/catchAsyncErrors.js';
import { parseId } from '../utils/parseId.js';

// Accept a category id (Add Book form) or a category name (API / older clients)
const resolveCategory = async ({ categoryId, category }) => {
  const id = parseId(categoryId ?? category);
  if (id) return Category.findByPk(id);
  if (category) return Category.findOne({ where: { name: String(category).trim() } });
  return null;
};

// ADD BOOK
export const addBook = catchAsyncErrors(async (req, res, next) => {
  const { title, author, description, price, quantity, category, categoryId } = req.body || {};

  if (!title || !author || !description || !price || !quantity || !(category || categoryId)) {
    return next(new ErrorHandler("Please provide all required fields", 400));
  }

  const bookCategory = await resolveCategory({ categoryId, category });
  if (!bookCategory) {
    return next(new ErrorHandler("Please select a valid category", 400));
  }

  if (Number(price) <= 0) {
    return next(new ErrorHandler("Price must be greater than 0", 400));
  }

  if (Number(quantity) < 0) {
    return next(new ErrorHandler("Quantity cannot be negative", 400));
  }

  const existingBook = await Book.findOne({
    where: { title: String(title).trim(), author: String(author).trim() },
  });
  if (existingBook) {
    return next(new ErrorHandler("Book already exists", 400));
  }

  let coverImageUrl = null;
  let coverImagePublicId = null;
  if (req.files && req.files.coverImage) {
    const file = req.files.coverImage;
    const result = await cloudinary.uploader.upload(file.tempFilePath, {
      folder: "shelfsync/books",
      width: 300,
      crop: "scale",
    });
    coverImageUrl = result.secure_url;
    coverImagePublicId = result.public_id;
  }

  const book = await Book.create({
    title,
    author,
    description,
    price: Number(price),
    quantity: Number(quantity),
    categoryId: bookCategory.id,
    coverImageUrl,
    coverImagePublicId,
  });
  book.category = bookCategory; // so the response carries the category name

  await Notification.create({
    message: `New book added: "${book.title}" by ${book.author}`,
    type: "book_added",
    forRole: "all",
    relatedBookId: book.id,
  });

  res.status(201).json({
    success: true,
    message: "Book added successfully",
    book,
  });
});

// GET ALL BOOKS
export const getAllBooks = catchAsyncErrors(async (req, res, next) => {
  const books = await Book.findAll({
    include: [categoryInclude],
    order: [["createdAt", "DESC"], ["id", "DESC"]],
  });

  res.status(200).json({
    success: true,
    count: books.length,
    books,
  });
});

// DELETE BOOK
export const deleteBook = catchAsyncErrors(async (req, res, next) => {
  const id = parseId(req.params.id);
  const book = id ? await Book.findByPk(id) : null;

  if (!book) {
    return next(new ErrorHandler("Book not found", 404));
  }

  if (book.coverImagePublicId) {
    await cloudinary.uploader.destroy(book.coverImagePublicId);
  }

  // Borrow history and notifications keep their rows (bookId is set to NULL)
  await book.destroy();

  await Notification.create({
    message: `Book removed: "${book.title}"`,
    type: "book_deleted",
    forRole: "all",
  });

  res.status(200).json({
    success: true,
    message: "Book deleted successfully",
  });
});

// ADD BULK BOOKS
export const addBulkBooks = catchAsyncErrors(async (req, res, next) => {
  const books = req.body;

  if (!Array.isArray(books) || books.length === 0) {
    return next(new ErrorHandler("Please provide an array of books", 400));
  }

  // Map category names to ids in one query
  const categories = await Category.findAll();
  const idByName = new Map(categories.map((c) => [c.name.toLowerCase(), c.id]));

  const rows = [];
  for (const { coverImage, category, categoryId, ...b } of books) {
    const resolvedId = parseId(categoryId) || idByName.get(String(category ?? "").trim().toLowerCase());
    if (!resolvedId) {
      return next(new ErrorHandler(`Unknown category for "${b.title}": ${category ?? categoryId}`, 400));
    }
    rows.push({
      ...b,
      categoryId: resolvedId,
      coverImageUrl: coverImage?.url ?? null,
      coverImagePublicId: coverImage?.public_id ?? null,
    });
  }

  const insertedBooks = await Book.bulkCreate(rows, { validate: true, individualHooks: true });

  res.status(201).json({
    success: true,
    message: `${insertedBooks.length} books added successfully`,
    books: insertedBooks,
  });
});
