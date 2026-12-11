import express from "express";
import { authenticate } from "../middleware/auth.middleware.js";

import {
  validateBookingId,
} from "../validators/booking.validator.js";

import {
  getMyBookingsController,
  cancelBookingController,
} from "../controllers/booking.controller.js";

const router = express.Router();

// All booking routes require authentication
router.use(authenticate);

// Get personal bookings
router.get("/me", getMyBookingsController);

// Cancel booking
router.post(
  "/:id/cancel",
  validateBookingId,
  cancelBookingController
);

export default router;