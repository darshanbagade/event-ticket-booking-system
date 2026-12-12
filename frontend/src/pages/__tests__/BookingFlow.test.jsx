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

import EventsDashboard from '../EventsDashboard';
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

const upcomingEvent = {
  id: 'event-001',
  eventCode: 'EVT001',
  name: 'Tech Conference',
  venue: 'Nagpur Convention Centre',
  category: 'Technology',
  date: `${futureYear}-06-15T10:00:00.000Z`,
  price: 499,
  availableSeats: 10,
};

const soldOutEvent = {
  ...upcomingEvent,
  id: 'event-002',
  eventCode: 'EVT002',
  name: 'Music Festival',
  category: 'Music',
  availableSeats: 0,
};

const pastEvent = {
  ...upcomingEvent,
  id: 'event-003',
  eventCode: 'EVT003',
  name: 'Past Conference',
  date: `${pastYear}-06-15T10:00:00.000Z`,
};

// Create a response matching the backend booking contract.
function createBookingResponse(tickets = 2) {
  return {
    id: 'booking-001',
    eventId: upcomingEvent.id,
    tickets,
    totalPrice: upcomingEvent.price * tickets,
    bookedAt: new Date().toISOString(),
    status: 'confirmed',
  };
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

// Render the real dashboard with routing and auth context.
async function renderDashboard({
  events = [upcomingEvent],
  authenticated = true,
} = {}) {
  if (authenticated) {
    localStorage.setItem('token', testToken);
    localStorage.setItem('user', JSON.stringify(testUser));
  } else {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  }

  mockApiResponse(events);

  const user = userEvent.setup();

  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<EventsDashboard />} />

          <Route
            path="/login"
            element={<h1>Login Page</h1>}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

  await screen.findByText(events[0].name);

  return user;
}

// Locate a specific event card by its event name.
function getEventCard(eventName = upcomingEvent.name) {
  const heading = screen.getByRole('heading', {
    name: eventName,
    exact: true,
    level: 2,
  });

  const card = heading.closest('article');

  expect(card).not.toBeNull();

  return within(card);
}

async function openBookingModal(user) {
  await user.click(
    getEventCard().getByRole('button', {
      name: /^book$/i,
    })
  );

  return within(
    await screen.findByRole('dialog')
  );
}

async function selectTickets(user, modal, tickets) {
  const input = modal.getByRole('spinbutton', {
    name: /^tickets$/i,
  });

  await user.clear(input);

  if (tickets !== '') {
    await user.type(input, String(tickets));
  }

  return input;
}

async function confirmBooking(user, modal) {
  await user.click(
    modal.getByRole('button', {
      name: /^confirm booking$/i,
    })
  );
}

// Verify the exact booking endpoint, headers and request body.
function expectBookingRequest(tickets) {
  expect(fetchMock).toHaveBeenCalledTimes(2);

  const [url, options] = fetchMock.mock.calls[1];

  expect(url).toBe(
    `${API_URL}/events/${upcomingEvent.id}/book`
  );

  expect(options.method).toBe('POST');

  const headers = new Headers(options.headers);

  expect(headers.get('Authorization')).toBe(
    `Bearer ${testToken}`
  );

  expect(headers.get('Content-Type')).toContain(
    'application/json'
  );

  expect(JSON.parse(options.body)).toEqual({
    tickets,
  });
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Booking Modal', () => {
  it('renders a Book button for an upcoming event with available seats', async () => {
    await renderDashboard();

    expect(
      getEventCard().getByRole('button', {
        name: /^book$/i,
      })
    ).toBeEnabled();
  });

  it('opens the booking modal with the event name and default ticket quantity', async () => {
    const user = await renderDashboard();

    const modal = await openBookingModal(user);

    expect(
      modal.getByText(upcomingEvent.name)
    ).toBeInTheDocument();

    expect(
      modal.getByRole('spinbutton', {
        name: /^tickets$/i,
      })
    ).toHaveValue(1);

    expect(
      modal.getByRole('button', {
        name: /^confirm booking$/i,
      })
    ).toBeInTheDocument();

    // Opening the modal must not create a booking.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('displays the total price for the default ticket quantity', async () => {
    const user = await renderDashboard();

    const modal = await openBookingModal(user);

    expect(
      modal.getByText(/total price/i)
    ).toBeInTheDocument();

    expect(
      modal.getAllByText(formatPrice(upcomingEvent.price))
        .length
    ).toBeGreaterThan(0);
  });

  it('updates the total price when ticket quantity changes', async () => {
    const user = await renderDashboard();

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, 3);

    expect(
      modal.getByText(
        formatPrice(upcomingEvent.price * 3)
      )
    ).toBeInTheDocument();

    await selectTickets(user, modal, 2);

    expect(
      modal.getByText(
        formatPrice(upcomingEvent.price * 2)
      )
    ).toBeInTheDocument();

    expect(
      modal.queryByText(
        formatPrice(upcomingEvent.price * 3)
      )
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Booking Quantity Validation', () => {
  it.each([
    ['zero', '0'],
    ['negative', '-1'],
    ['decimal', '1.5'],
    ['empty', ''],
  ])('rejects a %s ticket quantity', async (_, quantity) => {
    const user = await renderDashboard();

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, quantity);

    const submitButton = modal.getByRole('button', {
      name: /^confirm booking$/i,
    });

    await user.click(submitButton);

    // Invalid quantities must never reach the booking API.
    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();

    expect(
      getEventCard().getByText(/\b10 seats\b/i)
    ).toBeInTheDocument();
  });
});

