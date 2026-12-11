import express from "express";
import { authenticate } from "../middleware/auth.middleware.js";

import {
  validateBooking,
  validateBookingId,
} from "../validators/booking.validator.js";

import {
  createBookingController,
  getMyBookingsController,
  cancelBookingController,
} from "../controllers/booking.controller.js";

const router = express.Router();

// All booking routes require authentication
router.use(authenticate);

// Create booking
router.post("/", validateBooking, createBookingController);

// Get personal bookings
router.get("/me", getMyBookingsController);

// Cancel booking
router.delete(
  "/:id",
  validateBookingId,
  cancelBookingController
);

export default router;