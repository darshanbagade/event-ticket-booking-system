import Event from "../models/Event.js";
import AppError from "../utils/AppError.js";

// Format event response consistently
const formatEvent = (event) => {
  return {
    id: event._id.toString(),
    title: event.title,
    description: event.description,
    date: event.date.toISOString(),
    location: event.location,
    totalSeats: event.totalSeats,
    availableSeats: event.availableSeats,
    price: event.price,
  };
};

// Create a new event
const createEvent = async ({
  title,
  description,
  date,
  location,
  totalSeats,
  price,
}) => {
  const event = await Event.create({
    title,
    description,
    date,
    location,
    totalSeats,
    availableSeats: totalSeats,
    price,
  });

  return formatEvent(event);
};

// Get all upcoming events
const getEvents = async () => {
  const events = await Event.find({
    date: { $gt: new Date() },
  }).sort({ date: 1 });

  return events.map(formatEvent);
};

// Get a single event by ID
const getEventById = async (id) => {
  const event = await Event.findById(id);

  if (!event) {
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  }

  return formatEvent(event);
};

// Update only the provided fields
const updateEvent = async (id, updates) => {
  const event = await Event.findByIdAndUpdate(
    id,
    { $set: updates },
    {
      new: true,
      runValidators: true,
    }
  );

  if (!event) {
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  }

  return formatEvent(event);
};

// Delete an event by ID
const deleteEvent = async (id) => {
  const event = await Event.findByIdAndDelete(id);

  if (!event) {
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  }

  return { message: "Event deleted successfully" };
};

export {
  createEvent,
  getEvents,
  getEventById,
  updateEvent,
  deleteEvent,
};