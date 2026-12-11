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

  // Validate total seats
  if (!Number.isSafeInteger(totalSeats) || totalSeats < 1) {
    throw new AppError("Invalid total seats", 400, "VALIDATION_ERROR");
  }

  // Validate price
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

// Validate only the fields provided for update
const validateUpdateEvent = (req, res, next) => {
  const body = req.body || {};

  // Reject empty request body
  if (Object.keys(body).length === 0) {
    throw new AppError("Update body is empty", 400, "VALIDATION_ERROR");
  }

  const allowedFields = [
    "title",
    "description",
    "date",
    "location",
    "price",
  ];

  // Prevent unknown fields and direct seat modifications
  for (const field of Object.keys(body)) {
    if (!allowedFields.includes(field)) {
      throw new AppError(
        `Cannot update ${field}`,
        400,
        "VALIDATION_ERROR"
      );
    }
  }

  // Validate text fields if provided
  for (const field of ["title", "description", "location"]) {
    if (
      field in body &&
      (typeof body[field] !== "string" || !body[field].trim())
    ) {
      throw new AppError(`Invalid ${field}`, 400, "VALIDATION_ERROR");
    }
  }

  // Validate date if provided
  if (
    "date" in body &&
    (typeof body.date !== "string" || Number.isNaN(Date.parse(body.date)))
  ) {
    throw new AppError("Invalid event date", 400, "VALIDATION_ERROR");
  }

  // Validate price if provided
  if (
    "price" in body &&
    (
      typeof body.price !== "number" ||
      !Number.isFinite(body.price) ||
      body.price < 0 ||
      Number(body.price.toFixed(2)) !== body.price
    )
  ) {
    throw new AppError("Invalid price", 400, "VALIDATION_ERROR");
  }

  next();
};

export { validateEvent, validateEventId, validateUpdateEvent };