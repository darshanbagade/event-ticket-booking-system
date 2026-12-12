import mongoose from "mongoose";
import AppError from "../utils/AppError.js";

// Throw a validation error
const validationError = (message) => {
  throw new AppError(message, 400, "VALIDATION_ERROR");
};

// Check non-empty strings
const isValidString = (value) => {
  return typeof value === "string" && value.trim().length > 0;
};

// Check valid dates
const isValidDate = (value) => {
  return typeof value === "string" &&
    !Number.isNaN(Date.parse(value));
};

// Check valid prices
const isValidPrice = (value) => {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    Number(value.toFixed(2)) === value
  );
};

// Validate event creation and update
const validateEvent = (req, res, next) => {
  const {
    eventCode,
    name,
    venue,
    category,
    date,
    price,
    availableSeats,
  } = req.body || {};

  // Validate required text fields
  if (!isValidString(eventCode)) {
    validationError("Invalid event code");
  }

  if (!isValidString(name)) {
    validationError("Invalid event name");
  }

  if (!isValidString(venue)) {
    validationError("Invalid venue");
  }

  if (!isValidString(category)) {
    validationError("Invalid category");
  }

  // Validate date
  if (!isValidDate(date)) {
    validationError("Invalid event date");
  }

  // Reject past and current event dates
  if (Date.parse(date) <= Date.now()) {
    validationError("Event date must be in the future");
  }

  // Validate price
  if (!isValidPrice(price)) {
    validationError("Invalid price");
  }

  // Validate available seats
  if (
    !Number.isSafeInteger(availableSeats) ||
    availableSeats < 0
  ) {
    validationError("Invalid available seats");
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

// Validate search filters
const validateSearch = (req, res, next) => {
  const {
    name,
    venue,
    category,
    startDate,
    endDate,
    minPrice,
    maxPrice,
  } = req.query;

  // Validate optional text filters
  for (const value of [name, venue, category]) {
    if (value !== undefined && !isValidString(value)) {
      validationError("Invalid search filter");
    }
  }

  // Validate date filters
  if (startDate !== undefined && !isValidDate(startDate)) {
    validationError("Invalid start date");
  }

  if (endDate !== undefined && !isValidDate(endDate)) {
    validationError("Invalid end date");
  }

  // Validate date range
  if (
    startDate !== undefined &&
    endDate !== undefined &&
    new Date(startDate) > new Date(endDate)
  ) {
    validationError("Invalid date range");
  }

  // Query parameters arrive as strings
  for (const value of [minPrice, maxPrice]) {
    if (
      value !== undefined &&
      (!isValidString(value) || !isValidPrice(Number(value)))
    ) {
      validationError("Invalid price filter");
    }
  }

  // Validate price range
  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    Number(minPrice) > Number(maxPrice)
  ) {
    validationError("Invalid price range");
  }

  next();
};

// Validate additional seats
const validateAddSeats = (req, res, next) => {
  const { seats } = req.body || {};

  if (!Number.isSafeInteger(seats) || seats <= 0) {
    validationError("Seats must be a positive integer");
  }

  next();
};

export {
  validateEvent,
  validateEventId,
  validateSearch,
  validateAddSeats,
};