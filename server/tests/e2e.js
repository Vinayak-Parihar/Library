// End-to-end check of the API against a throwaway database, using made-up
// students only. Run with: npm run test:e2e
// Needs a local MySQL/MariaDB (settings from config/config.env). It DROPS and
// recreates the database E2E_DB_NAME (default shelfsync_test).
import assert from "node:assert/strict";
import { spawn, execFile } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mysql from "mysql2/promise";
import { config } from "dotenv";

const serverDir = fileURLToPath(new URL("..", import.meta.url));
config({ path: path.join(serverDir, "config/config.env"), quiet: true });

// CI has no config.env: these only sign test logins on the throwaway database
process.env.JWT_SECRET ||= "e2e-tests-only-not-a-real-secret";
process.env.JWT_EXPIRES ||= "1d";
process.env.COOKIE_EXPIRES ||= "1";

const DB_NAME = process.env.E2E_DB_NAME || "shelfsync_test";
const FRESH_DB = `fresh_${DB_NAME}`;
assert.ok(/_test$/.test(DB_NAME), "E2E_DB_NAME must end in _test: this script drops it");
const PORT = Number(process.env.E2E_PORT || 4100);
const BASE = `http://localhost:${PORT}`;

const childEnv = (extra = {}) => ({
  ...process.env,
  NODE_ENV: "development",
  PORT: String(PORT),
  DB_NAME,
  DATABASE_URL: "",
  MYSQL_URL: "",
  FRONTEND_URL: `${BASE},http://second-origin.example`,
  APP_URL: "",
  SMTP_EMAIL: "", // emails are printed, never sent
  SMTP_PASSWORD: "",
  GROQ_API_KEY: "", // no outside services in tests
  CLOUDINARY_CLIENT_NAME: "",
  CLOUDINARY_CLIENT_API: "",
  CLOUDINARY_CLIENT_SECRET: "",
  INVITE_DAILY_LIMIT: "30",
  BOOTSTRAP_ADMIN_EMAIL: "",
  BOOTSTRAP_ADMIN_PASSWORD: "",
  ...extra,
});

// ─── Server process ─────────────────────────────────────────────────────────
let server;
let output = "";

const startServer = (extra) =>
  new Promise((resolve, reject) => {
    output = "";
    server = spawn(process.execPath, ["server.js"], { cwd: serverDir, env: childEnv(extra) });
    const timer = setTimeout(() => reject(new Error(`Server did not start:\n${output}`)), 30000);
    const read = (chunk) => {
      output += chunk;
      if (output.includes("Server running")) {
        clearTimeout(timer);
        resolve();
      }
    };
    server.stdout.on("data", read);
    server.stderr.on("data", read);
    server.on("exit", (code) => reject(new Error(`Server stopped (${code}):\n${output}`)));
  });

const stopServer = () =>
  new Promise((resolve) => {
    if (!server || server.exitCode !== null) return resolve();
    server.removeAllListeners("exit");
    server.on("exit", resolve);
    server.kill();
  });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// A second copy of the server: resolves when it stops by itself, or once `onReady` has been called
const runServer = (extra, onReady) =>
  new Promise((resolve) => {
    const child = spawn(process.execPath, ["server.js"], { cwd: serverDir, env: childEnv(extra) });
    let text = "";
    let ready = false;
    const timer = setTimeout(() => child.kill("SIGKILL"), 20000);
    const read = (chunk) => {
      text += chunk;
      if (!ready && onReady && text.includes("Server running")) {
        ready = true;
        onReady(child);
      }
    };
    child.stdout.on("data", read);
    child.stderr.on("data", read);
    child.on("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, text });
    });
  });

// ─── Emails printed by the server ───────────────────────────────────────────
const emailsTo = (address) =>
  [...output.matchAll(/To:\s+(\S+)\s*\r?\nSubject: (.*)\r?\nBody:\s+(.*)/g)]
    .filter((m) => m[1] === address)
    .map((m) => ({ subject: m[2], body: m[3] }));

// The newest setup or reset token sent to an address
const linkFor = async (address, kind, after = 0) => {
  for (let i = 0; i < 50; i++) {
    const emails = emailsTo(address).filter((e) => e.body.includes(`/password/${kind}/`));
    if (emails.length > after) {
      const [link, token] = emails.at(-1).body.match(new RegExp(`${BASE}/password/${kind}/([a-f0-9]{40})`));
      return { link, token, count: emails.length };
    }
    await sleep(100);
  }
  throw new Error(`No ${kind} email for ${address}`);
};

// ─── HTTP client ────────────────────────────────────────────────────────────
const client = (token) => async (method, url, body) => {
  const isForm = body instanceof FormData;
  const response = await fetch(BASE + url, {
    method,
    headers: {
      ...(token ? { Cookie: `token=${token}` } : {}),
      ...(body && !isForm ? { "Content-Type": "application/json" } : {}),
    },
    body: body && !isForm ? JSON.stringify(body) : body,
  });
  const text = await response.text();
  let data = text;
  try {
    data = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: response.status, data, headers: response.headers };
};
const guest = client();
const login = async (email, password) => {
  const res = await guest("POST", "/api/auth/login", { email, password });
  return { ...res, as: res.status === 200 ? client(res.data.token) : null };
};
const fileForm = (buffer, name) => {
  const form = new FormData();
  form.append("file", new Blob([buffer]), name);
  return form;
};

const expect = (res, status, pattern) => {
  assert.equal(res.status, status, `${res.status} ${JSON.stringify(res.data)}`);
  if (pattern) assert.match(res.data.message, pattern);
  return res.data;
};

// ─── Test data ──────────────────────────────────────────────────────────────
const student = (n, changes = {}) => ({
  name: `Test Student ${n}`,
  libraryNo: String(5000 + n),
  course: "B SC",
  className: "FY",
  dob: "2007-06-15",
  gender: "Female",
  bloodGroup: "O+",
  mobile: "9000000000",
  address: "12 Test Road, Pune",
  email: `student${n}@example.com`,
  ...changes,
});

// The users table as it was before this change
const OLD_USERS_TABLE = `CREATE TABLE users (
  id int(10) unsigned NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name varchar(100) NOT NULL, email varchar(255) NOT NULL, password varchar(255) NOT NULL,
  role enum('user','admin') NOT NULL DEFAULT 'user', accountVerified tinyint(1) NOT NULL DEFAULT 0,
  libraryNo varchar(20), course varchar(30), className varchar(10), gender varchar(10),
  avatarUrl varchar(500), avatarPublicId varchar(255), resetPasswordToken varchar(64),
  resetPasswordExpire datetime, verificationCode int(11), verificationCodeExpire datetime,
  createdAt datetime NOT NULL, updatedAt datetime NOT NULL,
  UNIQUE KEY email (email),
  KEY users_account_verified_created_at (accountVerified, createdAt),
  KEY users_reset_password_token (resetPasswordToken),
  KEY users_library_no (libraryNo)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`;

