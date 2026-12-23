import { fn, col } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { Category, Book } from "../models/index.js";
import { parseId } from "../utils/parseId.js";

const cleanName = (name) => String(name ?? "").trim().replace(/\s+/g, " ");

const validateName = (name) => {
  if (!name) return "Category name is required";
  if (name.length < 2 || name.length > 50) return "Category name must be 2 to 50 characters";
  return null;
};

// GET all categories with the number of books in each (public: used by the Add Book form)
export const getCategories = catchAsyncErrors(async (req, res, next) => {
  const categories = await Category.findAll({
    attributes: {
      include: [[fn("COUNT", col("books.id")), "bookCount"]],
    },
    include: [{ model: Book, as: "books", attributes: [] }],
    group: ["Category.id"],
    order: [["name", "ASC"]],
  });

  res.status(200).json({
    success: true,
    count: categories.length,
    categories,
  });
});

// ADD category (admin)
export const addCategory = catchAsyncErrors(async (req, res, next) => {
  const name = cleanName(req.body?.name);
  const invalid = validateName(name);
  if (invalid) return next(new ErrorHandler(invalid, 400));

  // Case-insensitive duplicate check (the unique index enforces it too)
  const existing = await Category.findOne({ where: { name } });
  if (existing) return next(new ErrorHandler(`Category "${existing.name}" already exists`, 400));

  const category = await Category.create({ name });

  res.status(201).json({
    success: true,
    message: `Category "${category.name}" added`,
    category: { ...category.toJSON(), bookCount: 0 },
  });
});

// RENAME category (admin) - books follow automatically through categoryId
export const updateCategory = catchAsyncErrors(async (req, res, next) => {
  const id = parseId(req.params.id);
  const category = id ? await Category.findByPk(id) : null;
  if (!category) return next(new ErrorHandler("Category not found", 404));

  const name = cleanName(req.body?.name);
  const invalid = validateName(name);
  if (invalid) return next(new ErrorHandler(invalid, 400));

  const clash = await Category.findOne({ where: { name } });
  if (clash && clash.id !== category.id) {
    return next(new ErrorHandler(`Category "${clash.name}" already exists`, 400));
  }

  const oldName = category.name;
  category.name = name;
  await category.save();

  res.status(200).json({
    success: true,
    message: `Category "${oldName}" renamed to "${category.name}"`,
    category,
  });
});

// DELETE category (admin) - only when no book uses it
export const deleteCategory = catchAsyncErrors(async (req, res, next) => {
  const id = parseId(req.params.id);
  const category = id ? await Category.findByPk(id) : null;
  if (!category) return next(new ErrorHandler("Category not found", 404));

  const bookCount = await Book.count({ where: { categoryId: category.id } });
  if (bookCount > 0) {
    return next(
      new ErrorHandler(
        `"${category.name}" has ${bookCount} book${bookCount === 1 ? "" : "s"}. Move or delete them first.`,
        400
      )
    );
  }

  await category.destroy();

  res.status(200).json({
    success: true,
    message: `Category "${category.name}" deleted`,
  });
});
