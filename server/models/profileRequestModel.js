// A student's request to change their own details. Nothing changes until an Admin approves it.
import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

export class ProfileRequest extends Model {
  // `user` is deliberately left out: the Admin list builds its own view of the student
  toJSON() {
    const v = this.get();
    return {
      id: v.id,
      status: v.status,
      changes: this.changes,
      note: v.note ?? null,
      createdAt: v.createdAt,
      updatedAt: v.updatedAt,
      reviewedAt: v.reviewedAt ?? null,
    };
  }
}

ProfileRequest.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    // { field: new value }, kept as text: MariaDB and MySQL return JSON columns differently
    changes: {
      type: DataTypes.TEXT,
      allowNull: false,
      get() {
        const raw = this.getDataValue("changes");
        return raw ? JSON.parse(raw) : {};
      },
      set(value) {
        this.setDataValue("changes", JSON.stringify(value ?? {}));
      },
    },
    // { field: value before the decision }, so a decided request can still show what it replaced
    // (not named `previous`: Sequelize models already have a method called that)
    oldValues: {
      type: DataTypes.TEXT,
      allowNull: true,
      get() {
        const raw = this.getDataValue("oldValues");
        return raw ? JSON.parse(raw) : null;
      },
      set(value) {
        this.setDataValue("oldValues", value ? JSON.stringify(value) : null);
      },
    },
    status: { type: DataTypes.ENUM("pending", "approved", "rejected"), allowNull: false, defaultValue: "pending" },
    note: { type: DataTypes.STRING(255), allowNull: true },
    reviewedBy: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    reviewedAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    sequelize,
    modelName: "ProfileRequest",
    tableName: "profile_requests",
    timestamps: true,
    indexes: [{ fields: ["status", "createdAt"] }, { fields: ["userId"] }],
  }
);
