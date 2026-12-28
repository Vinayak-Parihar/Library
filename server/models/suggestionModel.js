// What a student asks the library to add, change or fix
import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

export const SUGGESTION_TYPES = ["feature", "change", "problem", "other"];
export const SUGGESTION_STATUSES = ["new", "seen", "done"];

export class Suggestion extends Model {
  toJSON() {
    const v = this.get();
    const student = this.user && {
      name: this.user.name,
      libraryNo: this.user.libraryNo,
      email: this.user.email,
      course: this.user.course,
      className: this.user.className,
    };
    return { id: v.id, type: v.type, message: v.message, status: v.status, createdAt: v.createdAt, ...(student && { student }) };
  }
}

Suggestion.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    type: { type: DataTypes.ENUM(...SUGGESTION_TYPES), allowNull: false },
    message: { type: DataTypes.STRING(1000), allowNull: false },
    status: { type: DataTypes.ENUM(...SUGGESTION_STATUSES), allowNull: false, defaultValue: "new" },
  },
  {
    sequelize,
    modelName: "Suggestion",
    tableName: "suggestions",
    timestamps: true,
    indexes: [{ fields: ["status", "createdAt"] }, { fields: ["userId", "createdAt"] }],
  }
);
