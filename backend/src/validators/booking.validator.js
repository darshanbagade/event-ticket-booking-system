import mongoose from "mongoose";
import AppError from "../utils/AppError.js";

// Validate MongoDB ObjectId
const validateId = (id, message) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    throw new AppError(message, 400, "INVALID_ID");
  }
};

// Validate booking request
const validateBooking = (req, res, next) => {
  const { tickets } = req.body || {};

  // Event ID comes from URL
  validateId(req.params.id, "Invalid event ID");

  // Tickets must be a positive whole number
  if (!Number.isSafeInteger(tickets) || tickets < 1) {
    throw new AppError(
      "Tickets must be a positive integer",
      400,
      "VALIDATION_ERROR"
    );
  }

  next();
};

// Validate booking ID
const validateBookingId = (req, res, next) => {
  validateId(req.params.id, "Invalid booking ID");

  next();
};

export { validateBooking, validateBookingId };