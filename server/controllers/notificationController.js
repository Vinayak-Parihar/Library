import { Op } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { Notification } from "../models/index.js";
import { parseId } from "../utils/parseId.js";

const visibleTo = (role) => ({ forRole: { [Op.in]: [role, "all"] } });

// GET all notifications (role-based)
export const getNotifications = catchAsyncErrors(async (req, res, next) => {
  const notifications = await Notification.findAll({
    where: visibleTo(req.user.role),
    order: [["createdAt", "DESC"], ["id", "DESC"]],
    limit: 20,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  res.status(200).json({
    success: true,
    notifications,
    unreadCount,
  });
});

// MARK all as read
export const markAllRead = catchAsyncErrors(async (req, res, next) => {
  await Notification.update(
    { read: true },
    { where: { ...visibleTo(req.user.role), read: false } }
  );

  res.status(200).json({ success: true, message: "All notifications marked as read" });
});

// DELETE a notification
export const deleteNotification = catchAsyncErrors(async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return next(new ErrorHandler("Invalid notification id", 400));

  // Only notifications the user can see can be deleted
  await Notification.destroy({ where: { id, ...visibleTo(req.user.role) } });
  res.status(200).json({ success: true, message: "Notification deleted" });
});
