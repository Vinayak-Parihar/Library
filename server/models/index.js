// Registers every model and its relations. Import this once before sequelize.sync().
import User from "./userModel.js";
import { Book } from "./bookModel.js";
import { Borrow } from "./borrowModel.js";
import { Notification } from "./notificationModel.js";
import { Category } from "./categoryModel.js";
import { LibraryVisit, LibraryHoliday, AppSetting } from "./libraryModels.js";
import { ImportBatch } from "./importBatchModel.js";
import { ProfileRequest } from "./profileRequestModel.js";
import { Suggestion } from "./suggestionModel.js";

User.hasMany(Borrow, { foreignKey: "userId", as: "borrows", onDelete: "CASCADE" });
Borrow.belongsTo(User, { foreignKey: "userId", as: "user", onDelete: "CASCADE" });

Book.hasMany(Borrow, { foreignKey: "bookId", as: "borrows", onDelete: "SET NULL" });
Borrow.belongsTo(Book, { foreignKey: "bookId", as: "book", onDelete: "SET NULL" });

Book.hasMany(Notification, { foreignKey: "relatedBookId", as: "notifications", onDelete: "SET NULL" });
Notification.belongsTo(Book, { foreignKey: "relatedBookId", as: "relatedBook", onDelete: "SET NULL" });

Category.hasMany(Book, { foreignKey: "categoryId", as: "books", onDelete: "RESTRICT" });
Book.belongsTo(Category, { foreignKey: "categoryId", as: "category", onDelete: "RESTRICT" });

User.hasMany(LibraryVisit, { foreignKey: "userId", as: "libraryVisits", onDelete: "CASCADE" });
LibraryVisit.belongsTo(User, { foreignKey: "userId", as: "user", onDelete: "CASCADE" });

User.hasMany(ImportBatch, { foreignKey: "adminId", as: "imports", onDelete: "SET NULL" });
ImportBatch.belongsTo(User, { foreignKey: "adminId", as: "admin", onDelete: "SET NULL" });

User.hasMany(ProfileRequest, { foreignKey: "userId", as: "profileRequests", onDelete: "CASCADE" });
ProfileRequest.belongsTo(User, { foreignKey: "userId", as: "user", onDelete: "CASCADE" });

User.hasMany(Suggestion, { foreignKey: "userId", as: "suggestions", onDelete: "CASCADE" });
Suggestion.belongsTo(User, { foreignKey: "userId", as: "user", onDelete: "CASCADE" });

// Include this wherever a book is returned so `book.category` is the category name
export const categoryInclude = { model: Category, as: "category", attributes: ["id", "name"] };

export { User, Book, Borrow, Notification, Category, LibraryVisit, LibraryHoliday, AppSetting, ImportBatch, ProfileRequest, Suggestion };
