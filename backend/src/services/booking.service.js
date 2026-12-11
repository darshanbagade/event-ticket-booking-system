import Booking from "../models/Booking.js";
import Event from "../models/Event.js";
import AppError from "../utils/AppError.js";

// Format booking response
const formatBooking = (booking) => {
  return {
    id: booking._id.toString(),
    userId: booking.user.toString(),
    eventId: booking.event.toString(),
    seats: booking.seats,
    totalPrice: booking.totalPrice,
    bookedAt: booking.bookedAt.toISOString(),
    status: booking.status,
  };
};

// Find event and check whether it has started
const getActiveEvent = async (eventId) => {
  const event = await Event.findById(eventId);

  if (!event) {
    throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
  }

  if (event.date <= new Date()) {
    throw new AppError("Event has started", 409, "EVENT_STARTED");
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
const createBooking = async (userId, { eventId, seats }) => {
  // Reserve seats atomically
  const event = await Event.findOneAndUpdate(
    {
      _id: eventId,
      date: { $gt: new Date() },
      availableSeats: { $gte: seats },
    },
    {
      $inc: { availableSeats: -seats },
    },
    { new: true }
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
    const totalPrice = Number((event.price * seats).toFixed(2));

    // Save booking
    booking = await Booking.create({
      user: userId,
      event: eventId,
      seats,
      totalPrice,
      status: "confirmed",
    });
  } catch (error) {
    // Rollback reserved seats
    await Event.findByIdAndUpdate(eventId, {
      $inc: { availableSeats: seats },
    });

    throw error;
  }

  return formatBooking(booking);
};

// Get user's bookings
const getMyBookings = async (userId) => {
  const bookings = await Booking.find({
    user: userId,
  }).sort({ bookedAt: -1 });

  return bookings.map(formatBooking);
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
    { new: true }
  );

  // Prevent concurrent double cancellation
  if (!cancelledBooking) {
    throw alreadyCancelledError();
  }

  try {
    // Restore seats before the event starts
    const event = await Event.findOneAndUpdate(
      {
        _id: cancelledBooking.event,
        date: { $gt: new Date() },
      },
      {
        $inc: { availableSeats: cancelledBooking.seats },
      },
      { new: true }
    );

    // Identify why seat restoration failed
    if (!event) {
      await getActiveEvent(cancelledBooking.event);

      throw new AppError(
        "Unable to restore seats",
        409,
        "SEAT_RESTORE_FAILED"
      );
    }
  } catch (error) {
    // Rollback booking status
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