import {
  createBooking,
  getMyBookings,
  cancelBooking,
} from "../services/booking.service.js";

// Create booking
const createBookingController = async (req, res, next) => {
  try {
    const booking = await createBooking(
      req.user.userId,
      req.params.id,
      req.body.tickets
    );

    return res.status(201).json(booking);
  } catch (error) {
    next(error);
  }
};

// Get user's bookings
const getMyBookingsController = async (req, res, next) => {
  try {
    const bookings = await getMyBookings(req.user.userId);

    return res.status(200).json(bookings);
  } catch (error) {
    next(error);
  }
};

// Cancel booking
const cancelBookingController = async (req, res, next) => {
  try {
    const booking = await cancelBooking(
      req.params.id,
      req.user.userId
    );

    return res.status(200).json(booking);
  } catch (error) {
    next(error);
  }
};

export {
  createBookingController,
  getMyBookingsController,
  cancelBookingController,
};