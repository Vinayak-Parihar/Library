import { Sequelize } from "sequelize";
import mysql from "mysql2/promise";

const {
  // Hostinger's "Connect a database" sets DATABASE_URL; MYSQL_URL also works
  DATABASE_URL,
  MYSQL_URL: MYSQL_URL_ENV,
  DB_HOST = "127.0.0.1",
  DB_PORT = "3306",
  DB_USER = "root",
  DB_PASSWORD = "",
  DB_NAME = "shelfsync",
  DB_SSL,
  DB_LOGGING,
} = process.env;
const MYSQL_URL = MYSQL_URL_ENV || DATABASE_URL;

const common = {
  dialect: "mysql",
  logging: DB_LOGGING === "true" ? console.log : false,
  timezone: "+00:00",
  dialectOptions: {
    decimalNumbers: true, // return DECIMAL columns as numbers, not strings
    ...(DB_SSL === "true" ? { ssl: { rejectUnauthorized: true } } : {}),
  },
};

// MYSQL_URL (mysql://user:pass@host:port/db) takes precedence over the DB_* variables
export const sequelize = MYSQL_URL
  ? new Sequelize(MYSQL_URL, common)
  : new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, {
      ...common,
      host: DB_HOST,
      port: Number(DB_PORT),
    });

// Create the database if it does not exist yet (local development convenience).
// Shared hosting users usually may not create databases; the one made in hPanel is used then.
const ensureDatabase = async () => {
  if (MYSQL_URL) return;
  let conn;
  try {
    conn = await mysql.createConnection({
      host: DB_HOST,
      port: Number(DB_PORT),
      user: DB_USER,
      password: DB_PASSWORD,
    });
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME.replace(/`/g, "")}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (error) {
    console.warn(`⚠️  Could not create database ${DB_NAME} (${error.code || error.message}); using the existing one`);
  } finally {
    await conn?.end().catch(() => {});
  }
};

export const connectDB = async () => {
  try {
    await ensureDatabase();
    await sequelize.authenticate();
    // Register every model and relation, then create any missing tables
    await import("../models/index.js");
    await sequelize.sync();
    const { runMigrations } = await import("./migrate.js");
    await runMigrations(sequelize);
    console.log("✅ MySQL Connected Successfully");
  } catch (error) {
    console.error("❌ MySQL Connection Error:", error.message);
    process.exit(1);
  }
};
