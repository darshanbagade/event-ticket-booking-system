import express from "express";
import {
  authenticate,
  requireAdmin,
} from "../middleware/auth.middleware.js";

import {
  validateEvent,
  validateEventId,
} from "../validators/event.validator.js";

import {
  createEventController,
  getEventsController,
  getEventByIdController,
} from "../controllers/event.controller.js";

const router = express.Router();

// Admin-only route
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

export default router;