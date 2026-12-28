// Create the first admin (or promote an existing user) from the command line.
// Usage: npm run create-admin -- <email> <password> [name]
import { config } from "dotenv";
import { fileURLToPath } from "url";

config({ path: fileURLToPath(new URL("../config/config.env", import.meta.url)), quiet: true });

const [email, password, ...nameParts] = process.argv.slice(2);
const name = nameParts.join(" ") || "Admin";

if (!email || !password) {
  console.error("Usage: npm run create-admin -- <email> <password> [name]");
  process.exit(1);
}
if (password.length < 6) {
  console.error("Password must be at least 6 characters");
  process.exit(1);
}

const { default: bcrypt } = await import("bcryptjs");
const { connectDB, sequelize } = await import("../database/db.js");
const { User } = await import("../models/index.js");

await connectDB();

const normalizedEmail = email.trim().toLowerCase();
const hashedPassword = await bcrypt.hash(password, 10);
const existing = await User.findOne({ where: { email: normalizedEmail } });

if (existing) {
  existing.role = "admin";
  existing.accountVerified = true;
  existing.password = hashedPassword;
  existing.passwordSetAt = new Date();
  existing.isActive = true;
  await existing.save();
  console.log(`✅ Existing user promoted to admin: ${normalizedEmail}`);
} else {
  await User.create({
    name,
    email: normalizedEmail,
    password: hashedPassword,
    role: "admin",
    accountVerified: true,
    passwordSetAt: new Date(),
  });
  console.log(`✅ Admin created: ${normalizedEmail}`);
}

await sequelize.close();
