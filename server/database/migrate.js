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
  // The index is created here, not in the model: sync() would try to add it
  // before this migration has added the column
  const userIndexes = await qi.showIndex("users");
  if (!userIndexes.some((i) => i.fields?.some((f) => f.attribute === "libraryNo"))) {
    await qi.addIndex("users", ["libraryNo"]);
  }

  // 4. First admin on a fresh server without shell access (e.g. Hostinger web hosting):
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
      };
      const existing = await User.findOne({ where: { email } });
      if (existing) await existing.update(values);
      else await User.create({ email, ...values });
      console.log(`👤 Admin account ready: ${email}. Remove BOOTSTRAP_ADMIN_* from the environment now.`);
    }
  }
};
