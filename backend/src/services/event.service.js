import Event from "../models/Event.js";
import AppError from "../utils/AppError.js";

// Format event response
const formatEvent = (event) => {
  return {
    id: event._id.toString(),
    eventCode: event.eventCode,
    name: event.name,
    venue: event.venue,
    category: event.category,
    date: event.date.toISOString(),
    price: event.price,
    availableSeats: event.availableSeats,
  };
};

// Select only allowed event fields
const getEventData = (data) => {
  return {
    eventCode: data.eventCode,
    name: data.name,
    venue: data.venue,
    category: data.category,
    date: data.date,
    price: data.price,
    availableSeats: data.availableSeats,
  };
};

// Check whether an event exists
const ensureEventExists = (event) => {
  if (!event) {
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  }
};

// Handle duplicate eventCode errors
const handleDuplicateError = (error) => {
  if (error.code === 11000) {
    throw new AppError(
      "Event code already exists",
      409,
      "DUPLICATE_EVENT_CODE"
    );
  }

  throw error;
};

// Escape special regex characters
const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Create a new event
const createEvent = async (data) => {
  try {
    const event = await Event.create(getEventData(data));

    return formatEvent(event);
  } catch (error) {
    handleDuplicateError(error);
  }
};

// Get only upcoming events
const getEvents = async () => {
  const events = await Event.find({
    date: { $gt: new Date() },
  }).sort({ date: 1 });

  return events.map(formatEvent);
};

// Search upcoming events
const searchEvents = async (filters) => {
  const {
    name,
    venue,
    category,
    startDate,
    endDate,
    minPrice,
    maxPrice,
  } = filters;

  // Always exclude past events
  const query = {
    date: { $gt: new Date() },
  };

  // Case-insensitive text filters
  if (name !== undefined) {
    query.name = {
      $regex: escapeRegex(name.trim()),
      $options: "i",
    };
  }

  if (venue !== undefined) {
    query.venue = {
      $regex: escapeRegex(venue.trim()),
      $options: "i",
    };
  }

  if (category !== undefined) {
    query.category = {
      $regex: `^${escapeRegex(category.trim())}$`,
      $options: "i",
    };
  }

  // Date range filters
  if (startDate !== undefined) {
    query.date.$gte = new Date(startDate);
  }

  if (endDate !== undefined) {
    query.date.$lte = new Date(endDate);
  }

  // Price range filters
  if (minPrice !== undefined || maxPrice !== undefined) {
    query.price = {};

    if (minPrice !== undefined) {
      query.price.$gte = Number(minPrice);
    }

    if (maxPrice !== undefined) {
      query.price.$lte = Number(maxPrice);
    }
  }

  const events = await Event.find(query).sort({ date: 1 });

  return events.map(formatEvent);
};

// Get event by ID
const getEventById = async (id) => {
  const event = await Event.findById(id);

  ensureEventExists(event);

  return formatEvent(event);
};

// Update event details
const updateEvent = async (id, data) => {
  try {
    const event = await Event.findByIdAndUpdate(
      id,
      { $set: getEventData(data) },
      {
        returnDocument: 'after',
        runValidators: true,
      }
    );

    ensureEventExists(event);

    return formatEvent(event);
  } catch (error) {
    handleDuplicateError(error);
  }
};

// Delete an event
const deleteEvent = async (id) => {
  const event = await Event.findByIdAndDelete(id);

  ensureEventExists(event);

  return { message: "Event deleted successfully" };
};

// Atomically increase available seats
const addSeats = async (id, seats) => {
  const event = await Event.findOneAndUpdate(
    {
      _id: id,
      availableSeats: {
        $lte: Number.MAX_SAFE_INTEGER - seats,
      },
    },
    {
      $inc: { availableSeats: seats },
    },
    { returnDocument: 'after' }
  );

  if (!event) {
    const existingEvent = await Event.findById(id);

    ensureEventExists(existingEvent);

    throw new AppError(
      "Seat limit exceeded",
      400,
      "VALIDATION_ERROR"
    );
  }

  return formatEvent(event);
};

export {
  createEvent,
  getEvents,
  searchEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  addSeats,
};