import mongoose from "mongoose";
import AppError from "../utils/AppError.js";

// Validate booking request
const validateBooking = (req, res, next) => {
  const { eventId, seats } = req.body || {};

  // Validate event ID
  if (
    typeof eventId !== "string" ||
    !mongoose.isObjectIdOrHexString(eventId)
  ) {
    throw new AppError("Invalid event ID", 400, "INVALID_ID");
  }

  // Seats must be a positive whole number
  if (!Number.isSafeInteger(seats) || seats < 1) {
    throw new AppError(
      "Invalid seat quantity",
      400,
      "VALIDATION_ERROR"
    );
  }

  next();
};

// Validate booking ID
const validateBookingId = (req, res, next) => {
  if (!mongoose.isObjectIdOrHexString(req.params.id)) {
    throw new AppError("Invalid booking ID", 400, "INVALID_ID");
  }

  next();
};

export { validateBooking, validateBookingId };