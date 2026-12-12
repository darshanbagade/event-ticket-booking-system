import { apiRequest } from './client';

export function bookEventTickets(eventId, tickets) {
  return apiRequest(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
}

export function getMyBookings() {
  return apiRequest('/bookings/me', {
    method: 'GET',
  });
}

export function cancelBooking(bookingId) {
  return apiRequest(`/bookings/${bookingId}/cancel`, {
    method: 'POST',
  });
}