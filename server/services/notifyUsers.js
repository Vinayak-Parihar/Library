import cron from "node-cron";
import { Op } from "sequelize";
import { sendEmail } from "../utils/sendEmail.js";
import { Borrow, User, Book } from "../models/index.js";

export const notifyUsers = () => {
  // ⏰ Runs every 30 minutes
  cron.schedule("*/30 * * * *", async () => {
    try {
      console.log("⏰ Running overdue reminder job...");

      const oneDayFromNow = new Date(Date.now() + 24 * 60 * 60 * 1000);

      const borrowers = await Borrow.findAll({
        where: {
          dueDate: { [Op.lte]: oneDayFromNow },
          returned: false,
          notified: false,
        },
        include: [
          { model: User, as: "user", attributes: ["id", "name", "email"] },
          { model: Book, as: "book", attributes: ["id", "title", "author"] },
        ],
      });

      for (const record of borrowers) {
        if (!record.user || !record.book) continue;

        const { user, book } = record;

        await sendEmail({
          email: user.email,
          subject: "📚 Book Due Reminder - ShelfSync",
          message: `
Hello ${user.name},

This is a reminder that your borrowed book:

📖 "${book.title}" by ${book.author}

is due on: ${record.dueDate.toDateString()}

Please return it on time to avoid late fees.

Thanks,
ShelfSync Team
          `,
        });

        record.notified = true;
        await record.save();
        console.log(`✅ Reminder sent to ${user.email} for "${book.title}"`);
      }

      console.log(`✅ Notifications sent: ${borrowers.length}`);
    } catch (error) {
      console.error("❌ Error in cron job:", error);
    }
  });
};
