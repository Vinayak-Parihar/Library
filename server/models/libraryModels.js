import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

// One row per stay in the library: opened by a QR check-in, closed by a second
// scan, by an admin, or automatically at closing time.
export class LibraryVisit extends Model {
  toJSON() {
    const v = this.get();
    return {
      _id: v.id,
      id: v.id,
      user: this.user ? this.user.toJSON() : v.userId,
      visitDate: v.visitDate,
      checkInAt: v.checkInAt,
      checkOutAt: v.checkOutAt,
      checkOutMethod: v.checkOutMethod,
      inside: !v.checkOutAt,
    };
  }
}

LibraryVisit.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    userId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
    // IST calendar date of the check-in, for day filters and the closing time
    visitDate: { type: DataTypes.DATEONLY, allowNull: false },
    checkInAt: { type: DataTypes.DATE, allowNull: false },
    checkOutAt: { type: DataTypes.DATE, allowNull: true },
    // scan = student scanned out, auto = closed at closing time, admin = closed by an admin
    checkOutMethod: { type: DataTypes.ENUM("scan", "auto", "admin"), allowNull: true },
  },
  {
    sequelize,
    modelName: "LibraryVisit",
    tableName: "library_visits",
    timestamps: true,
    indexes: [{ fields: ["userId", "checkOutAt"] }, { fields: ["visitDate"] }, { fields: ["checkOutAt"] }],
  }
);

// Days the library is closed besides its weekly closed days
export class LibraryHoliday extends Model {
  toJSON() {
    const v = this.get();
    return { _id: v.id, id: v.id, date: v.date, reason: v.reason };
  }
}

LibraryHoliday.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false,
      unique: { name: "library_holidays_date_unique", msg: "This date is already a holiday" },
    },
    reason: { type: DataTypes.STRING(100), allowNull: false },
  },
  {
    sequelize,
    modelName: "LibraryHoliday",
    tableName: "library_holidays",
    timestamps: true,
  }
);

// Small key/value store: the door QR secret, the opening hours, an early closing
export class AppSetting extends Model {}

AppSetting.init(
  {
    key: { type: DataTypes.STRING(50), primaryKey: true },
    value: { type: DataTypes.STRING(255), allowNull: false },
  },
  {
    sequelize,
    modelName: "AppSetting",
    tableName: "app_settings",
    timestamps: true,
  }
);
