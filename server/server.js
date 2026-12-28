import { config } from "dotenv";
import { fileURLToPath } from "url";

// Local development reads server/config/config.env (works from any working folder).
// On Hostinger the variables come from hPanel and this file does not exist.
config({ path: fileURLToPath(new URL("./config/config.env", import.meta.url)), quiet: true });

// No top-level await in this file: Hostinger (LiteSpeed lsnode) loads the entry
// file with require(), which cannot load a module that uses top-level await.
const main = async () => {
  // Import modules after loading environment variables
  const { app } = await import("./app.js");
  const { v2: cloudinary } = await import("cloudinary");
  const { connectDB } = await import("./database/db.js");
  const { verifyEmailConnection } = await import("./utils/sendEmail.js");

  // Configure Cloudinary
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLIENT_NAME,
    api_key: process.env.CLOUDINARY_CLIENT_API,
    api_secret: process.env.CLOUDINARY_CLIENT_SECRET,
  });

  // Connect to MySQL and create missing tables before accepting requests
  await connectDB();

  // Close library visits left open past closing time, then every minute
  const { startLibraryAutoCheckout } = await import("./services/libraryAttendance.js");
  startLibraryAutoCheckout();

  // Send queued "create your password" emails a few at a time
  const { startInviteQueue } = await import("./services/inviteQueue.js");
  startInviteQueue();

  // Verify Gmail SMTP
  verifyEmailConnection();

  // Start server
  const PORT = process.env.PORT || 4000;
  app.listen(PORT, () => {
    console.log(`🚀 Server running on port ${PORT}`);
  });
};

main().catch((error) => {
  console.error("❌ Server failed to start:", error);
  process.exit(1);
});
