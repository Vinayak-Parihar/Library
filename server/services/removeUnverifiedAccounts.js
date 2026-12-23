import cron from 'node-cron';
import { Op } from 'sequelize';
import { User } from '../models/index.js';

export const removeUnverifiedAccounts = () => {
  // ⏰ Runs every hour
  cron.schedule("0 * * * *", async () => {
    try {
      console.log("⏰ Running unverified account cleanup job...");

      // Unverified accounts older than 24 hours
      const twentyFourHoursAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
      const removed = await User.destroy({
        where: {
          accountVerified: false,
          createdAt: { [Op.lte]: twentyFourHoursAgo },
        },
      });

      console.log(`✅ Unverified accounts cleaned up: ${removed}`);
    } catch (error) {
      console.error("❌ Error in cron job:", error);
    }
  });
};
