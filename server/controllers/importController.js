// Admin-only bulk import: preview a file, then confirm it (routes in userRouter.js).
import fs from "fs/promises";
import { Op } from "sequelize";
import catchAsyncErrors from "../middlewares/catchAsyncErrors.js";
import ErrorHandler from "../middlewares/errorMiddleware.js";
import { ImportBatch, User } from "../models/index.js";
import { parseId } from "../utils/parseId.js";
import {
  classifyRows,
  countRows,
  indexExisting,
  ImportFileError,
  MAX_FILE_BYTES,
  readStudentFile,
} from "../utils/studentImport.js";
import { createStudentAccount } from "../services/studentAccounts.js";

// A commit interrupted by a restart may be repeated after this long
const STUCK_AFTER_MS = 10 * 60 * 1000;

const existingAccounts = () =>
  User.findAll({ attributes: ["email", "libraryNo", "role", "accountVerified"], raw: true });

const adminInclude = { model: User, as: "admin", attributes: ["id", "name"] };

const findBatch = async (req) => {
  const id = parseId(req.params.id);
  const batch = id && (await ImportBatch.findByPk(id, { include: [adminInclude] }));
  if (!batch) throw new ErrorHandler("Import not found", 404);
  return batch;
};

export const previewImport = catchAsyncErrors(async (req, res, next) => {
  const file = req.files?.file;
  if (!file || Array.isArray(file)) return next(new ErrorHandler("Choose one file to import", 400));

  let rows;
  try {
    if (file.size > MAX_FILE_BYTES) throw new ImportFileError("The file is larger than 5 MB");
    const buffer = file.tempFilePath ? await fs.readFile(file.tempFilePath) : file.data;
    rows = classifyRows(await readStudentFile(buffer, file.name), await existingAccounts());
  } catch (error) {
    if (error instanceof ImportFileError) return next(new ErrorHandler(error.message, 400));
    throw error;
  } finally {
    // The upload holds personal data: do not leave it on disk
    if (file.tempFilePath) await fs.rm(file.tempFilePath, { force: true });
  }

  const batch = await ImportBatch.create({
    adminId: req.user.id,
    fileName: String(file.name).slice(0, 255),
    rows,
    ...countRows(rows),
  });

  res.status(201).json({ success: true, batch: { ...batch.summary(), adminName: req.user.name, rows } });
});

export const commitImport = catchAsyncErrors(async (req, res, next) => {
  const batch = await findBatch(req);

  // Claim the batch first, so two clicks cannot import it twice
  const [claimed] = await ImportBatch.update(
    { status: "importing" },
    {
      where: {
        id: batch.id,
        [Op.or]: [
          { status: "preview" },
          { status: "importing", updatedAt: { [Op.lt]: new Date(Date.now() - STUCK_AFTER_MS) } },
        ],
      },
    }
  );
  if (!claimed) return next(new ErrorHandler("This file has already been imported", 400));

  // Accounts may have been added since the preview, so check again
  const lookUp = indexExisting(await existingAccounts());
  const rows = batch.rows;

  for (const item of rows) {
    if (item.status !== "ready") continue;
    const found = lookUp(item.values);
    if (found) {
      item.status = found.status;
      item.errors = [found.message];
      continue;
    }
    try {
      await createStudentAccount(item.values);
      item.status = "imported";
    } catch (error) {
      console.error(`❌ Import ${batch.id} row ${item.row} failed:`, error.name);
      item.status = error.name === "SequelizeUniqueConstraintError" ? "duplicate" : "failed";
      item.errors = [
        item.status === "duplicate" ? "Email or Library Number already exists" : "Could not be saved",
      ];
    }
  }

  // Imported students are now in the users table; keep only what history shows
  const stored = rows.map((item) =>
    item.status === "imported"
      ? {
          row: item.row,
          serial: item.serial,
          status: item.status,
          values: { libraryNo: item.values.libraryNo, name: item.values.name, email: item.values.email },
          errors: [],
          warnings: item.warnings,
        }
      : item
  );

  batch.set({ rows: stored, status: "completed", completedAt: new Date(), ...countRows(stored), readyCount: 0 });
  await batch.save();

  const { importedCount, failedCount, duplicateCount } = batch;
  res.status(200).json({
    success: true,
    message: `Imported ${importedCount} student${importedCount === 1 ? "" : "s"}. Failed: ${failedCount}. Duplicates: ${duplicateCount}.`,
    batch: { ...batch.summary(), rows: stored },
  });
});

export const listImports = catchAsyncErrors(async (req, res) => {
  const batches = await ImportBatch.findAll({
    attributes: { exclude: ["rows"] },
    include: [adminInclude],
    order: [["id", "DESC"]],
    limit: 50,
  });
  res.status(200).json({ success: true, batches: batches.map((b) => b.summary()) });
});

export const getImport = catchAsyncErrors(async (req, res) => {
  const batch = await findBatch(req);
  res.status(200).json({ success: true, batch: { ...batch.summary(), rows: batch.rows } });
});

// A blank file with the expected columns and one made-up example row
export const importTemplate = (req, res) => {
  const titles = "SR.NO,LIB.NO,FULL NAME,COURSE,CLASS,DOB,GENDER,B-GROUP,MOB. NO,ADDRESS,EMAIL";
  const example = '1,1001,Example Student,B SC,FY,2007-06-15,Female,O+,9000000000,"12 College Road, Pune",example.student@example.com';
  res
    .status(200)
    .type("text/csv")
    .attachment("student-import-template.csv")
    .send(`${titles}\r\n${example}\r\n`);
};
