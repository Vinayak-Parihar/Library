import { v2 as cloudinary } from "cloudinary";
import ErrorHandler from "../middlewares/errorMiddleware.js";

export const imageUploadReady = () =>
  Boolean(
    process.env.CLOUDINARY_CLIENT_NAME &&
      process.env.CLOUDINARY_CLIENT_API &&
      process.env.CLOUDINARY_CLIENT_SECRET
  );

// Uploads a picture from the request. The service's own error text goes to the log only.
export const uploadImage = async (file, options) => {
  if (!file.mimetype?.startsWith("image/")) throw new ErrorHandler("Choose an image file (JPG or PNG)", 400);
  if (!imageUploadReady()) {
    throw new ErrorHandler("Image upload is not set up on this server. Save without an image.", 503);
  }
  try {
    return await cloudinary.uploader.upload(file.tempFilePath, { timeout: 30000, ...options });
  } catch (error) {
    console.error("❌ Image upload failed:", error.message || error);
    throw new ErrorHandler("The image could not be uploaded. Try again, or save without an image.", 502);
  }
};

// A picture left behind in storage is harmless, so a failure here must not stop the caller
export const deleteImage = async (publicId) => {
  if (!publicId || !imageUploadReady()) return;
  try {
    await cloudinary.uploader.destroy(publicId, { timeout: 15000 });
  } catch (error) {
    console.error(`❌ Could not delete image ${publicId}:`, error.message || error);
  }
};