describe('Successful Ticket Booking', () => {
  it('sends the exact booking request with the JWT token and numeric ticket quantity', async () => {
    const user = await renderDashboard();

    mockApiResponse(createBookingResponse(2), 201);

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, 2);

    await confirmBooking(user, modal);

    await waitFor(() => {
      expectBookingRequest(2);
    });

    expect(
      await screen.findByText(/booking confirmed/i)
    ).toBeInTheDocument();
  });

  it('displays booking confirmation after a successful response', async () => {
    const user = await renderDashboard();

    mockApiResponse(createBookingResponse(1), 201);

    const modal = await openBookingModal(user);

    await confirmBooking(user, modal);

    expect(
      await screen.findByText(/booking confirmed/i)
    ).toBeInTheDocument();

    expectBookingRequest(1);
  });

  it('immediately reduces available seats after a successful booking', async () => {
    const user = await renderDashboard();

    expect(
      getEventCard().getByText(/\b10 seats\b/i)
    ).toBeInTheDocument();

    mockApiResponse(createBookingResponse(3), 201);

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, 3);

    await confirmBooking(user, modal);

    await waitFor(() => {
      expect(
        getEventCard().getByText(/\b7 seats\b/i)
      ).toBeInTheDocument();
    });

    expect(
      getEventCard().queryByText(/\b10 seats\b/i)
    ).not.toBeInTheDocument();

    expectBookingRequest(3);
  });

  it('updates only the event that was booked', async () => {
    const anotherEvent = {
      ...upcomingEvent,
      id: 'event-004',
      eventCode: 'EVT004',
      name: 'Sports Championship',
      category: 'Sports',
      availableSeats: 25,
    };

    const user = await renderDashboard({
      events: [upcomingEvent, anotherEvent],
    });

    mockApiResponse(createBookingResponse(2), 201);

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, 2);

    await confirmBooking(user, modal);

    await waitFor(() => {
      expect(
        getEventCard().getByText(/\b8 seats\b/i)
      ).toBeInTheDocument();
    });

    expect(
      getEventCard(anotherEvent.name).getByText(
        /\b25 seats\b/i
      )
    ).toBeInTheDocument();

    expectBookingRequest(2);
  });

  it('disables the Book button when the last available seats are booked', async () => {
    const user = await renderDashboard({
      events: [
        {
          ...upcomingEvent,
          availableSeats: 2,
        },
      ],
    });

    mockApiResponse(createBookingResponse(2), 201);

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, 2);

    await confirmBooking(user, modal);

    await waitFor(() => {
      expect(
        getEventCard().getByText(/\b0 seats\b/i)
      ).toBeInTheDocument();

      expect(
        getEventCard().getByRole('button', {
          name: /^book$/i,
        })
      ).toBeDisabled();
    });

    expectBookingRequest(2);
  });
});

describe('Booking API Errors', () => {
  it('displays the backend error when insufficient seats are available', async () => {
    const user = await renderDashboard();

    // Seats may have been booked by another user.
    mockApiResponse(
      {
        error: {
          code: 'INSUFFICIENT_SEATS',
          message: 'Not enough seats available',
        },
      },
      409
    );

    const modal = await openBookingModal(user);

    await selectTickets(user, modal, 2);

    await confirmBooking(user, modal);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Not enough seats available');

    expect(
      getEventCard().getByText(/\b10 seats\b/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByText(/booking confirmed/i)
    ).not.toBeInTheDocument();

    expectBookingRequest(2);
  });

  it('displays the backend error when the event has already started', async () => {
    const user = await renderDashboard();

    // An event may start between loading and submitting.
    mockApiResponse(
      {
        error: {
          code: 'EVENT_ALREADY_STARTED',
          message: 'Cannot book a past event',
        },
      },
      400
    );

    const modal = await openBookingModal(user);

    await confirmBooking(user, modal);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Cannot book a past event');

    expect(
      getEventCard().getByText(/\b10 seats\b/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByText(/booking confirmed/i)
    ).not.toBeInTheDocument();

    expectBookingRequest(1);
  });
});

describe('Booking Availability Rules', () => {
  it('disables the Book button when an event is sold out', async () => {
    const user = await renderDashboard({
      events: [soldOutEvent],
    });

    const bookButton = getEventCard(
      soldOutEvent.name
    ).getByRole('button', {
      name: /^book$/i,
    });

    expect(bookButton).toBeDisabled();

    await user.click(bookButton);

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('disables the Book button when the event date has passed', async () => {
    const user = await renderDashboard({
      events: [pastEvent],
    });

    const bookButton = getEventCard(
      pastEvent.name
    ).getByRole('button', {
      name: /^book$/i,
    });

    expect(bookButton).toBeDisabled();

    await user.click(bookButton);

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Booking Authentication', () => {
  it('redirects an unauthenticated user to login instead of creating a booking', async () => {
    const user = await renderDashboard({
      authenticated: false,
    });

    await user.click(
      getEventCard().getByRole('button', {
        name: /^book$/i,
      })
    );

    expect(
      await screen.findByRole('heading', {
        name: /^login page$/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    // Only the initial GET request should have been made.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});