import { apiRequest } from './client';

export function bookEventTickets(eventId, tickets) {
  return apiRequest(`/events/${eventId}/book`, {
    method: 'POST',
    body: JSON.stringify({ tickets }),
  });
}