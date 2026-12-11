const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('token');

  const headers = new Headers(options.headers);

  headers.set('Content-Type', 'application/json');

  // Attach the token to authenticated requests.
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers,
  });

  // Handle responses without a body.
  if (response.status === 204) {
    return null;
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      data?.error?.message || 'Something went wrong. Please try again.'
    );

    error.code = data?.error?.code;
    error.status = response.status;

    throw error;
  }

  return data;
}