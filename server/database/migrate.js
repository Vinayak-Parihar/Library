// Small idempotent schema migrations, run after sequelize.sync() on every start.
// sync() creates missing tables but never changes existing ones, so column
// changes to tables that already hold data are handled here.
import { DataTypes } from "sequelize";

export const runMigrations = async (sequelize) => {
  const { Category, User } = sequelize.models;
  const { DEFAULT_CATEGORIES } = await import("../models/categoryModel.js");
  const qi = sequelize.getQueryInterface();

  // 1. Seed the default categories into an empty table
  if ((await Category.count()) === 0) {
    await Category.bulkCreate(
      DEFAULT_CATEGORIES.map((name) => ({ name })),
      { ignoreDuplicates: true }
    );
    console.log(`📚 Seeded ${DEFAULT_CATEGORIES.length} default categories`);
  }

  // 2. books.category (ENUM text) -> books.categoryId (FK to categories)
  const bookColumns = await qi.describeTable("books");
  if (bookColumns.category && !bookColumns.categoryId) {
    console.log("🔧 Migrating books.category to the categories table...");

    // Every category name already used by a book becomes a row
    const [used] = await sequelize.query("SELECT DISTINCT category AS name FROM books WHERE category IS NOT NULL");
    for (const { name } of used) {
      await Category.findOrCreate({ where: { name } });
    }

    await qi.addColumn("books", "categoryId", { type: DataTypes.INTEGER.UNSIGNED, allowNull: true });
    await sequelize.query(
      "UPDATE books b JOIN categories c ON c.name = b.category SET b.categoryId = c.id"
    );

    // Books with no category fall back to Education (the old default)
    const [fallback] = await Category.findOrCreate({ where: { name: "Education" } });
    await sequelize.query("UPDATE books SET categoryId = ? WHERE categoryId IS NULL", {
      replacements: [fallback.id],
    });

    await qi.changeColumn("books", "categoryId", { type: DataTypes.INTEGER.UNSIGNED, allowNull: false });
    await qi.addConstraint("books", {
      fields: ["categoryId"],
      type: "foreign key",
      name: "books_categoryId_fk",
      references: { table: "categories", field: "id" },
      onDelete: "RESTRICT",
      onUpdate: "CASCADE",
    });
    await qi.removeColumn("books", "category");

    console.log("✅ books.categoryId migration done");
  }

  // 3. Student profile columns on users (libraryNo, course, className, gender)
  const userColumns = await qi.describeTable("users");
  const studentColumns = {
    libraryNo: DataTypes.STRING(20),
    course: DataTypes.STRING(30),
    className: DataTypes.STRING(10),
    gender: DataTypes.STRING(10),
  };
  for (const [name, type] of Object.entries(studentColumns)) {
    if (!userColumns[name]) {
      await qi.addColumn("users", name, { type, allowNull: true });
      console.log(`🔧 Added users.${name}`);
    }
  }

  // 4. Admin-managed student accounts
  await migrateStudentAccounts(sequelize, qi);

  // 5. Newer kinds of notification (change requests, suggestions) need to be allowed
  const { type } = await qi.describeTable("notifications").then((columns) => columns.type);
  const { NOTIFICATION_TYPES } = await import("../models/notificationModel.js");
  if (NOTIFICATION_TYPES.some((name) => !type.includes(`'${name}'`))) {
    await qi.changeColumn("notifications", "type", { type: DataTypes.ENUM(...NOTIFICATION_TYPES), allowNull: false });
    console.log("🔧 Updated the kinds of notification");
  }

  // 6. Decided change requests keep the values they replaced
  const requestColumns = await qi.describeTable("profile_requests");
  if (!requestColumns.oldValues) {
    await qi.addColumn("profile_requests", "oldValues", { type: DataTypes.TEXT, allowNull: true });
    console.log("🔧 Added profile_requests.oldValues");
  }

  // 7. First admin on a fresh server without shell access (e.g. Hostinger web hosting):
  //    set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD once. Ignored when any admin exists.
  const { BOOTSTRAP_ADMIN_EMAIL, BOOTSTRAP_ADMIN_PASSWORD, BOOTSTRAP_ADMIN_NAME } = process.env;
  if (BOOTSTRAP_ADMIN_EMAIL && BOOTSTRAP_ADMIN_PASSWORD && (await User.count({ where: { role: "admin" } })) === 0) {
    if (BOOTSTRAP_ADMIN_PASSWORD.length < 8) {
      console.warn("⚠️  BOOTSTRAP_ADMIN_PASSWORD must be at least 8 characters; no admin created");
    } else {
      const { default: bcrypt } = await import("bcryptjs");
      const email = BOOTSTRAP_ADMIN_EMAIL.trim().toLowerCase();
      const values = {
        name: BOOTSTRAP_ADMIN_NAME || "Library Admin",
        password: await bcrypt.hash(BOOTSTRAP_ADMIN_PASSWORD, 10),
        role: "admin",
        accountVerified: true,
        isActive: true,
        passwordSetAt: new Date(),
      };
      const existing = await User.findOne({ where: { email } });
      if (existing) await existing.update(values);
      else await User.create({ email, ...values });
      console.log(`👤 Admin account ready: ${email}. Remove BOOTSTRAP_ADMIN_* from the environment now.`);
    }
  }
};

