import Booking from "../models/Booking.js";
import Event from "../models/Event.js";
import AppError from "../utils/AppError.js";

// Format booking response
const formatBooking = (booking) => {
  return {
    id: booking._id.toString(),
    eventId: booking.event.toString(),
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
  };
};

// Format event details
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

// Find event and check whether it has started
const getActiveEvent = async (eventId) => {
  const event = await Event.findById(eventId);

  if (!event) {
    throw new AppError(
      "Event not found",
      404,
      "EVENT_NOT_FOUND"
    );
  }

  if (event.date <= new Date()) {
    throw new AppError(
      "Event has already started",
      400,
      "EVENT_STARTED"
    );
  }

  return event;
};

// Already cancelled error
const alreadyCancelledError = () => {
  return new AppError(
    "Booking already cancelled",
    409,
    "ALREADY_CANCELLED"
  );
};

// Create a booking
const createBooking = async (userId, eventId, tickets) => {
  // Reserve tickets atomically
  const event = await Event.findOneAndUpdate(
    {
      _id: eventId,
      date: { $gt: new Date() },
      availableSeats: { $gte: tickets },
    },
    {
      $inc: { availableSeats: -tickets },
    },
    { returnDocument: 'after' }
  );

  // Identify why reservation failed
  if (!event) {
    await getActiveEvent(eventId);

    throw new AppError(
      "Not enough seats available",
      409,
      "INSUFFICIENT_SEATS"
    );
  }

  let booking;

  try {
    // Calculate total price
    const totalPrice = Number(
      (event.price * tickets).toFixed(2)
    );

    // Save booking
    booking = await Booking.create({
      user: userId,
      event: eventId,
      tickets,
      totalPrice,
      status: "confirmed",
    });
  } catch (error) {
    // Restore seats if booking creation fails
    await Event.findByIdAndUpdate(eventId, {
      $inc: { availableSeats: tickets },
    });

    throw error;
  }

  return formatBooking(booking);
};

// Get user's bookings with event details
const getMyBookings = async (userId) => {
  const bookings = await Booking.find({
    user: userId,
  })
    .populate("event")
    .sort({ bookedAt: -1 });

  return bookings.map((booking) => ({
    id: booking._id.toString(),
    tickets: booking.tickets,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
    event: booking.event
      ? formatEvent(booking.event)
      : null,
  }));
};

// Find booking and verify ownership
const getOwnedBooking = async (bookingId, userId) => {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new AppError(
      "Booking not found",
      404,
      "BOOKING_NOT_FOUND"
    );
  }

  if (booking.user.toString() !== userId.toString()) {
    throw new AppError(
      "You cannot cancel this booking",
      403,
      "FORBIDDEN"
    );
  }

  return booking;
};

// Cancel a booking
const cancelBooking = async (bookingId, userId) => {
  const booking = await getOwnedBooking(bookingId, userId);

  // Reject repeated cancellation
  if (booking.status === "cancelled") {
    throw alreadyCancelledError();
  }

  // Reject cancellation after event start
  await getActiveEvent(booking.event);

  // Atomically cancel the booking
  const cancelledBooking = await Booking.findOneAndUpdate(
    {
      _id: bookingId,
      user: userId,
      status: "confirmed",
    },
    {
      $set: { status: "cancelled" },
    },
    { returnDocument: 'after' }
  );

  // Prevent concurrent double cancellation
  if (!cancelledBooking) {
    throw alreadyCancelledError();
  }

  try {
    // Restore seats only before event start
    const event = await Event.findOneAndUpdate(
      {
        _id: cancelledBooking.event,
        date: { $gt: new Date() },
      },
      {
        $inc: {
          availableSeats: cancelledBooking.tickets,
        },
      },
      { returnDocument: 'after' }
    );

    // Check why seat restoration failed
    if (!event) {
      await getActiveEvent(cancelledBooking.event);

      throw new AppError(
        "Unable to restore seats",
        409,
        "SEAT_RESTORE_FAILED"
      );
    }
  } catch (error) {
    // Restore booking status if seat restoration fails
    await Booking.findOneAndUpdate(
      {
        _id: bookingId,
        status: "cancelled",
      },
      {
        $set: { status: "confirmed" },
      }
    );

    throw error;
  }

  return formatBooking(cancelledBooking);
};

export { createBooking, getMyBookings, cancelBooking };