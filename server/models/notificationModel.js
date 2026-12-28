import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

export const NOTIFICATION_TYPES = ["book_added", "book_deleted", "book_borrowed", "book_returned", "overdue", "profile_request", "suggestion"];
export const NOTIFICATION_ROLES = ["admin", "user", "all"];

export class Notification extends Model {
  get _id() {
    return this.id;
  }

  toJSON() {
    const v = this.get();
    return {
      _id: v.id,
      id: v.id,
      message: v.message,
      type: v.type,
      read: v.read,
      forRole: v.forRole,
      relatedBook: v.relatedBookId ?? null,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
    };
  }
}

Notification.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    message: { type: DataTypes.STRING(500), allowNull: false },
    type: {
      type: DataTypes.ENUM(...NOTIFICATION_TYPES),
      allowNull: false,
      validate: { isIn: [NOTIFICATION_TYPES] },
    },
    read: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    forRole: {
      type: DataTypes.ENUM(...NOTIFICATION_ROLES),
      allowNull: false,
      defaultValue: "all",
      validate: { isIn: [NOTIFICATION_ROLES] },
    },
    relatedBookId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true, defaultValue: null },
  },
  {
    sequelize,
    modelName: "Notification",
    tableName: "notifications",
    timestamps: true,
    indexes: [{ fields: ["forRole", "createdAt"] }, { fields: ["forRole", "read"] }],
  }
);
