import express from "express";

import {
  authenticate,
  requireAdmin,
} from "../middleware/auth.middleware.js";

import {
  validateEvent,
  validateEventId,
  validateSearch,
  validateAddSeats,
} from "../validators/event.validator.js";

import {
  createEventController,
  getEventsController,
  searchEventsController,
  getEventByIdController,
  updateEventController,
  deleteEventController,
  addSeatsController,
} from "../controllers/event.controller.js";

import {
  validateBooking,
} from "../validators/booking.validator.js";

import {
  createBookingController,
} from "../controllers/booking.controller.js";

const router = express.Router();

// All event routes require authentication
router.use(authenticate);

// Create event - admin only
router.post(
  "/",
  requireAdmin,
  validateEvent,
  createEventController
);

// Get upcoming events
router.get("/", getEventsController);

// Search must come before /:id
router.get(
  "/search",
  validateSearch,
  searchEventsController
);

// Get event by ID
router.get(
  "/:id",
  validateEventId,
  getEventByIdController
);

// Update event - admin only
router.put(
  "/:id",
  requireAdmin,
  validateEventId,
  validateEvent,
  updateEventController
);

// Delete event - admin only
router.delete(
  "/:id",
  requireAdmin,
  validateEventId,
  deleteEventController
);

// Add seats - admin only
router.post(
  "/:id/add-seats",
  requireAdmin,
  validateEventId,
  validateAddSeats,
  addSeatsController
);

// Book tickets - authenticated user
router.post(
  "/:id/book",
  validateBooking,
  createBookingController
);

export default router;