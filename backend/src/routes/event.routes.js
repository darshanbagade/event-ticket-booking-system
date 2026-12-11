import express from "express";

import {
  authenticate,
  requireAdmin,
} from "../middleware/auth.middleware.js";

import {
  validateEvent,
  validateEventId,
  validateUpdateEvent,
} from "../validators/event.validator.js";

import {
  createEventController,
  getEventsController,
  getEventByIdController,
  updateEventController,
  deleteEventController,
} from "../controllers/event.controller.js";

const router = express.Router();

// Create event - admin only
router.post(
  "/",
  authenticate,
  requireAdmin,
  validateEvent,
  createEventController
);

// Public routes
router.get("/", getEventsController);
router.get("/:id", validateEventId, getEventByIdController);

// Update event - admin only
router.patch(
  "/:id",
  authenticate,
  requireAdmin,
  validateEventId,
  validateUpdateEvent,
  updateEventController
);

// Delete event - admin only
router.delete(
  "/:id",
  authenticate,
  requireAdmin,
  validateEventId,
  deleteEventController
);

export default router;