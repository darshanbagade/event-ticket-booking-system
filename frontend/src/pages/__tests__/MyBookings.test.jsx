import {
  describe,
  it,
  expect,
  vi,
  beforeEach,
  afterEach,
} from 'vitest';

import {
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import MyBookings from '../MyBookings';
import { AuthProvider } from '../../context/AuthContext';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const fetchMock = vi.fn();

const testToken = 'test-jwt-token';

const testUser = {
  id: 'user-123',
  name: 'Test User',
  email: 'test@example.com',
  role: 'user',
};

const futureYear = new Date().getFullYear() + 1;
const pastYear = new Date().getFullYear() - 1;

const confirmedBooking = {
  id: 'booking-001',
  tickets: 2,
  totalPrice: 998,
  bookedAt: `${pastYear}-11-10T09:00:00.000Z`,
  status: 'confirmed',
  event: {
    id: 'event-001',
    eventCode: 'EVT001',
    name: 'Tech Conference',
    venue: 'Nagpur Convention Centre',
    category: 'Technology',
    date: `${futureYear}-06-15T10:00:00.000Z`,
    price: 499,
    availableSeats: 8,
  },
};

const cancelledBooking = {
  id: 'booking-002',
  tickets: 3,
  totalPrice: 2997,
  bookedAt: `${pastYear}-11-12T09:00:00.000Z`,
  status: 'cancelled',
  event: {
    id: 'event-002',
    eventCode: 'EVT002',
    name: 'Music Festival',
    venue: 'Pune Arena',
    category: 'Music',
    date: `${futureYear}-07-20T12:00:00.000Z`,
    price: 999,
    availableSeats: 50,
  },
};

const pastBooking = {
  id: 'booking-003',
  tickets: 1,
  totalPrice: 799,
  bookedAt: `${pastYear}-05-10T09:00:00.000Z`,
  status: 'confirmed',
  event: {
    id: 'event-003',
    eventCode: 'EVT003',
    name: 'Sports Championship',
    venue: 'Mumbai Stadium',
    category: 'Sports',
    date: `${pastYear}-06-15T10:00:00.000Z`,
    price: 799,
    availableSeats: 20,
  },
};

function formatDate(date) {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatPrice(price) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(price);
}

// Mock backend JSON responses.
function mockApiResponse(body, status = 200) {
  fetchMock.mockResolvedValueOnce(
    new Response(JSON.stringify(body), {
      status,
      headers: {
        'Content-Type': 'application/json',
      },
    })
  );
}

// Render the real page with authentication and routing.
function renderMyBookings({ authenticated = true } = {}) {
  if (authenticated) {
    localStorage.setItem('token', testToken);
    localStorage.setItem('user', JSON.stringify(testUser));
  }

  const user = userEvent.setup();

  render(
    <MemoryRouter initialEntries={['/my-bookings']}>
      <AuthProvider>
        <Routes>
          <Route
            path="/my-bookings"
            element={<MyBookings />}
          />

          <Route
            path="/login"
            element={<h1>Login Page</h1>}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

  return user;
}

// Wait until the initial bookings request completes.
async function renderLoadedBookings(
  bookings = [confirmedBooking]
) {
  mockApiResponse(bookings);

  const user = renderMyBookings();

  await screen.findByRole('heading', {
    name: bookings[0].event.name,
    level: 2,
    exact: true,
  });

  return user;
}

// Scope assertions to a specific booking card.
function getBookingCard(
  eventName = confirmedBooking.event.name
) {
  const heading = screen.getByRole('heading', {
    name: eventName,
    level: 2,
    exact: true,
  });

  const card = heading.closest('article');

  expect(card).not.toBeNull();

  return within(card);
}

function expectBookingsRequest() {
  const [url, options] = fetchMock.mock.calls[0];

  expect(url).toBe(`${API_URL}/bookings/me`);
  expect(options.method || 'GET').toBe('GET');

  const headers = new Headers(options.headers);

  expect(headers.get('Authorization')).toBe(
    `Bearer ${testToken}`
  );
}

function expectCancelRequest(bookingId) {
  expect(fetchMock).toHaveBeenCalledTimes(2);

  const [url, options] = fetchMock.mock.calls[1];

  expect(url).toBe(
    `${API_URL}/bookings/${bookingId}/cancel`
  );

  expect(options.method).toBe('POST');

  const headers = new Headers(options.headers);

  expect(headers.get('Authorization')).toBe(
    `Bearer ${testToken}`
  );
}

async function clickCancel(
  user,
  eventName = confirmedBooking.event.name
) {
  await user.click(
    getBookingCard(eventName).getByRole('button', {
      name: /^cancel$/i,
    })
  );
}

// A cancelled or expired booking must not be cancellable.
function expectCancelUnavailable(card) {
  const cancelButton = card.queryByRole('button', {
    name: /^cancel$/i,
  });

  if (cancelButton) {
    expect(cancelButton).toBeDisabled();
  } else {
    expect(cancelButton).not.toBeInTheDocument();
  }
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('My Bookings Authentication', () => {
  it('redirects an unauthenticated user to login without fetching bookings', async () => {
    renderMyBookings({
      authenticated: false,
    });

    expect(
      await screen.findByRole('heading', {
        name: /^login page$/i,
      })
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('My Bookings Page', () => {
  it('fetches the current user bookings with the JWT token', async () => {
    await renderLoadedBookings();

    expect(
      screen.getByRole('heading', {
        name: /^my bookings$/i,
        level: 1,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectBookingsRequest();
  });

  it('renders event details for each booking', async () => {
    const bookings = [
      confirmedBooking,
      cancelledBooking,
    ];

    await renderLoadedBookings(bookings);

    for (const booking of bookings) {
      const card = getBookingCard(booking.event.name);

      expect(
        card.getByText(booking.event.eventCode)
      ).toBeInTheDocument();

      expect(
        card.getByRole('heading', {
          name: booking.event.name,
          level: 2,
        })
      ).toBeInTheDocument();

      expect(
        card.getByText(booking.event.venue)
      ).toBeInTheDocument();

      expect(
        card.getByText(booking.event.category)
      ).toBeInTheDocument();

      expect(
        card.getByText(
          formatDate(booking.event.date),
          { exact: false }
        )
      ).toBeInTheDocument();
    }
  });

  it('renders ticket quantity, total price and booking date', async () => {
    const bookings = [
      confirmedBooking,
      cancelledBooking,
    ];

    await renderLoadedBookings(bookings);

    for (const booking of bookings) {
      const card = getBookingCard(booking.event.name);

      expect(
        card.getByText(
          new RegExp(`\\b${booking.tickets}\\s+tickets?\\b`, 'i')
        )
      ).toBeInTheDocument();

      expect(
        card.getByText(formatPrice(booking.totalPrice))
      ).toBeInTheDocument();

      expect(
        card.getByText(
          formatDate(booking.bookedAt),
          { exact: false }
        )
      ).toBeInTheDocument();
    }
  });

  it('displays confirmed and cancelled booking statuses', async () => {
    await renderLoadedBookings([
      confirmedBooking,
      cancelledBooking,
    ]);

    expect(
      getBookingCard(
        confirmedBooking.event.name
      ).getByText(/^confirmed$/i)
    ).toBeInTheDocument();

    expect(
      getBookingCard(
        cancelledBooking.event.name
      ).getByText(/^cancelled$/i)
    ).toBeInTheDocument();
  });

  it('shows an empty state when the user has no bookings', async () => {
    mockApiResponse([]);

    renderMyBookings();

    expect(
      await screen.findByText(/no bookings/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('article')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectBookingsRequest();
  });

  it('displays the backend error when loading bookings fails', async () => {
    mockApiResponse(
      {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Unable to load your bookings',
        },
      },
      500
    );

    renderMyBookings();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Unable to load your bookings');

    expect(
      screen.queryByRole('article')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectBookingsRequest();
  });
});

describe('Booking Cancellation Rules', () => {
  it('shows an enabled Cancel button for a confirmed upcoming booking', async () => {
    await renderLoadedBookings();

    expect(
      getBookingCard().getByRole('button', {
        name: /^cancel$/i,
      })
    ).toBeEnabled();
  });

  it('does not allow cancellation of an already cancelled booking', async () => {
    const user = await renderLoadedBookings([
      cancelledBooking,
    ]);

    const card = getBookingCard(
      cancelledBooking.event.name
    );

    expectCancelUnavailable(card);

    const cancelButton = card.queryByRole('button', {
      name: /^cancel$/i,
    });

    if (cancelButton) {
      await user.click(cancelButton);
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not allow cancellation after the event has started', async () => {
    const user = await renderLoadedBookings([
      pastBooking,
    ]);

    const card = getBookingCard(pastBooking.event.name);

    expect(
      card.getByText(/^confirmed$/i)
    ).toBeInTheDocument();

    expectCancelUnavailable(card);

    const cancelButton = card.queryByRole('button', {
      name: /^cancel$/i,
    });

    if (cancelButton) {
      await user.click(cancelButton);
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Successful Booking Cancellation', () => {
  it('sends the cancellation request to the correct endpoint with the JWT token', async () => {
    const user = await renderLoadedBookings();

    mockApiResponse({
      ...confirmedBooking,
      status: 'cancelled',
    });

    await clickCancel(user);

    await waitFor(() => {
      expectCancelRequest(confirmedBooking.id);
    });
  });

  it('updates the booking status to cancelled after a successful response', async () => {
    const user = await renderLoadedBookings();

    mockApiResponse({
      ...confirmedBooking,
      status: 'cancelled',
    });

    await clickCancel(user);

    await waitFor(() => {
      expect(
        getBookingCard().getByText(/^cancelled$/i)
      ).toBeInTheDocument();
    });

    expect(
      getBookingCard().queryByText(/^confirmed$/i)
    ).not.toBeInTheDocument();

    expectCancelRequest(confirmedBooking.id);
  });

  it('removes or disables the Cancel button after successful cancellation', async () => {
    const user = await renderLoadedBookings();

    mockApiResponse({
      ...confirmedBooking,
      status: 'cancelled',
    });

    await clickCancel(user);

    await waitFor(() => {
      const card = getBookingCard();

      expect(
        card.getByText(/^cancelled$/i)
      ).toBeInTheDocument();

      expectCancelUnavailable(card);
    });

    expectCancelRequest(confirmedBooking.id);
  });

  it('updates only the booking that was cancelled', async () => {
    const anotherBooking = {
      ...confirmedBooking,
      id: 'booking-004',
      tickets: 1,
      totalPrice: 999,
      event: {
        ...cancelledBooking.event,
        availableSeats: 49,
      },
    };

    const user = await renderLoadedBookings([
      confirmedBooking,
      anotherBooking,
    ]);

    mockApiResponse({
      ...confirmedBooking,
      status: 'cancelled',
    });

    await clickCancel(user);

    await waitFor(() => {
      expect(
        getBookingCard().getByText(/^cancelled$/i)
      ).toBeInTheDocument();
    });

    const otherCard = getBookingCard(
      anotherBooking.event.name
    );

    expect(
      otherCard.getByText(/^confirmed$/i)
    ).toBeInTheDocument();

    expect(
      otherCard.getByRole('button', {
        name: /^cancel$/i,
      })
    ).toBeEnabled();

    expectCancelRequest(confirmedBooking.id);
  });
});

describe('Booking Cancellation Errors', () => {
  it('displays the backend error without changing the booking status', async () => {
    const user = await renderLoadedBookings();

    mockApiResponse(
      {
        error: {
          code: 'EVENT_ALREADY_STARTED',
          message: 'Cannot cancel a booking after the event has started',
        },
      },
      400
    );

    await clickCancel(user);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Cannot cancel a booking after the event has started'
    );

    expect(
      getBookingCard().getByText(/^confirmed$/i)
    ).toBeInTheDocument();

    expect(
      getBookingCard().queryByText(/^cancelled$/i)
    ).not.toBeInTheDocument();

    expectCancelRequest(confirmedBooking.id);
  });

  it('allows the user to retry after a failed cancellation request', async () => {
    const user = await renderLoadedBookings();

    mockApiResponse(
      {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Unable to cancel your booking',
        },
      },
      500
    );

    await clickCancel(user);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Unable to cancel your booking');

    expect(
      getBookingCard().getByRole('button', {
        name: /^cancel$/i,
      })
    ).toBeEnabled();

    // Retry with a successful backend response.
    mockApiResponse({
      ...confirmedBooking,
      status: 'cancelled',
    });

    await clickCancel(user);

    await waitFor(() => {
      expect(
        getBookingCard().getByText(/^cancelled$/i)
      ).toBeInTheDocument();
    });

    expect(
      screen.queryByText('Unable to cancel your booking')
    ).not.toBeInTheDocument();

    expectCancelUnavailable(getBookingCard());

    expect(fetchMock).toHaveBeenCalledTimes(3);

    const [url, options] = fetchMock.mock.calls[2];

    expect(url).toBe(
      `${API_URL}/bookings/${confirmedBooking.id}/cancel`
    );

    expect(options.method).toBe('POST');

    expect(
      new Headers(options.headers).get('Authorization')
    ).toBe(`Bearer ${testToken}`);
  });
});