import Booking from "../models/Booking.js";
import Event from "../models/Event.js";
import AppError from "../utils/AppError.js";

// Format booking response consistently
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

// Create a booking
const createBooking = async (userId, { eventId, seats }) => {
  // Atomically reserve seats to prevent overbooking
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

  // Find why the reservation failed
  if (!event) {
    const existingEvent = await Event.findById(eventId);

    if (!existingEvent) {
      throw new AppError("Event not found", 404, "EVENT_NOT_FOUND");
    }

    if (existingEvent.date <= new Date()) {
      throw new AppError("Event has started", 409, "EVENT_STARTED");
    }

    throw new AppError(
      "Not enough seats available",
      409,
      "INSUFFICIENT_SEATS"
    );
  }

  let booking;

  try {
    // Calculate price using the event's price at booking time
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
    // Restore reserved seats if booking creation fails
    await Event.findByIdAndUpdate(eventId, {
      $inc: { availableSeats: seats },
    });

    throw error;
  }

  return formatBooking(booking);
};

// Get only the logged-in user's bookings
const getMyBookings = async (userId) => {
  const bookings = await Booking.find({
    user: userId,
  }).sort({ bookedAt: -1 });

  return bookings.map(formatBooking);
};

// Cancel a booking
const cancelBooking = async (bookingId, userId) => {
  const booking = await Booking.findById(bookingId);

  if (!booking) {
    throw new AppError("Booking not found", 404, "BOOKING_NOT_FOUND");
  }

  // Only the booking owner can cancel
  if (booking.user.toString() !== userId.toString()) {
    throw new AppError(
      "You cannot cancel this booking",
      403,
      "FORBIDDEN"
    );
  }

  // Prevent repeated cancellation
  if (booking.status === "cancelled") {
    throw new AppError(
      "Booking already cancelled",
      409,
      "ALREADY_CANCELLED"
    );
  }

  // Atomically change status to prevent double cancellation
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

  if (!cancelledBooking) {
    throw new AppError(
      "Booking already cancelled",
      409,
      "ALREADY_CANCELLED"
    );
  }

  try {
    // Restore seats only if the event has not started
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

    if (!event) {
      const existingEvent = await Event.findById(
        cancelledBooking.event
      );

      if (!existingEvent) {
        throw new AppError(
          "Event not found",
          404,
          "EVENT_NOT_FOUND"
        );
      }

      throw new AppError(
        "Event has started",
        409,
        "EVENT_STARTED"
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