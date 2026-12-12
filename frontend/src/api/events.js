import { apiRequest } from './client';

const filterKeys = [
  'name',
  'venue',
  'category',
  'startDate',
  'endDate',
  'minPrice',
  'maxPrice',
];

export function getUpcomingEvents() {
  return apiRequest('/events', {
    method: 'GET',
  });
}

export function searchEvents(filters = {}) {
  const params = new URLSearchParams();

  for (const key of filterKeys) {
    const value = filters[key];

    if (value !== undefined && value !== null) {
      const normalizedValue = String(value).trim();

      if (normalizedValue !== '') {
        params.set(key, normalizedValue);
      }
    }
  }

  const query = params.toString();

  const endpoint = query
    ? `/events/search?${query}`
    : '/events/search';

  return apiRequest(endpoint, {
    method: 'GET',
  });
}

// Admin event operations.

export function createEvent(eventData) {
  return apiRequest('/events', {
    method: 'POST',
    body: JSON.stringify(eventData),
  });
}

export function updateEvent(eventId, eventData) {
  return apiRequest(`/events/${eventId}`, {
    method: 'PUT',
    body: JSON.stringify(eventData),
  });
}

export function deleteEvent(eventId) {
  return apiRequest(`/events/${eventId}`, {
    method: 'DELETE',
  });
}

export function addEventSeats(eventId, seats) {
  return apiRequest(`/events/${eventId}/add-seats`, {
    method: 'POST',
    body: JSON.stringify({ seats }),
  });
}