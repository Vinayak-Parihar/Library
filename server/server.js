import { config } from "dotenv";
import { fileURLToPath } from "url";

// Local development reads server/config/config.env (works from any working folder).
// On Hostinger the variables come from hPanel and this file does not exist.
config({ path: fileURLToPath(new URL("./config/config.env", import.meta.url)), quiet: true });

const portInUseMessage = (port) =>
  `❌ Port ${port} is already in use by another program, so the server did not start. ` +
  "Stop that program, or set a different PORT, then start again.";

// Ctrl+C or a hosting restart: finish open requests, close the database, then leave
const shutDownOn = (server, sequelize) => {
  const stop = (signal) => {
    console.log(`${signal} received, shutting down`);
    // Do not wait for ever on a connection that stays open
    setTimeout(() => process.exit(0), 5000).unref();
    server.close(async () => {
      await sequelize.close().catch(() => {});
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
};

// No top-level await in this file: Hostinger (LiteSpeed lsnode) loads the entry
// file with require(), which cannot load a module that uses top-level await.
const main = async () => {
  const PORT = process.env.PORT || 4000;
  const { isPortInUse } = await import("./utils/portCheck.js");
  if (await isPortInUse(PORT)) {
    console.error(portInUseMessage(PORT));
    process.exit(1);
  }

  // Import modules after loading environment variables
  const { app } = await import("./app.js");
  const { v2: cloudinary } = await import("cloudinary");
  const { connectDB, sequelize } = await import("./database/db.js");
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

  // Remind borrowers about overdue books
  const { notifyUsers } = await import("./services/notifyUsers.js");
  notifyUsers();

  // Verify Gmail SMTP
  verifyEmailConnection();

  // Start server. Express calls this function for a failure too, so look at `error`:
  // leaving is what stops the background jobs from keeping a useless process alive
  const server = app.listen(PORT, (error) => {
    if (error) {
      console.error(error.code === "EADDRINUSE" ? portInUseMessage(PORT) : `❌ Server failed to start: ${error.message}`);
      process.exit(1);
    }
    console.log(`🚀 Server running on port ${PORT}`);
  });
  shutDownOn(server, sequelize);
};

main().catch((error) => {
  console.error("❌ Server failed to start:", error);
  process.exit(1);
});
