// One student file upload: what was checked, what was imported and why rows failed.
import { DataTypes, Model } from "sequelize";
import { sequelize } from "../database/db.js";

export class ImportBatch extends Model {
  // Summary without the row list (used for the history table)
  summary() {
    const v = this.get();
    return {
      id: v.id,
      fileName: v.fileName,
      status: v.status,
      totalRows: v.totalRows,
      readyCount: v.readyCount,
      importedCount: v.importedCount,
      failedCount: v.failedCount,
      duplicateCount: v.duplicateCount,
      adminName: v.admin?.name ?? null,
      createdAt: v.createdAt,
      completedAt: v.completedAt,
    };
  }
}

ImportBatch.init(
  {
    id: { type: DataTypes.INTEGER.UNSIGNED, autoIncrement: true, primaryKey: true },
    adminId: { type: DataTypes.INTEGER.UNSIGNED, allowNull: true },
    fileName: { type: DataTypes.STRING(255), allowNull: false },
    status: {
      type: DataTypes.ENUM("preview", "importing", "completed"),
      allowNull: false,
      defaultValue: "preview",
    },
    totalRows: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    readyCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    importedCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    failedCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    duplicateCount: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    // JSON kept as text: MariaDB and MySQL return JSON columns differently
    rows: {
      type: DataTypes.TEXT("long"),
      allowNull: false,
      get() {
        const raw = this.getDataValue("rows");
        return raw ? JSON.parse(raw) : [];
      },
      set(value) {
        this.setDataValue("rows", JSON.stringify(value ?? []));
      },
    },
    completedAt: { type: DataTypes.DATE, allowNull: true },
  },
  { sequelize, modelName: "ImportBatch", tableName: "import_batches", timestamps: true }
);