let db;
const sql = async (query, params) => (await db.query(query, params))[0];
const userRow = async (email) => (await sql("SELECT * FROM users WHERE email = ?", [email]))[0];
const userCount = async () => (await sql("SELECT COUNT(*) AS n FROM users"))[0].n;

const connect = (database) =>
  mysql.createConnection({
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database,
    timezone: "Z",
  });

const resetDatabases = async () => {
  const root = await connect();
  for (const name of [DB_NAME, FRESH_DB]) {
    await root.query(`DROP DATABASE IF EXISTS \`${name}\``);
    await root.query(`CREATE DATABASE \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  }
  await root.end();

  db = await connect(DB_NAME);
  await db.query(OLD_USERS_TABLE);
  await db.query(
    "CREATE TABLE notifications (id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY, message VARCHAR(500) NOT NULL, " +
      "type ENUM('book_added','book_deleted','book_borrowed','book_returned','overdue') NOT NULL, " +
      "`read` TINYINT(1) NOT NULL DEFAULT 0, forRole ENUM('admin','user','all') NOT NULL DEFAULT 'all', " +
      "relatedBookId INT UNSIGNED NULL, createdAt DATETIME NOT NULL, updatedAt DATETIME NOT NULL)"
  );
  await db.query("INSERT INTO notifications (message,type,createdAt,updatedAt) VALUES ('Old notice','overdue',NOW(),NOW())");
  const hash = (p) => bcrypt.hashSync(p, 10);
  const old = new Date(Date.now() - 3 * 86400000);
  const rows = [
    ["Legacy Admin", "legacy.admin@example.com", hash("AdminPass1"), "admin", 1, null, null, null, null],
    ["Legacy Student", "legacy.student@example.com", hash("StudPass1"), "user", 1, "1068", "M SC", "SY", "Male"],
    ["Unfinished One", "unfinished1@example.com", hash("Whatever1"), "user", 0, "1068", "BCA", "FY", "Male"],
    ["Unfinished Two", "unfinished2@example.com", hash("Whatever2"), "user", 0, "2000", "BCA", "FY", "Male"],
  ];
  for (const row of rows) {
    await db.query(
      "INSERT INTO users (name,email,password,role,accountVerified,libraryNo,course,className,gender,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      [...row, old, old]
    );
  }
};

// ─── Runner ─────────────────────────────────────────────────────────────────
const results = [];
const check = async (name, fn) => {
  try {
    await fn();
    results.push([true, name]);
    console.log(`  ✔ ${name}`);
  } catch (error) {
    results.push([false, name]);
    console.log(`  ✖ ${name}\n      ${error.message.split("\n").slice(0, 6).join("\n      ")}`);
  }
};

const run = async () => {
  // Otherwise the checks would silently talk to whatever is already listening
  const busy = await fetch(BASE).then(() => true, () => false);
  assert.ok(!busy, `Port ${PORT} is in use. Stop that program or set E2E_PORT.`);
  await resetDatabases();
  await startServer();

  let admin;
  let studentA; // logged-in client of student1
  let studentAId;

  console.log("\nUpgrade of existing data");
  await check("no rows are deleted and old accounts keep their password", async () => {
    assert.equal(await userCount(), 4);
    assert.ok((await userRow("legacy.student@example.com")).passwordSetAt);
    assert.equal((await userRow("unfinished1@example.com")).passwordSetAt, null);
    const indexes = await sql("SHOW INDEX FROM users WHERE Key_name = 'users_library_no_unique'");
    assert.equal(indexes[0]?.Non_unique, 0);
    assert.equal((await userRow("unfinished1@example.com")).libraryNo, null);
  });
  await check("old Admin and old Student can still log in", async () => {
    const a = await login("legacy.admin@example.com", "AdminPass1");
    expect(a, 200);
    admin = a.as;
    const s = await login("legacy.student@example.com", "StudPass1");
    assert.equal(expect(s, 200).user.role, "user");
  });
  await check("an unfinished old sign-up cannot log in", async () => {
    expect(await login("unfinished2@example.com", "Whatever2"), 401, /Invalid email or password/);
  });
  await check("the upgrade can run again on the next start", async () => {
    await stopServer();
    await startServer();
    assert.ok(!/Added users\.|MySQL Connection Error/.test(output), output);
    assert.equal(await userCount(), 4);
  });

  console.log("\nSign-up is removed (cases 1, 2)");
  await check("registration and OTP APIs no longer exist", async () => {
    expect(await guest("POST", "/api/auth/register", { ...student(90), password: "secret12" }), 404);
    expect(await guest("POST", "/api/auth/verify-otp", { email: "a@example.com", otp: "12345" }), 404);
    assert.equal(await userCount(), 4);
  });

  console.log("\nAdmin creates students (cases 3, 5, 6)");
  await check("admin creates a student without a password", async () => {
    const res = expect(await admin("POST", "/api/users", { ...student(1), password: "ignored123", role: "admin" }), 201, /emailed/);
    studentAId = res.user.id;
    assert.equal(res.user.role, "user");
    assert.equal(res.user.passwordSet, false);
    const row = await userRow("student1@example.com");
    assert.equal(row.password, null);
    assert.equal(row.role, "user");
    assert.match(row.setupToken, /^[a-f0-9]{64}$/);
  });
  await check("every field is validated", async () => {
    for (const change of [
      { name: "" }, { dob: "2025-01-01" }, { bloodGroup: "" }, { gender: "Other" }, { mobile: "123" },
      { address: "" }, { email: "not-an-email" }, { course: "B A" }, { course: "MCA", className: "TY" },
      { libraryNo: "a b" }, { libraryNo: { $ne: null } },
    ]) {
      expect(await admin("POST", "/api/users", student(2, change)), 400);
    }
    assert.equal(await userCount(), 5);
  });
  await check("duplicate Library Number is rejected", async () => {
    expect(await admin("POST", "/api/users", student(2, { libraryNo: "5001" })), 400, /Library Number 5001/);
    expect(await admin("POST", "/api/users", student(2, { libraryNo: "1068" })), 400, /Library Number 1068/);
  });
  await check("duplicate email is rejected", async () => {
    expect(await admin("POST", "/api/users", student(2, { email: "STUDENT1@example.com" })), 400, /email already exists/);
    expect(await admin("POST", "/api/users", student(2, { email: "legacy.admin@example.com" })), 400, /email already exists/);
  });
  await check("an unfinished old sign-up is taken over by the admin's record", async () => {
    expect(await admin("POST", "/api/users", student(3, { email: "unfinished2@example.com" })), 201);
    const row = await userRow("unfinished2@example.com");
    assert.equal(row.password, null);
    assert.equal(row.accountVerified, 1);
  });

  console.log("\nPassword setup (cases 8, 9, 10, 11, 12)");
  let setup;
  await check("student receives a setup email with a 72 hour link", async () => {
    setup = await linkFor("student1@example.com", "setup");
    assert.match(emailsTo("student1@example.com")[0].body, /72 hours/);
    const row = await userRow("student1@example.com");
    const hours = (row.setupTokenExpire - Date.now()) / 3600000;
    assert.ok(hours > 71.9 && hours <= 72, String(hours));
    assert.notEqual(row.setupToken, setup.token, "only a hash is stored");
  });
  await check("a pending student cannot log in", async () => {
    expect(await login("student1@example.com", "anything1"), 401, /Invalid email or password/);
  });
  await check("weak or mismatched passwords are refused and do not use up the link", async () => {
    const url = `/api/auth/password/setup/${setup.token}`;
    expect(await guest("PUT", url, { password: "abc", confirmPassword: "abc" }), 400, /at least 6/);
    expect(await guest("PUT", url, { password: "secret12", confirmPassword: "secret13" }), 400, /do not match/);
  });
  await check("student sets a password (no automatic login), once only", async () => {
    const url = `/api/auth/password/setup/${setup.token}`;
    const body = { password: "Mypass123", confirmPassword: "Mypass123" };
    const [a, b] = await Promise.all([guest("PUT", url, body), guest("PUT", url, body)]);
    assert.deepEqual([a.status, b.status].sort(), [200, 400]);
    assert.equal((a.status === 200 ? a : b).data.token, undefined);
    assert.equal((a.status === 200 ? a : b).headers.get("set-cookie"), null);
    expect(await guest("PUT", url, body), 400, /already used or expired/);
  });
  await check("student logs in with the new password", async () => {
    const res = await login("student1@example.com", "Mypass123");
    expect(res, 200);
    studentA = res.as;
    assert.equal(res.data.user.passwordSet, true);
  });
  await check("an expired setup link is rejected", async () => {
    expect(await admin("POST", "/api/users", student(4)), 201);
    const { token } = await linkFor("student4@example.com", "setup");
    await sql("UPDATE users SET setupTokenExpire = ? WHERE email = ?", [new Date(Date.now() - 1000), "student4@example.com"]);
    expect(await guest("PUT", `/api/auth/password/setup/${token}`, { password: "Mypass123", confirmPassword: "Mypass123" }), 400, /expired/);
    assert.equal((await userRow("student4@example.com")).password, null);
  });
  await check("resending makes a new link and stops the old one", async () => {
    const first = await linkFor("student4@example.com", "setup");
    const id = (await userRow("student4@example.com")).id;
    expect(await admin("POST", `/api/users/students/${id}/invite`), 200, /sent/);
    const second = await linkFor("student4@example.com", "setup", first.count);
    assert.notEqual(first.token, second.token);
    const body = { password: "Mypass123", confirmPassword: "Mypass123" };
    expect(await guest("PUT", `/api/auth/password/setup/${first.token}`, body), 400);
    expect(await admin("POST", `/api/users/students/${studentAId}/invite`), 400, /already has a password/);
  });
  await check("changing a pending student's email stops the old link", async () => {
    const { token } = await linkFor("student4@example.com", "setup");
    const id = (await userRow("student4@example.com")).id;
    expect(await admin("PUT", `/api/users/students/${id}`, student(4, { email: "student4b@example.com" })), 200, /send the setup link again/);
    expect(await guest("PUT", `/api/auth/password/setup/${token}`, { password: "Mypass123", confirmPassword: "Mypass123" }), 400);
  });

  console.log("\nForgot password (cases 11, 12)");
  await check("an unknown email is told to contact the library; a known one gets a link", async () => {
    expect(await guest("POST", "/api/auth/password/forgot", { email: "nobody@example.com" }), 404, /User not found.*library/);
    expect(await guest("POST", "/api/auth/password/forgot", { email: "student1@example.com" }), 200, /10 minutes/);
    await sleep(500);
    assert.equal(emailsTo("nobody@example.com").length, 0);
  });
  await check("reset link lasts 10 minutes, works once, uses the first site address", async () => {
    const { token, link } = await linkFor("student1@example.com", "reset");
    assert.ok(link.startsWith(`${BASE}/password/reset/`), link);
    const minutes = ((await userRow("student1@example.com")).resetPasswordExpire - Date.now()) / 60000;
    assert.ok(minutes > 9.5 && minutes <= 10, String(minutes));
    const body = { password: "Newpass123", confirmPassword: "Newpass123" };
    expect(await guest("PUT", `/api/auth/password/reset/${token}`, body), 200);
    expect(await guest("PUT", `/api/auth/password/reset/${token}`, body), 400, /Invalid or expired/);
    expect(await login("student1@example.com", "Newpass123"), 200);
    expect(await login("student1@example.com", "Mypass123"), 401);
  });
  await check("an expired reset link is rejected", async () => {
    expect(await guest("POST", "/api/auth/password/forgot", { email: "legacy.student@example.com" }), 200);
    const { token } = await linkFor("legacy.student@example.com", "reset");
    await sql("UPDATE users SET resetPasswordExpire = ? WHERE email = ?", [new Date(Date.now() - 1000), "legacy.student@example.com"]);
    expect(await guest("PUT", `/api/auth/password/reset/${token}`, { password: "Newpass123", confirmPassword: "Newpass123" }), 400);
  });

  console.log("\nAdmin student management");
  await check("view and edit a student", async () => {
    const view = expect(await admin("GET", `/api/users/students/${studentAId}`), 200).user;
    assert.equal(view.dob, "2007-06-15");
    assert.equal(view.address, "12 Test Road, Pune");
    const edited = expect(await admin("PUT", `/api/users/students/${studentAId}`, student(1, { className: "SY" })), 200).user;
    assert.equal(edited.className, "SY");
    expect(await admin("PUT", `/api/users/students/${studentAId}`, student(1, { libraryNo: "1068" })), 400, /already belongs/);
    expect(await login("student1@example.com", "Newpass123"), 200);
  });
  await check("admins cannot be edited or deactivated as students", async () => {
    const id = (await userRow("legacy.admin@example.com")).id;
    expect(await admin("GET", `/api/users/students/${id}`), 404);
    expect(await admin("PATCH", `/api/users/students/${id}/status`, { isActive: false }), 404);
  });
  await check("deactivating ends the session and blocks login and reset", async () => {
    expect(await admin("PATCH", `/api/users/students/${studentAId}/status`, { isActive: false }), 200);
    expect(await studentA("GET", "/api/auth/me"), 401);
    expect(await login("student1@example.com", "Newpass123"), 401);
    const before = emailsTo("student1@example.com").length;
    expect(await guest("POST", "/api/auth/password/forgot", { email: "student1@example.com" }), 403, /not active/);
    await sleep(500);
    assert.equal(emailsTo("student1@example.com").length, before);
    expect(await admin("PATCH", `/api/users/students/${studentAId}/status`, { isActive: true }), 200);
    const again = await login("student1@example.com", "Newpass123");
    expect(again, 200);
    studentA = again.as;
  });
  await check("a deactivated pending student cannot activate with an old link", async () => {
    expect(await admin("POST", "/api/users", student(5)), 201);
    const { token } = await linkFor("student5@example.com", "setup");
    const id = (await userRow("student5@example.com")).id;
    expect(await admin("PATCH", `/api/users/students/${id}/status`, { isActive: false }), 200);
    expect(await guest("PUT", `/api/auth/password/setup/${token}`, { password: "Mypass123", confirmPassword: "Mypass123" }), 400);
    expect(await admin("POST", `/api/users/students/${id}/invite`), 400, /Activate/);
  });
  await check("a signed-in student can read only their own full profile", async () => {
    const { profile } = expect(await studentA("GET", "/api/auth/me/profile"), 200);
    assert.equal(profile.email, "student1@example.com");
    assert.equal(profile.dob, "2007-06-15");
    assert.equal(profile.address, "12 Test Road, Pune");
    for (const key of ["password", "setupToken", "resetPasswordToken", "inviteError"]) assert.ok(!(key in profile), key);
    expect(await guest("GET", "/api/auth/me/profile"), 401);
  });
  await check("no personal details or secrets in lists or the student's own profile", async () => {
    const list = expect(await admin("GET", "/api/users"), 200);
    const me = expect(await studentA("GET", "/api/auth/me"), 200);
    for (const user of [...list.users, me.user]) {
      for (const key of ["password", "setupToken", "resetPasswordToken", "dob", "mobile", "address", "bloodGroup"]) {
        assert.ok(!(key in user), key);
      }
    }
    for (const url of ["/api/books", "/api/library/status", "/api/categories"]) {
      assert.ok(!JSON.stringify((await guest("GET", url)).data).includes("@example.com"), url);
    }
  });

  console.log("\nStudent change requests");
  const mine = () => studentA("GET", "/api/auth/me/profile").then((r) => expect(r, 200));
  const ask = (changes) => studentA("POST", "/api/auth/me/profile/request", changes);
  const waiting = () => admin("GET", "/api/users/profile-requests").then((r) => expect(r, 200).requests);
  const before = await userRow("student1@example.com");
  const listed = (status) => admin("GET", `/api/users/profile-requests?status=${status}`).then((r) => expect(r, 200));
  const counts = () => admin("GET", "/api/users/profile-requests/counts").then((r) => expect(r, 200).counts);

  await check("the old notifications table accepts the new type and keeps its rows", async () => {
    const [column] = await sql("SHOW COLUMNS FROM notifications LIKE 'type'");
    assert.match(column.Type, /profile_request/);
    assert.equal((await sql("SELECT COUNT(*) AS n FROM notifications WHERE message = 'Old notice'"))[0].n, 1);
  });
  await check("a change waits for approval; the record stays as it was", async () => {
    const sent = expect(
      await ask({ mobile: "9111111111", address: "99 New Road, Pune", libraryNo: "1", role: "admin", isActive: false }),
      200,
      /approval/
    );
    assert.deepEqual(Object.keys(sent.request.changes).sort(), ["address", "mobile"]);
    const row = await userRow("student1@example.com");
    assert.deepEqual([row.mobile, row.libraryNo, row.role], [before.mobile, before.libraryNo, "user"]);
    assert.equal((await mine()).request.status, "pending");

    const [request] = await waiting();
    assert.equal(request.student.libraryNo, "5001");
    assert.deepEqual(request.changes.find((c) => c.field === "mobile"), {
      field: "mobile", current: before.mobile, requested: "9111111111",
    });
    const { notifications } = expect(await admin("GET", "/api/notifications"), 200);
    assert.ok(notifications.some((n) => n.type === "profile_request"));
  });
  await check("sending again updates the one request; putting values back withdraws it", async () => {
    expect(await ask({ mobile: "9222222222" }), 200, /updated/);
    assert.equal((await waiting()).length, 1);
    expect(await ask({ mobile: before.mobile, address: before.address }), 200, /withdrawn/);
    assert.equal((await waiting()).length, 0);
  });
  await check("bad values, no change and Admin accounts are refused", async () => {
    expect(await ask({ mobile: "123" }), 400, /Mobile/);
    expect(await ask({ name: "" }), 400, /Full Name/);
    expect(await ask({}), 400, /Nothing was changed/);
    expect(await admin("POST", "/api/auth/me/profile/request", { name: "X Y" }), 403);
    expect(await guest("POST", "/api/auth/me/profile/request", { name: "X Y" }), 401);
  });
  await check("approving saves the change, once", async () => {
    expect(await ask({ mobile: "9333333333", name: "Renamed Student" }), 200);
    const [request] = await waiting();
    expect(await admin("POST", `/api/users/profile-requests/${request.id}/approve`), 200, /approved/);
    const row = await userRow("student1@example.com");
    assert.deepEqual([row.mobile, row.name, row.libraryNo], ["9333333333", "Renamed Student", before.libraryNo]);
    assert.equal((await mine()).request.status, "approved");
    assert.deepEqual(await counts(), { pending: 0, approved: 1, rejected: 0 });
    const [done] = (await listed("approved")).requests;
    assert.deepEqual(done.changes.find((c) => c.field === "mobile"), {
      field: "mobile", current: before.mobile, requested: "9333333333",
    });
    assert.ok(done.reviewedAt);
    expect(await admin("POST", `/api/users/profile-requests/${request.id}/approve`), 404);
  });
  await check("rejecting changes nothing and the student sees the reason", async () => {
    expect(await ask({ address: "Rejected Road" }), 200);
    const [request] = await waiting();
    expect(await admin("POST", `/api/users/profile-requests/${request.id}/reject`, { note: "Bring proof" }), 200);
    assert.equal((await userRow("student1@example.com")).address, before.address);
    const { request: latest } = await mine();
    assert.deepEqual([latest.status, latest.note], ["rejected", "Bring proof"]);
    const answer = await listed("rejected");
    assert.deepEqual(answer.counts, { pending: 0, approved: 1, rejected: 1 });
    assert.deepEqual([answer.requests[0].note, answer.requests[0].changes[0].requested], ["Bring proof", "Rejected Road"]);
    expect(await admin("GET", "/api/users/profile-requests?status=all"), 400, /Unknown/);
  });
  await check("an email already in use cannot be approved; a free one can", async () => {
    expect(await ask({ email: "legacy.admin@example.com" }), 200);
    let [request] = await waiting();
    expect(await admin("POST", `/api/users/profile-requests/${request.id}/approve`), 400, /already uses/);
    assert.equal((await waiting()).length, 1);

    expect(await ask({ email: "student1.new@example.com" }), 200);
    [request] = await waiting();
    expect(await admin("POST", `/api/users/profile-requests/${request.id}/approve`), 200);
    assert.ok(await userRow("student1.new@example.com"));
  });
  await check("the list comes one page at a time, and the search covers every page", async () => {
    const students = [];
    for (let n = 1; n <= 12; n++) {
      await sql(
        "INSERT INTO users (name, email, libraryNo, role, accountVerified, isActive, createdAt, updatedAt) VALUES (?, ?, ?, 'user', 1, 1, NOW(), NOW())",
        [`Paging Student ${n}`, `paging${n}@example.com`, `PAGE-${n}`]
      );
      const id = (await userRow(`paging${n}@example.com`)).id;
      students.push(id);
      await sql(
        "INSERT INTO profile_requests (userId, changes, status, createdAt, updatedAt) VALUES (?, ?, 'pending', ?, NOW())",
        [id, JSON.stringify({ dob: "2005-06-15" }), new Date(Date.UTC(2026, 0, n))]
      );
    }
    const get = (query) => admin("GET", `/api/users/profile-requests?${query}`).then((r) => expect(r, 200));
    const numbers = (answer) => answer.requests.map((r) => r.student.libraryNo);

    const first = await get("");
    assert.deepEqual([first.total, first.page, first.limit, first.requests.length], [12, 1, 10, 10]);
    const second = await get("page=2&limit=5");
    assert.deepEqual(numbers(second), ["PAGE-6", "PAGE-7", "PAGE-8", "PAGE-9", "PAGE-10"]);
    const past = await get("page=99&limit=5");
    assert.deepEqual([past.page, numbers(past)], [3, ["PAGE-11", "PAGE-12"]]);
    assert.equal((await get("limit=1000")).limit, 10);

    const found = await get("search=student+12&limit=5");
    assert.deepEqual([found.total, numbers(found)], [1, ["PAGE-12"]]);
    const byValue = await get("search=june+15&page=3&limit=5");
    assert.deepEqual([byValue.total, byValue.page, byValue.requests.length], [12, 3, 2]);
    assert.equal((await get("search=nobody")).total, 0);

    await sql(`DELETE FROM users WHERE id IN (${students.join(",")})`);
  });
  // Put the record back for the checks that follow
  await sql("UPDATE users SET email = ?, name = ?, mobile = ?, address = ? WHERE id = ?", [
    before.email, before.name, before.mobile, before.address, before.id,
  ]);

  console.log("\nImport (cases 4, 7)");
  const uploads = path.join(os.tmpdir(), "pcmcs-uploads");
  const tempFiles = async () => (await fs.readdir(uploads).catch(() => [])).length;
  const preview = async (buffer, name, status = 201) =>
    expect(await admin("POST", "/api/users/students/import/preview", fileForm(buffer, name)), status);
  const header = "SR.NO,LIB.NO,FULL NAME,COURSE,CLASS,DOB,GENDER,B-GROUP,MOB. NO,ADDRESS,EMAIL";
  const line = (n, { lib = 6000 + n, email = `import${n}@example.com`, course = "BCA", dob = "2006-01-01" } = {}) =>
    `${n},${lib},Import Student ${n},${course},FY,${dob},MALE,A POSITIVE (A+),9000000000,Test Road,${email}`;

  await check("Excel: preview saves nothing, confirm creates the ready rows", async () => {
    const before = await userCount();
    const filesBefore = await tempFiles();
    const xlsx = await fs.readFile(path.join(serverDir, "tests/fixtures/students.xlsx"));
    const { batch } = await preview(xlsx, "students.xlsx");
    assert.equal(batch.readyCount, 2);
    assert.equal(batch.failedCount, 1);
    assert.equal(await userCount(), before);
    assert.equal(await tempFiles(), filesBefore, "the uploaded file must be deleted");

    const done = expect(await admin("POST", `/api/users/students/import/${batch.id}/commit`), 200, /Imported 2 students/);
    assert.equal(done.batch.importedCount, 2);
    assert.equal(await userCount(), before + 2);
    const row = await userRow("test.two@example.com");
    assert.equal(row.password, null);
    assert.equal(row.libraryNo, "9002");
    assert.equal(row.bloodGroup, "AB-");
    expect(await admin("POST", `/api/users/students/import/${batch.id}/commit`), 400, /already been imported/);
    assert.equal(await userCount(), before + 2);
  });
  await check("CSV: invalid and duplicate rows are listed with reasons", async () => {
    const csv = [
      header,
      line(1),
      line(2, { lib: 5001 }),
      line(3, { email: "student1@example.com" }),
      line(4),
      line(5, { lib: 6004 }),
      line(6, { dob: "31-02-2006" }),
      line(7, { course: "ARTS" }),
      line(8, { lib: "NULL" }),
      line(9, { email: "legacy.admin@example.com" }),
    ].join("\r\n");
    const { batch } = await preview(Buffer.from(csv), "students.csv");
    assert.deepEqual(batch.rows.map((r) => r.status), [
      "ready", "duplicate", "duplicate", "duplicate", "duplicate", "failed", "failed", "failed", "failed",
    ]);
    assert.ok(batch.rows.slice(1).every((r) => r.errors.length > 0));
    assert.equal(batch.rows[1].row, 3);
    const done = expect(await admin("POST", `/api/users/students/import/${batch.id}/commit`), 200);
    assert.equal(done.batch.importedCount, 1);
  });
  await check("importing the same file again creates nothing", async () => {
    const before = await userCount();
    const { batch } = await preview(Buffer.from([header, line(1)].join("\n")), "again.csv");
    assert.equal(batch.readyCount, 0);
    assert.match(batch.rows[0].errors[0], /Already in the system/);
    expect(await admin("POST", `/api/users/students/import/${batch.id}/commit`), 200, /Imported 0/);
    assert.equal(await userCount(), before);
  });
  await check("college report (.xls that is really HTML) imports", async () => {
    const cells = (values) => values.split(",").map((v) => `<td>${v}</td>`).join("");
    const html = `<html><meta charset=Windows-1252><table border='1'><tr>${header
      .split(",").map((t) => `<th>${t}</th>`).join("")}</tr><tr>${cells(line(20))}</tr><tr>${cells(line(21, { email: "" }))}</tr></table></html>`;
    const { batch } = await preview(Buffer.from(html, "latin1"), "Student_Report.xls");
    assert.equal(batch.readyCount, 1);
    assert.equal(batch.failedCount, 1);
    expect(await admin("POST", `/api/users/students/import/${batch.id}/commit`), 200, /Imported 1 student\./);
  });
  await check("confirm re-checks accounts added after the preview", async () => {
    const { batch } = await preview(Buffer.from([header, line(30)].join("\n")), "late.csv");
    expect(await admin("POST", "/api/users", student(6, { libraryNo: "6030" })), 201);
    const done = expect(await admin("POST", `/api/users/students/import/${batch.id}/commit`), 200, /Duplicates: 1/);
    assert.equal(done.batch.importedCount, 0);
  });
  await check("bad files are refused with a clear message", async () => {
    await preview(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0]), "old.xls", 400);
    await preview(Buffer.from("a,b\n1,2"), "x.csv", 400);
    await preview(Buffer.alloc(6 * 1024 * 1024, "a"), "big.csv", 400);
    await preview(Buffer.alloc(11 * 1024 * 1024, "a"), "huge.csv", 413);
    expect(await admin("POST", "/api/users/students/import/preview", {}), 400, /Choose one file/);
  });
  await check("import history, row errors and template are available", async () => {
    const { batches } = expect(await admin("GET", "/api/users/students/import"), 200);
    assert.ok(batches.length >= 5);
    assert.equal(batches[0].adminName, "Legacy Admin");
    const csvBatch = batches.find((b) => b.fileName === "students.csv");
    const { batch } = expect(await admin("GET", `/api/users/students/import/${csvBatch.id}`), 200);
    assert.equal(batch.rows.filter((r) => r.status === "failed").length, 4);
    const template = await admin("GET", "/api/users/students/import/template");
    assert.equal(template.status, 200);
    assert.match(template.data, /^SR\.NO,LIB\.NO/);
  });

  console.log("\nStudents cannot use Admin features (case 13)");
  const adminApis = [
    ["GET", "/api/users"], ["POST", "/api/users"], ["POST", "/api/users/admin"],
    ["GET", "/api/users/students/import"], ["GET", "/api/users/students/import/template"],
    ["POST", "/api/users/students/import/preview"], ["GET", "/api/users/students/import/1"],
    ["POST", "/api/users/students/import/1/commit"], ["POST", "/api/users/students/invite"],
    ["GET", "/api/users/students/1"], ["PUT", "/api/users/students/1"],
    ["PATCH", "/api/users/students/1/status"], ["POST", "/api/users/students/1/invite"],
    ["GET", "/api/users/profile-requests"], ["GET", "/api/users/profile-requests/counts"],
    ["POST", "/api/users/profile-requests/1/approve"],
    ["POST", "/api/users/profile-requests/1/reject"],
    ["POST", "/api/books/admin/add"], ["DELETE", "/api/books/1"],
    ["POST", "/api/borrow/borrow"], ["PUT", "/api/borrow/return/1"],
    ["POST", "/api/categories"], ["PUT", "/api/categories/1"], ["DELETE", "/api/categories/1"],
    ["GET", "/api/borrow/overdue"], ["GET", "/api/borrow/stats"], ["GET", "/api/borrow/all"],
    ["GET", "/api/library/visits"], ["POST", "/api/library/visits/1/checkout"],
    ["GET", "/api/library/qr"], ["POST", "/api/library/qr/rotate"],
    ["POST", "/api/library/holidays"], ["DELETE", "/api/library/holidays/1"], ["PUT", "/api/library/hours"],
    ["POST", "/api/library/close"], ["DELETE", "/api/library/close"],
    ["GET", "/api/suggestions"], ["PATCH", "/api/suggestions/1"],
  ];
  await check(`a student gets 403 on all ${adminApis.length} admin APIs; a visitor gets 401`, async () => {
    for (const [method, url] of adminApis) {
      const body = method === "GET" ? undefined : {};
      assert.equal((await studentA(method, url, body)).status, 403, `student ${method} ${url}`);
      assert.equal((await guest(method, url, body)).status, 401, `guest ${method} ${url}`);
    }
  });

  console.log("\nExisting library features (case 14)");
  let bookId;
  await check("categories and books", async () => {
    const { category } = expect(await admin("POST", "/api/categories", { name: "E2E Category" }), 201);
    const added = expect(
      await admin("POST", "/api/books/admin/add", {
        title: "E2E Book", author: "Tester", description: "Test", price: 100, quantity: 2, categoryId: category.id,
      }),
      201
    );
    bookId = added.book.id ?? added.book._id;
    assert.ok(JSON.stringify(expect(await guest("GET", "/api/books"), 200)).includes("E2E Book"));
  });
  await check("only the admin issues and takes back books, within the library's rules", async () => {
    const { category } = expect(await admin("POST", "/api/categories", { name: "E2E Lending" }), 201);
    const more = [];
    for (const title of ["E2E Second", "E2E Third"]) {
      const added = expect(
        await admin("POST", "/api/books/admin/add", {
          title, author: "Tester", description: "Test", price: 100, quantity: 1, categoryId: category.id,
        }),
        201
      );
      more.push(added.book.id);
    }
    const adminId = expect(await admin("GET", "/api/users"), 200).users.find((u) => u.role === "admin").id;
    const issue = (body) => admin("POST", "/api/borrow/borrow", body);

    expect(await studentA("POST", "/api/borrow/borrow", { bookId, userId: studentAId }), 403);
    expect(await issue({ bookId }), 400, /Choose the student/);
    expect(await issue({ bookId, userId: adminId }), 404, /Student not found/);
    expect(await issue({ bookId, userId: studentAId }), 201, /^Book issued to /);
    expect(await issue({ bookId, userId: studentAId }), 400, /already has this book/);
    expect(await issue({ bookId: more[0], userId: studentAId }), 201);
    expect(await issue({ bookId: more[1], userId: studentAId }), 400, /limit is 2/);

    const mine = expect(await studentA("GET", "/api/borrow/my-borrows"), 200);
    assert.equal(mine.count, 2);
    const ids = mine.borrows.map((b) => b.id);
    await sql("UPDATE borrows SET dueDate = ? WHERE id = ?", [new Date(Date.now() - 12 * 3600000), ids[0]]);
    assert.equal(expect(await admin("GET", "/api/borrow/overdue"), 200).overdue[0].user.email, "student1@example.com");
    const out = expect(await studentA("GET", "/api/borrow/borrow-history"), 200).history;
    assert.equal(out.find((b) => b.id === ids[0]).fine, 2); // one day late so far
    const list = expect(await admin("GET", "/api/users"), 200);
    assert.equal(list.users.find((u) => u.id === studentAId).activeBorrows, 2);

    expect(await studentA("PUT", `/api/borrow/return/${ids[0]}`), 403);
    for (const id of ids) expect(await admin("PUT", `/api/borrow/return/${id}`), 200);
    const history = expect(await studentA("GET", "/api/borrow/borrow-history"), 200);
    assert.deepEqual([history.count, history.history.every((b) => b.returned)], [2, true]);
    assert.equal(expect(await admin("GET", "/api/borrow/stats"), 200).activeBorrowed, 0);
    expect(await admin("GET", "/api/borrow/all"), 200);
  });
  await check("QR check-in, visits and admin check-out", async () => {
    const status = expect(await guest("GET", "/api/library/status"), 200).status;
    const { token } = expect(await admin("GET", "/api/library/qr"), 200);
    const scan = await studentA("POST", "/api/library/scan", { token });
    if (!status.open) {
      expect(scan, 400, /closed/);
      console.log("      (library is closed right now, so only the refusal was checked)");
      return;
    }
    assert.equal(expect(scan, 200).action, "checked_in");
    expect(await studentA("POST", "/api/library/scan", { token }), 429);
    const day = expect(await admin("GET", "/api/library/visits"), 200);
    assert.equal(day.visits[0].user.libraryNo, "5001");
    expect(await admin("POST", `/api/library/visits/${day.visits[0].id}/checkout`), 200);
    assert.equal(expect(await studentA("GET", "/api/library/me"), 200).current, null);
  });
  await check("holidays and notifications", async () => {
    const date = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const { holiday } = expect(await admin("POST", "/api/library/holidays", { date, reason: "E2E" }), 201);
    expect(await admin("DELETE", `/api/library/holidays/${holiday.id}`), 200);
    for (const who of [admin, studentA]) expect(await who("GET", "/api/notifications"), 200);
    expect(await studentA("PUT", "/api/notifications/mark-read"), 200);
  });
  await check("an Admin changes the opening hours; a student left inside a closed day is checked out", async () => {
    const hours = () => guest("GET", "/api/library/status").then((r) => expect(r, 200).status.schedule);
    const save = (schedule) => admin("PUT", "/api/library/hours", { schedule });
    const original = await hours();
    const allDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { open: "00:00", close: "23:59" }]));
    expect(await save(allDay), 200, /saved/);
    assert.deepEqual(await hours(), allDay);
    expect(await save({ 1: { open: "17:00", close: "10:00" } }), 400, /Monday/);
    assert.deepEqual(await hours(), allDay);

    const india = new Date(Date.now() + 5.5 * 3600 * 1000);
    await sql(
      "INSERT INTO library_visits (userId, visitDate, checkInAt, createdAt, updatedAt) VALUES (?, ?, UTC_TIMESTAMP(), NOW(), NOW())",
      [studentAId, india.toISOString().slice(0, 10)]
    );
    const todayClosed = { ...allDay };
    delete todayClosed[india.getUTCDay()];
    assert.equal(expect(await save(todayClosed), 200, /Checked out 1 student/).checkedOut, 1);
    assert.equal(expect(await studentA("GET", "/api/library/me"), 200).current, null);

    expect(await save(original), 200);
    assert.deepEqual(await hours(), original);
  });
  await check("an Admin closes the library early: students inside are checked out until it reopens", async () => {
    const status = () => guest("GET", "/api/library/status").then((r) => expect(r, 200).status);
    const original = (await status()).schedule;
    const allDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { open: "00:00", close: "23:59" }]));
    expect(await admin("PUT", "/api/library/hours", { schedule: allDay }), 200);
    await sql("DELETE FROM library_holidays");

    const india = new Date(Date.now() + 5.5 * 3600 * 1000);
    await sql(
      "INSERT INTO library_visits (userId, visitDate, checkInAt, createdAt, updatedAt) VALUES (?, ?, UTC_TIMESTAMP(), NOW(), NOW())",
      [studentAId, india.toISOString().slice(0, 10)]
    );
    assert.equal(expect(await admin("POST", "/api/library/close"), 200, /Checked out 1 student/).checkedOut, 1);
    assert.equal(expect(await studentA("GET", "/api/library/me"), 200).current, null);
    const closed = await status();
    assert.equal(closed.open, false);
    assert.match(closed.closedEarly, /^\d\d:\d\d$/);
    const { token } = expect(await admin("GET", "/api/library/qr"), 200);
    expect(await studentA("POST", "/api/library/scan", { token }), 400, /closed early/);
    expect(await admin("POST", "/api/library/close"), 400, /already/);

    expect(await admin("DELETE", "/api/library/close"), 200, /reopened/);
    assert.equal((await status()).open, true);
    expect(await admin("PUT", "/api/library/hours", { schedule: original }), 200);
  });
  await check("students who scan at the same moment all get in; a double scan opens one visit", async () => {
    const original = expect(await guest("GET", "/api/library/status"), 200).status.schedule;
    const allDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { open: "00:00", close: "23:59" }]));
    expect(await admin("PUT", "/api/library/hours", { schedule: allDay }), 200);
    const { token } = expect(await admin("GET", "/api/library/qr"), 200);

    // New students and an empty visit list: what the first day looks like
    const students = [];
    for (let n = 0; n < 40; n++) {
      const { insertId } = await sql(
        "INSERT INTO users (name, email, role, accountVerified, libraryNo, isActive, passwordSetAt, createdAt, updatedAt) VALUES (?, ?, 'user', 1, ?, 1, NOW(), NOW(), NOW())",
        [`Rush Student ${n}`, `rush${n}@example.com`, `R-${n}`]
      );
      students.push(client(jwt.sign({ id: insertId }, process.env.JWT_SECRET, { expiresIn: "5m" })));
    }
    const scan = (as) => as("POST", "/api/library/scan", { token });
    await sql("DELETE FROM library_visits");
    const rush = await Promise.all(students.map(scan));
    assert.deepEqual(rush.filter((r) => r.status !== 200).map((r) => r.data.message), []);
    assert.equal((await sql("SELECT COUNT(*) AS n FROM library_visits WHERE checkOutAt IS NULL"))[0].n, 40);

    await sql("DELETE FROM library_visits");
    const twice = await Promise.all([scan(students[0]), scan(students[0])]);
    assert.deepEqual(twice.map((r) => r.status).sort(), [200, 429]);
    assert.equal((await sql("SELECT COUNT(*) AS n FROM library_visits"))[0].n, 1);

    await sql("DELETE FROM library_visits");
    await sql("DELETE FROM users WHERE libraryNo LIKE 'R-%'");
    expect(await admin("PUT", "/api/library/hours", { schedule: original }), 200);
  });
  await check("students send suggestions; the Admin reads them and marks them done", async () => {
    const send = (as, body) => as("POST", "/api/suggestions", body);
    const good = { type: "feature", message: "Please add a quiet study room <b>100%</b>" };
    expect(await send(guest, good), 401);
    expect(await send(admin, good), 403);
    expect(await send(studentA, { ...good, type: "nonsense" }), 400, /about/);
    expect(await send(studentA, { ...good, message: "  short  " }), 400, /characters/);
    expect(await send(studentA, good), 201, /sent/);

    const mine = expect(await studentA("GET", "/api/suggestions/mine"), 200).suggestions;
    assert.equal(mine.length, 1);
    assert.equal(mine[0].status, "new");
    assert.equal(mine[0].student, undefined);

    const inbox = expect(await admin("GET", "/api/suggestions?status=new&search=quiet%20100%25"), 200);
    assert.equal(inbox.total, 1);
    assert.equal(inbox.counts.new, 1);
    assert.equal(inbox.suggestions[0].student.libraryNo, "5001");
    assert.equal(expect(await admin("GET", "/api/suggestions?search=%25zzz"), 200).total, 0);
    const notes = await sql("SELECT forRole FROM notifications WHERE type = 'suggestion'");
    assert.deepEqual(notes.map((n) => n.forRole), ["admin"]);

    expect(await admin("PATCH", `/api/suggestions/${mine[0].id}`, { status: "gone" }), 400);
    expect(await admin("PATCH", "/api/suggestions/999999", { status: "done" }), 404);
    expect(await studentA("PATCH", `/api/suggestions/${mine[0].id}`, { status: "done" }), 403);
    expect(await admin("PATCH", `/api/suggestions/${mine[0].id}`, { status: "done" }), 200);
    assert.equal(expect(await studentA("GET", "/api/suggestions/mine"), 200).suggestions[0].status, "done");

    for (let n = 2; n <= 5; n++) expect(await send(studentA, good), 201);
    expect(await send(studentA, good), 429, /a day/);
  });
  await check("Add New Admin and the create-admin command still work", async () => {
    expect(
      await admin("POST", "/api/users/admin", { name: "Second Admin", email: "second@example.com", password: "Admin2pass" }),
      201
    );
    expect(await login("second@example.com", "Admin2pass"), 200);
    await promisify(execFile)(process.execPath, ["scripts/createAdmin.js", "cli@example.com", "Clipass123"], {
      cwd: serverDir,
      env: childEnv(),
    });
    expect(await login("cli@example.com", "Clipass123"), 200);
    expect(await admin("PUT", "/api/auth/password/update", {
      currentPassword: "AdminPass1", newPassword: "AdminPass2", confirmNewPassword: "AdminPass2",
    }), 200);
  });

  console.log("\nSetup email queue");
  await check("many invites are sent in the background and stop at the daily limit", async () => {
    // Make it look as if 28 of the 30 allowed emails were already sent today
    await sql("UPDATE users SET inviteSentAt = NULL, setupTokenExpire = NULL");
    for (let i = 0; i < 28; i++) {
      await sql(
        "INSERT INTO users (name,email,role,accountVerified,passwordSetAt,inviteSentAt,createdAt,updatedAt) VALUES ('Filler',?,'user',1,NOW(),?,NOW(),NOW())",
        [`filler${i}@example.com`, new Date()]
      );
    }
    const pending = (await sql(
      "SELECT COUNT(*) AS n FROM users WHERE role='user' AND accountVerified=1 AND isActive=1 AND passwordSetAt IS NULL"
    ))[0].n;
    assert.ok(pending >= 4, String(pending));
    const res = expect(await admin("POST", "/api/users/students/invite", {}), 200);
    assert.equal(res.queued, pending);
    const queued = async () => (await sql("SELECT COUNT(*) AS n FROM users WHERE inviteQueuedAt IS NOT NULL"))[0].n;
    for (let i = 0; i < 150 && (await queued()) === pending; i++) await sleep(500);
    await sleep(2000);
    assert.equal(await queued(), pending - 2);
    assert.equal(expect(await admin("GET", "/api/users"), 200).invites.sentToday, 30);
  });

  console.log("\nSafe error messages");
  await check("a broken request and a foreign web page get plain answers", async () => {
    const post = (body, headers) =>
      fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body });
    const broken = await post("{not json");
    assert.equal(broken.status, 400);
    assert.match((await broken.json()).message, /could not be read/);
    const foreign = await post("{}", { Origin: "http://evil.example" });
    assert.equal(foreign.status, 403);
    assert.equal((await foreign.json()).message, "The library server does not accept requests from this web address.");
  });
  await check("uploads and AI say clearly when they are not set up", async () => {
    const { category } = expect(await admin("POST", "/api/categories", { name: "E2E Covers" }), 201);
    const form = new FormData();
    for (const [key, value] of Object.entries({
      title: "Cover Test", author: "Tester", description: "Test", price: "10", quantity: "1", categoryId: String(category.id),
    })) form.append(key, value);
    form.append("coverImage", new Blob(["not really a picture"], { type: "image/png" }), "cover.png");
    expect(await admin("POST", "/api/books/admin/add", form), 503, /Image upload is not set up/);

    assert.equal(expect(await studentA("GET", "/api/ai/status"), 200).available, false);
    expect(await guest("GET", "/api/ai/status"), 401);
    expect(await studentA("POST", "/api/ai/recommend", {}), 400, /preferences or genres/);
    expect(await studentA("POST", "/api/ai/recommend", { userInput: "x".repeat(501) }), 400, /under 500/);
    expect(await studentA("POST", "/api/ai/recommend", { genres: ["Fiction"] }), 503, /not set up/);
  });
  await check("a mail server failure is explained without technical details", async () => {
    await stopServer();
    await startServer({ SMTP_EMAIL: "library@example.com", SMTP_PASSWORD: "x", SMTP_HOST: "127.0.0.1", SMTP_PORT: "1" });
    const added = expect(await admin("POST", "/api/users", student(7001, { libraryNo: "7001" })), 201, /could not be sent/);
    const resent = expect(await admin("POST", `/api/users/students/${added.user.id}/invite`), 502);
    assert.equal(resent.message, "The mail server could not be reached. Please try again later.");
    const users = expect(await admin("GET", "/api/users"), 200).users;
    assert.equal(users.find((u) => u.id === added.user.id).inviteError, "The mail server could not be reached");
    await stopServer();
    await startServer();
  });

  console.log("\nServer start and stop");
  await check("a busy port stops the server with a clear message", async () => {
    const clash = await runServer(); // the test server already holds PORT
    assert.equal(clash.code, 1, clash.text);
    assert.match(clash.text, /already in use/);
    assert.doesNotMatch(clash.text, /Server running/);
  });
  await check("a port held on the IPv4 address only is also noticed", async () => {
    const holder = net.createServer();
    await new Promise((resolve) => holder.listen(PORT + 1, "127.0.0.1", resolve));
    try {
      const clash = await runServer({ PORT: String(PORT + 1) });
      assert.equal(clash.code, 1, clash.text);
      assert.match(clash.text, /already in use/);
      assert.doesNotMatch(clash.text, /Server running/);
    } finally {
      await new Promise((resolve) => holder.close(resolve));
    }
  });
  // Windows has no way to send a signal to another process: kill() ends it at once
  if (process.platform !== "win32") {
    await check("SIGTERM shuts the server down cleanly", async () => {
      const stopped = await runServer({ PORT: String(PORT + 2) }, (child) => child.kill("SIGTERM"));
      assert.equal(stopped.code, 0, stopped.text);
      assert.match(stopped.text, /shutting down/);
    });
  }

  console.log("\nRate limits");
  await check("repeated wrong passwords are blocked", async () => {
    let last;
    for (let i = 0; i < 11; i++) last = await login("ratelimit@example.com", "wrong-password");
    expect(last, 429, /Too many attempts/);
    expect(await login("legacy.student@example.com", "StudPass1"), 200);
  });
  await check("repeated reset requests are blocked", async () => {
    let last;
    for (let i = 0; i < 4; i++) last = await guest("POST", "/api/auth/password/forgot", { email: "flood@example.com" });
    expect(last, 429);
  });
  await check("repeated bad password links are blocked", async () => {
    let last;
    for (let i = 0; i < 51; i++) {
      last = await guest("PUT", `/api/auth/password/setup/${"0".repeat(40)}`, { password: "x", confirmPassword: "x" });
    }
    expect(last, 429);
  });

  console.log("\nFresh, empty database");
  await check("tables are created and the first admin can log in", async () => {
    await stopServer();
    await startServer({
      DB_NAME: FRESH_DB,
      BOOTSTRAP_ADMIN_EMAIL: "boot@example.com",
      BOOTSTRAP_ADMIN_PASSWORD: "Bootpass123",
    });
    const boot = await login("boot@example.com", "Bootpass123");
    expect(boot, 200);
    expect(await boot.as("POST", "/api/users", student(1)), 201);
    expect(await boot.as("POST", "/api/users", student(2, { libraryNo: "5001" })), 400);
  });
};

try {
  await run();
} finally {
  await stopServer();
  await db?.end();
}
const failed = results.filter(([ok]) => !ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
