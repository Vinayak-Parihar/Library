// Registers every model and its relations. Import this once before sequelize.sync().
import User from "./userModel.js";
import { Book } from "./bookModel.js";
import { Borrow } from "./borrowModel.js";
import { Notification } from "./notificationModel.js";

User.hasMany(Borrow, { foreignKey: "userId", as: "borrows", onDelete: "CASCADE" });
Borrow.belongsTo(User, { foreignKey: "userId", as: "user", onDelete: "CASCADE" });

Book.hasMany(Borrow, { foreignKey: "bookId", as: "borrows", onDelete: "SET NULL" });
Borrow.belongsTo(Book, { foreignKey: "bookId", as: "book", onDelete: "SET NULL" });

Book.hasMany(Notification, { foreignKey: "relatedBookId", as: "notifications", onDelete: "SET NULL" });
Notification.belongsTo(Book, { foreignKey: "relatedBookId", as: "relatedBook", onDelete: "SET NULL" });

export { User, Book, Borrow, Notification };
