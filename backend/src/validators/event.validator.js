import mongoose from "mongoose";
import AppError from "../utils/AppError.js";

const validateEvent = (req, res, next) => {
  const {
    title,
    description,
    date,
    location,
    totalSeats,
    price,
  } = req.body || {};

  // Validate required text fields
  if (typeof title !== "string" || !title.trim()) {
    throw new AppError("Title is required", 400, "VALIDATION_ERROR");
  }

  if (typeof description !== "string" || !description.trim()) {
    throw new AppError("Description is required", 400, "VALIDATION_ERROR");
  }

  if (typeof location !== "string" || !location.trim()) {
    throw new AppError("Location is required", 400, "VALIDATION_ERROR");
  }

  // Validate event date
  if (typeof date !== "string" || Number.isNaN(Date.parse(date))) {
    throw new AppError("Invalid event date", 400, "VALIDATION_ERROR");
  }

  // Seats must be a positive whole number
  if (!Number.isSafeInteger(totalSeats) || totalSeats < 1) {
    throw new AppError("Invalid total seats", 400, "VALIDATION_ERROR");
  }

  // Price must be non-negative with maximum 2 decimal places
  if (
    typeof price !== "number" ||
    !Number.isFinite(price) ||
    price < 0 ||
    Number(price.toFixed(2)) !== price
  ) {
    throw new AppError("Invalid price", 400, "VALIDATION_ERROR");
  }

  next();
};

// Validate MongoDB ObjectId
const validateEventId = (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    throw new AppError("Invalid event ID", 400, "INVALID_ID");
  }

  next();
};

export { validateEvent, validateEventId };