// Adds the columns for admin-created students. Nothing is deleted, and it is
// safe to run on every start.
const migrateStudentAccounts = async (sequelize, qi) => {
  const columns = await qi.describeTable("users");
  const newColumns = {
    dob: { type: DataTypes.DATEONLY, allowNull: true },
    bloodGroup: { type: DataTypes.STRING(5), allowNull: true },
    mobile: { type: DataTypes.STRING(15), allowNull: true },
    address: { type: DataTypes.STRING(500), allowNull: true },
    isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    passwordSetAt: { type: DataTypes.DATE, allowNull: true },
    setupToken: { type: DataTypes.STRING(64), allowNull: true },
    setupTokenExpire: { type: DataTypes.DATE, allowNull: true },
    inviteQueuedAt: { type: DataTypes.DATE, allowNull: true },
    inviteSentAt: { type: DataTypes.DATE, allowNull: true },
    inviteError: { type: DataTypes.STRING(255), allowNull: true },
  };
  for (const [name, definition] of Object.entries(newColumns)) {
    if (!columns[name]) {
      await qi.addColumn("users", name, definition);
      console.log(`🔧 Added users.${name}`);
    }
  }

  // New students have no password until they set one
  if (columns.password && !columns.password.allowNull) {
    await qi.changeColumn("users", "password", { type: DataTypes.STRING(255), allowNull: true });
    console.log("🔧 users.password may now be empty");
  }

  // Accounts that already have a password keep logging in. Students still
  // waiting for their setup link have no password, so they are not matched.
  await sequelize.query(
    "UPDATE users SET passwordSetAt = createdAt WHERE passwordSetAt IS NULL AND accountVerified = 1 AND password IS NOT NULL AND password <> ''"
  );

  let indexes = await qi.showIndex("users");
  const hasIndex = (name) => indexes.some((i) => i.name === name);

  if (!hasIndex("users_setup_token")) await qi.addIndex("users", ["setupToken"], { name: "users_setup_token" });

  if (!hasIndex("users_library_no_unique")) {
    // A sign-up that was never verified must not hold a library number that
    // another account also has
    await sequelize.query(
      "UPDATE users u JOIN users other ON other.libraryNo = u.libraryNo AND other.id <> u.id SET u.libraryNo = NULL WHERE u.accountVerified = 0"
    );
    const [duplicates] = await sequelize.query(
      "SELECT libraryNo FROM users WHERE libraryNo IS NOT NULL GROUP BY libraryNo HAVING COUNT(*) > 1 LIMIT 20"
    );
    if (duplicates.length) {
      console.warn(
        `⚠️  Library numbers used by more than one account: ${duplicates.map((d) => d.libraryNo).join(", ")}. ` +
          "Correct them in Admin > User Base; the unique index is added on the next start."
      );
      if (!hasIndex("users_library_no")) await qi.addIndex("users", ["libraryNo"], { name: "users_library_no" });
    } else {
      await qi.addIndex("users", ["libraryNo"], { name: "users_library_no_unique", unique: true });
      console.log("🔧 Library numbers are now unique");
      indexes = await qi.showIndex("users");
      if (hasIndex("users_library_no")) await qi.removeIndex("users", "users_library_no");
    }
  }
};
