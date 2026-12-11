import {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
} from "../services/event.service.js";

// Create event
const createEventController = async (req, res, next) => {
  try {
    const event = await createEvent(req.body);
    return res.status(201).json(event);
  } catch (error) {
    next(error);
  }
};

// Get all events
const getEventsController = async (req, res, next) => {
  try {
    const events = await getEvents();
    return res.status(200).json(events);
  } catch (error) {
    next(error);
  }
};

// Get event by ID
const getEventByIdController = async (req, res, next) => {
  try {
    const event = await getEventById(req.params.id);
    return res.status(200).json(event);
  } catch (error) {
    next(error);
  }
};

// Update event
const updateEventController = async (req, res, next) => {
  try {
    const event = await updateEvent(req.params.id, req.body);
    return res.status(200).json(event);
  } catch (error) {
    next(error);
  }
};

// Delete event
const deleteEventController = async (req, res, next) => {
  try {
    const result = await deleteEvent(req.params.id);
    return res.status(200).json(result);
  } catch (error) {
    next(error);
  }
};

export {
  createEventController,
  getEventsController,
  getEventByIdController,
  updateEventController,
  deleteEventController,
};