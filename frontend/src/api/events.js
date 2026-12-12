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

  // Include only supported, non-empty filters.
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