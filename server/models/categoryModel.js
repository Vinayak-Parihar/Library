import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

// Seeded on first start; admins manage the list from the Categories page afterwards
export const DEFAULT_CATEGORIES = [
  "Fiction",
  "Non-Fiction",
  "Education",
  "Comics",
  "Science",
  "Technology",
  "History",
  "Biography",
  "Self-Help",
];

export class Category extends Model {
  get _id() {
    return this.id;
  }

  toJSON() {
    const v = this.get();
    return {
      _id: v.id,
      id: v.id,
      name: v.name,
      ...(v.bookCount !== undefined ? { bookCount: Number(v.bookCount) } : {}),
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  }
}

Category.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    // Unique and case-insensitive (utf8mb4_unicode_ci): "fiction" clashes with "Fiction"
    name: {
      type: DataTypes.STRING(50),
      allowNull: false,
      unique: { name: "categories_name_unique", msg: "Category already exists" },
      validate: {
        len: { args: [2, 50], msg: "Category name must be 2 to 50 characters" },
      },
      set(value) {
        this.setDataValue("name", typeof value === "string" ? value.trim().replace(/\s+/g, " ") : value);
      },
    },
  },
  {
    sequelize,
    modelName: "Category",
    tableName: "categories",
    timestamps: true,
  }
);
