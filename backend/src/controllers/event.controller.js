import {
  createEvent,
  getEvents,
  getEventById,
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

export {
  createEventController,
  getEventsController,
  getEventByIdController,
};