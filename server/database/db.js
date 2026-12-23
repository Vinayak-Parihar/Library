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

const decode = (s) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// Parse mysql://user:pass@host:port/db by hand instead of with URL(): a password
// with unescaped characters such as / : @ # (common in generated passwords) breaks
// URL parsing, and Node then prints the whole URL, password included, to the logs.
const parseMysqlUrl = (url) => {
  const rest = url.replace(/^mysql2?:\/\//i, "");
  const at = rest.lastIndexOf("@");
  const userInfo = at === -1 ? "" : rest.slice(0, at);
  const location = at === -1 ? rest : rest.slice(at + 1);
  const colon = userInfo.indexOf(":");
  const slash = location.indexOf("/");
  const hostPort = slash === -1 ? location : location.slice(0, slash);
  const dbName = slash === -1 ? "" : location.slice(slash + 1).split("?")[0];
  const [host, port] = hostPort.split(":");
  return {
    user: decode(colon === -1 ? userInfo : userInfo.slice(0, colon)),
    password: colon === -1 ? "" : decode(userInfo.slice(colon + 1)),
    host: host || "localhost",
    port: Number(port) || 3306,
    database: decode(dbName),
  };
};

// MYSQL_URL / DATABASE_URL takes precedence over the DB_* variables
const conn = MYSQL_URL
  ? parseMysqlUrl(MYSQL_URL)
  : { user: DB_USER, password: DB_PASSWORD, host: DB_HOST, port: Number(DB_PORT), database: DB_NAME };

export const sequelize = new Sequelize(conn.database, conn.user, conn.password, {
  ...common,
  host: conn.host,
  port: conn.port,
});

// Create the database if it does not exist yet (local development convenience).
// Shared hosting users usually may not create databases; the one made in hPanel is used then.
const ensureDatabase = async () => {
  if (MYSQL_URL) return;
  let admin;
  try {
    admin = await mysql.createConnection({
      host: DB_HOST,
      port: Number(DB_PORT),
      user: DB_USER,
      password: DB_PASSWORD,
    });
    await admin.query(
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME.replace(/`/g, "")}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (error) {
    console.warn(`⚠️  Could not create database ${DB_NAME} (${error.code || error.message}); using the existing one`);
  } finally {
    await admin?.end().catch(() => {});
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
