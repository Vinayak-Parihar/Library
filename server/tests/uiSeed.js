// Made-up data for the browser tests, with some long names to stress the layouts.
// Run while tests/uiServer.js is up (client/tests/global-setup.js does this).
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import mysql from "mysql2/promise";
import { config } from "dotenv";

config({ path: fileURLToPath(new URL("../config/config.env", import.meta.url)), quiet: true });

const DB_NAME = process.env.UI_DB_NAME || "shelfsync_ui_test";
if (!/_test$/.test(DB_NAME)) throw new Error("UI_DB_NAME must end in _test");
const BASE = `http://localhost:${process.env.UI_PORT || "4200"}`;

const call = async (token, method, url, body) => {
  const response = await fetch(BASE + url, {
    method,
    headers: {
      ...(token ? { Cookie: `token=${token}` } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${method} ${url} -> ${response.status} ${data.message || ""}`);
  return data;
};
const login = async (email, password) => (await call(null, "POST", "/api/auth/login", { email, password })).token;

const admin = await login("admin@example.com", "UiAdmin123");

// Open all day, so check-in works whatever time the tests run
const allDay = Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, { open: "00:00", close: "23:59" }]));
await call(admin, "PUT", "/api/library/hours", { schedule: allDay });
const future = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
await call(admin, "POST", "/api/library/holidays", { date: future, reason: "Founders' Day and annual prize distribution" });

const { categories } = await call(admin, "GET", "/api/categories");
const books = [
  ["Clean Code", "Robert C. Martin"],
  ["Introduction to Algorithms, Fourth Edition, with Exercises and Solutions", "Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest"],
  ["Operating System Concepts", "Abraham Silberschatz"],
];
const bookIds = [];
for (const [index, [title, author]] of books.entries()) {
  const { book } = await call(admin, "POST", "/api/books/admin/add", {
    title,
    author,
    description: "A made-up description used by the browser tests.",
    price: 450,
    quantity: 3,
    categoryId: categories[index % categories.length].id,
  });
  bookIds.push(book.id ?? book._id);
}

const student = (n, name, email) => ({
  name,
  libraryNo: String(7000 + n),
  course: "B SC",
  className: "FY",
  dob: "2007-06-15",
  gender: "Female",
  bloodGroup: "O+",
  mobile: "9000000000",
  address: "12 Test Road, Panchavati, Nashik 422003",
  email,
});
const people = [
  student(1, "Asha Kulkarni", "student@example.com"),
  student(2, "Venkatanarasimha Rajuvaripeta Subramaniam", "venkatanarasimha.subramaniam.longaddress@example.com"),
  student(3, "Rahul Jadhav", "rahul@example.com"),
];
const ids = [];
for (const person of people) ids.push((await call(admin, "POST", "/api/users", person)).user.id);

const db = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: DB_NAME,
  timezone: "Z",
});
const hash = await bcrypt.hash("UiStudent123", 10);
await db.query("UPDATE users SET password = ?, passwordSetAt = UTC_TIMESTAMP() WHERE id IN (?, ?)", [hash, ids[0], ids[1]]);

// Two students are inside today, so the admin has someone to check out
const india = new Date(Date.now() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
for (const id of [ids[1], ids[2]]) {
  await db.query(
    "INSERT INTO library_visits (userId, visitDate, checkInAt, createdAt, updatedAt) VALUES (?, ?, UTC_TIMESTAMP(), NOW(), NOW())",
    [id, india]
  );
}

const asStudent = await login("student@example.com", "UiStudent123");
// Books are issued at the counter, so the Admin records them for the student
await call(admin, "POST", "/api/borrow/borrow", { bookId: bookIds[0], userId: ids[0] });
await call(admin, "POST", "/api/borrow/borrow", { bookId: bookIds[1], userId: ids[0] });
await db.query("UPDATE borrows SET dueDate = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 3 DAY) WHERE bookId = ?", [bookIds[1]]);
await call(asStudent, "POST", "/api/suggestions", {
  type: "feature",
  message: "Please keep the reading hall open later during examination weeks, and add more charging points near the windows.",
});
await call(asStudent, "POST", "/api/auth/me/profile/request", {
  mobile: "9111111111",
  address: "Flat 4, A very long new address line near the college gate, Panchavati, Nashik",
});

await db.end();
console.log("Test data ready");
