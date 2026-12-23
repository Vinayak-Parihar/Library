import { Op } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { sequelize } from "../database/db.js";
import { Book, Borrow, User, Notification, categoryInclude } from "../models/index.js";
import { calculateFine } from "../utils/fineCalculator.js";
import { parseId } from "../utils/parseId.js";

const BOOK_FIELDS_FULL = ["id", "title", "author", "description", "price", "quantity", "categoryId", "coverImageUrl", "coverImagePublicId", "available", "createdAt", "updatedAt"];
const BOOK_FIELDS_SHORT = ["id", "title", "author", "categoryId", "coverImageUrl", "coverImagePublicId", "createdAt", "updatedAt"];
const USER_FIELDS = ["id", "name", "email", "role", "accountVerified", "avatarUrl", "avatarPublicId", "createdAt", "updatedAt"];

/*
================================
BORROW BOOK
================================
*/
export const borrowBook = catchAsyncErrors(async (req, res, next) => {
  const bookId = parseId(req.body.bookId);

  if (!bookId) return next(new ErrorHandler("Book ID is required", 400));

  const borrow = await sequelize.transaction(async (transaction) => {
    // Lock the book row: concurrent borrows of the same book run one after another
    const book = await Book.findByPk(bookId, { transaction, lock: transaction.LOCK.UPDATE });
    if (!book) throw new ErrorHandler("Book not found", 404);
    if (book.quantity <= 0) throw new ErrorHandler("Book not available", 400);

    const alreadyBorrowed = await Borrow.findOne({
      where: { userId: req.user.id, bookId, returned: false },
      transaction,
    });
    if (alreadyBorrowed) throw new ErrorHandler("You already borrowed this book", 400);

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 7);

    const created = await Borrow.create(
      { userId: req.user.id, bookId: book.id, price: book.price, dueDate },
      { transaction }
    );

    book.quantity -= 1;
    await book.save({ transaction });

    await Notification.create(
      {
        message: `"${book.title}" was borrowed by a user`,
        type: "book_borrowed",
        forRole: "admin",
      },
      { transaction }
    );

    return created;
  });

  res.status(201).json({ success: true, message: "Book borrowed successfully", borrow });
});

/*
================================
RETURN BOOK
================================
*/
export const returnBook = catchAsyncErrors(async (req, res, next) => {
  const borrowId = parseId(req.params.borrowId);
  if (!borrowId) return next(new ErrorHandler("Invalid borrow record", 400));

  const fine = await sequelize.transaction(async (transaction) => {
    const borrow = await Borrow.findByPk(borrowId, { transaction, lock: transaction.LOCK.UPDATE });

    if (!borrow || borrow.returned) {
      throw new ErrorHandler("Invalid borrow record", 400);
    }

    // Only the borrower or an admin can return a book
    if (borrow.userId !== req.user.id && req.user.role !== "admin") {
      throw new ErrorHandler("You can only return your own books", 403);
    }

    const returnDate = new Date();
    const fineAmount = calculateFine(borrow.dueDate, returnDate);

    borrow.returned = true;
    borrow.returnDate = returnDate;
    borrow.fine = fineAmount;
    await borrow.save({ transaction });

    const book = borrow.bookId
      ? await Book.findByPk(borrow.bookId, { transaction, lock: transaction.LOCK.UPDATE })
      : null;

    if (book) {
      book.quantity += 1;
      await book.save({ transaction });

      await Notification.create(
        {
          message: `"${book.title}" has been returned`,
          type: "book_returned",
          forRole: "admin",
        },
        { transaction }
      );
    }

    return fineAmount;
  });

  res.status(200).json({
    success: true,
    message: "Book returned successfully",
    fine,
  });
});

/*
================================
MY ACTIVE BORROWS
================================
*/
export const getBorrowedBooks = catchAsyncErrors(async (req, res, next) => {
  const borrows = await Borrow.findAll({
    where: { userId: req.user.id, returned: false },
    include: [{ model: Book, as: "book", attributes: BOOK_FIELDS_FULL, include: [categoryInclude] }],
    order: [["createdAt", "DESC"]],
  });

  res.status(200).json({
    success: true,
    count: borrows.length,
    borrows,
  });
});

/*
================================
BORROW HISTORY
================================
*/
export const getBorrowHistory = catchAsyncErrors(async (req, res, next) => {
  const history = await Borrow.findAll({
    where: { userId: req.user.id },
    include: [{ model: Book, as: "book", attributes: BOOK_FIELDS_FULL, include: [categoryInclude] }],
    order: [["createdAt", "DESC"]],
  });

  res.status(200).json({
    success: true,
    count: history.length,
    history,
  });
});

/*
================================
OVERDUE BOOKS (ADMIN)
================================
*/
export const getOverdueBooks = catchAsyncErrors(async (req, res, next) => {
  const overdue = await Borrow.findAll({
    where: { returned: false, dueDate: { [Op.lt]: new Date() } },
    include: [
      { model: User, as: "user", attributes: USER_FIELDS },
      { model: Book, as: "book", attributes: BOOK_FIELDS_SHORT, include: [categoryInclude] },
    ],
    order: [["dueDate", "ASC"]],
  });

  res.status(200).json({
    success: true,
    count: overdue.length,
    overdue,
  });
});

/*
================================
BORROW STATS
================================
*/
export const getBorrowStats = catchAsyncErrors(async (req, res, next) => {
  const [total, active] = await Promise.all([
    Borrow.count(),
    Borrow.count({ where: { returned: false } }),
  ]);

  res.status(200).json({
    success: true,
    totalBorrowed: total,
    activeBorrowed: active,
  });
});

/*
================================
ALL BORROWS (ADMIN)
================================
*/
export const getAllBorrows = catchAsyncErrors(async (req, res, next) => {
  const borrows = await Borrow.findAll({
    include: [
      { model: User, as: "user", attributes: USER_FIELDS },
      { model: Book, as: "book", attributes: BOOK_FIELDS_SHORT, include: [categoryInclude] },
    ],
    order: [["createdAt", "DESC"]],
  });

  res.status(200).json({
    success: true,
    count: borrows.length,
    allBorrows: borrows,
  });
});
