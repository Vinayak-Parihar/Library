import cron from "node-cron";
import crypto from "crypto";
import { Op } from "sequelize";
import { LibraryVisit, AppSetting } from "../models/index.js";
import { closingInstant } from "../utils/libraryHours.js";

const QR_KEY = "library_qr_token";

const newToken = () => crypto.randomBytes(18).toString("base64url");

// The secret printed in the door QR code; created on first use
export const getQrToken = async () => {
  const [row] = await AppSetting.findOrCreate({ where: { key: QR_KEY }, defaults: { value: newToken() } });
  return row.value;
};

// A new secret makes every printed QR code stop working
export const rotateQrToken = async () => {
  const value = newToken();
  await AppSetting.upsert({ key: QR_KEY, value });
  return value;
};

export const isValidQrToken = async (token) => {
  if (typeof token !== "string" || !token) return false;
  const expected = Buffer.from(await getQrToken());
  const given = Buffer.from(token);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
};

// Close every visit still open after its day's closing time. The check-out time
// is the closing time itself, not the moment this runs, so a server that was
// down at closing still records the right time.
export const closeStaleVisits = async (now = new Date(), options = {}) => {
  const open = await LibraryVisit.findAll({ where: { checkOutAt: null }, ...options });
  let closed = 0;
  for (const visit of open) {
    const closing = closingInstant(visit.visitDate) || visit.checkInAt;
    if (closing <= now) {
      const checkOutAt = closing < visit.checkInAt ? visit.checkInAt : closing;
      // checkOutAt: null in the where clause so a concurrent scan-out is never overwritten
      const [count] = await LibraryVisit.update(
        { checkOutAt, checkOutMethod: "auto" },
        { where: { id: visit.id, checkOutAt: { [Op.is]: null } }, ...options }
      );
      closed += count;
    }
  }
  return closed;
};

export const startLibraryAutoCheckout = () => {
  const run = async () => {
    try {
      const closed = await closeStaleVisits();
      if (closed) console.log(`🚪 Auto checked out ${closed} library visit(s) at closing time`);
    } catch (error) {
      console.error("❌ Library auto checkout failed:", error.message);
    }
  };
  run(); // catch up on visits left open while the server was down
  cron.schedule("* * * * *", run);
};
