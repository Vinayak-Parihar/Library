import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

export class Book extends Model {
  get _id() {
    return this.id;
  }

  toJSON() {
    const v = this.get();
    return {
      _id: v.id,
      id: v.id,
      title: v.title,
      author: v.author,
      description: v.description,
      price: v.price,
      quantity: v.quantity,
      available: v.available,
      // Category name as a string (what the client displays) plus its id
      category: this.category ? this.category.name : undefined,
      categoryId: v.categoryId,
      coverImage: v.coverImageUrl ? { url: v.coverImageUrl, public_id: v.coverImagePublicId } : {},
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  }
}

Book.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    title: {
      type: DataTypes.STRING(255),
      allowNull: false,
      set(value) {
        this.setDataValue("title", typeof value === "string" ? value.trim() : value);
      },
    },
    author: {
      type: DataTypes.STRING(255),
      allowNull: false,
      set(value) {
        this.setDataValue("author", typeof value === "string" ? value.trim() : value);
      },
    },
    description: { type: DataTypes.TEXT, allowNull: false },
    price: {
      type: DataTypes.DECIMAL(10, 2),
      allowNull: false,
      validate: { min: { args: [0], msg: "Price cannot be negative" } },
    },
    quantity: {
      type: DataTypes.INTEGER,
      allowNull: false,
      validate: { min: { args: [0], msg: "Quantity cannot be negative" } },
    },
    available: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // FK to categories.id (ON DELETE RESTRICT: a category with books cannot be deleted)
    categoryId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    coverImageUrl: { type: DataTypes.STRING(500), allowNull: true },
    coverImagePublicId: { type: DataTypes.STRING(255), allowNull: true },
  },
  {
    sequelize,
    modelName: "Book",
    tableName: "books",
    timestamps: true,
    indexes: [{ fields: ["title", "author"] }, { fields: ["createdAt"] }],
    hooks: {
      // Auto update availability
      beforeSave(book) {
        book.available = Number(book.quantity) > 0;
      },
    },
  }
);
