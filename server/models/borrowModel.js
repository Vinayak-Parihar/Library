import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

export class Borrow extends Model {
  get _id() {
    return this.id;
  }

  // `user` / `book` are the related objects when included, otherwise their ids
  // (same as a populated / unpopulated Mongoose document)
  toJSON() {
    const v = this.get();
    return {
      _id: v.id,
      id: v.id,
      user: this.user ? this.user.toJSON() : v.userId,
      book: this.book ? this.book.toJSON() : v.bookId,
      price: v.price,
      borrowDate: v.borrowDate,
      dueDate: v.dueDate,
      returnDate: v.returnDate,
      returned: v.returned,
      fine: v.fine,
      finePaid: v.finePaid,
      notified: v.notified,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  }
}

Borrow.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    // Nullable so a deleted book keeps its borrow history (ON DELETE SET NULL)
    bookId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    price: { type: DataTypes.DECIMAL(10, 2), allowNull: false, validate: { min: 0 } },
    borrowDate: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
    dueDate: { type: DataTypes.DATE, allowNull: false },
    returnDate: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
    returned: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    fine: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0, validate: { min: 0 } },
    finePaid: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    notified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  {
    sequelize,
    modelName: "Borrow",
    tableName: "borrows",
    timestamps: true,
    indexes: [
      { fields: ["userId", "returned"] },
      { fields: ["bookId", "returned"] },
      { fields: ["returned", "dueDate"] },
      { fields: ["returned", "notified", "dueDate"] },
    ],
    hooks: {
      // Auto-set returnDate when returned
      beforeSave(borrow) {
        if (borrow.changed("returned") && borrow.returned === true && !borrow.returnDate) {
          borrow.returnDate = new Date();
        }
      },
    },
  }
);
