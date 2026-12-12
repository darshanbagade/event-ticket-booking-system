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
  waitFor,
} from '@testing-library/react';

import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import EventsDashboard from '../EventsDashboard';
import { AuthProvider } from '../../context/AuthContext';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const fetchMock = vi.fn();

const testUser = {
  id: 'user-123',
  name: 'Test User',
  email: 'test@example.com',
  role: 'user',
};

const testToken = 'test-jwt-token';

// Keep event dates in the future so tests do not expire.
const futureYear = new Date().getFullYear() + 1;

const events = [
  {
    id: 'event-001',
    eventCode: 'EVT001',
    name: 'Tech Conference',
    venue: 'Nagpur Convention Centre',
    category: 'Technology',
    date: `${futureYear}-06-15T10:00:00.000Z`,
    price: 499,
    availableSeats: 120,
  },
  {
    id: 'event-002',
    eventCode: 'EVT002',
    name: 'Music Festival',
    venue: 'Pune Arena',
    category: 'Music',
    date: `${futureYear}-07-20T12:00:00.000Z`,
    price: 999,
    availableSeats: 50,
  },
];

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

// Render the dashboard with an authenticated session.
function renderDashboard() {
  const user = userEvent.setup();

  render(
    <MemoryRouter initialEntries={['/']}>
      <AuthProvider>
        <EventsDashboard />
      </AuthProvider>
    </MemoryRouter>
  );

  return user;
}

// Verify the request method, endpoint, query params and token.
function expectGetRequest(callIndex, endpoint, params = {}) {
  const [requestUrl, options] = fetchMock.mock.calls[callIndex];

  const url = new URL(requestUrl);

  expect(`${url.origin}${url.pathname}`).toBe(
    `${API_URL}${endpoint}`
  );

  expect(options.method || 'GET').toBe('GET');

  // Ignore query parameter ordering, but reject extra parameters.
  expect([...url.searchParams.entries()].sort()).toEqual(
    Object.entries(params).sort()
  );

  const headers = new Headers(options.headers);

  expect(headers.get('Authorization')).toBe(
    `Bearer ${testToken}`
  );
}

// Wait for the initial dashboard request to complete.
async function renderLoadedDashboard() {
  mockApiResponse(events);

  const user = renderDashboard();

  await screen.findByText('Tech Conference');

  return user;
}

async function clickSearch(user) {
  await user.click(
    screen.getByRole('button', { name: /^search$/i })
  );
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  localStorage.setItem('token', testToken);
  localStorage.setItem('user', JSON.stringify(testUser));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Upcoming Events Dashboard', () => {
  it('fetches upcoming events and renders their details', async () => {
    mockApiResponse(events);

    renderDashboard();

    expect(
      screen.getByRole('heading', {
        name: /upcoming events/i,
      })
    ).toBeInTheDocument();

    expect(
      await screen.findByText('Tech Conference')
    ).toBeInTheDocument();

    expect(
      screen.getByText('Music Festival')
    ).toBeInTheDocument();

    for (const event of events) {
      expect(
        screen.getByText(event.eventCode)
      ).toBeInTheDocument();

      expect(
        screen.getByText(event.name)
      ).toBeInTheDocument();

      expect(
        screen.getByText(event.venue)
      ).toBeInTheDocument();

      expect(
        screen.getAllByText(event.category).length
      ).toBeGreaterThan(0);

      const formattedDate = new Date(event.date).toLocaleDateString(
        'en-IN',
        {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }
      );

      expect(
        screen.getByText(formattedDate, { exact: false })
      ).toBeInTheDocument();

      const formattedPrice = new Intl.NumberFormat('en-IN', {
        style: 'currency',
        currency: 'INR',
        maximumFractionDigits: 0,
      }).format(event.price);

      expect(
        screen.getByText(formattedPrice)
      ).toBeInTheDocument();

      expect(
        screen.getByText(
          new RegExp(`\\b${event.availableSeats}\\s+seats`, 'i')
        )
      ).toBeInTheDocument();
    }

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectGetRequest(0, '/events');
  });

  it('shows an empty state when no upcoming events exist', async () => {
    mockApiResponse([]);

    renderDashboard();

    expect(
      await screen.findByText(/no upcoming events/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Tech Conference')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectGetRequest(0, '/events');
  });

  it('displays the backend error when loading events fails', async () => {
    mockApiResponse(
      {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Unable to load upcoming events',
        },
      },
      500
    );

    renderDashboard();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Unable to load upcoming events');

    expect(
      screen.queryByText('Tech Conference')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectGetRequest(0, '/events');
  });
});

describe('Event Search and Filters', () => {
  it('renders all search and filter fields', async () => {
    await renderLoadedDashboard();

    const labels = [
      'Name',
      'Venue',
      'Category',
      'Start Date',
      'End Date',
      'Min Price',
      'Max Price',
    ];

    for (const label of labels) {
      expect(
        screen.getByLabelText(
          new RegExp(`^${label}$`, 'i')
        )
      ).toBeInTheDocument();
    }

    expect(
      screen.getByRole('button', { name: /^search$/i })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: /^clear filters$/i })
    ).toBeInTheDocument();
  });

  it('searches events by name', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[0]]);

    await user.type(
      screen.getByLabelText(/^name$/i),
      'Tech Conference'
    );

    await clickSearch(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectGetRequest(1, '/events/search', {
        name: 'Tech Conference',
      });

      expect(
        screen.queryByText('Music Festival')
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByText('Tech Conference')
    ).toBeInTheDocument();
  });

  it('filters events by venue', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[1]]);

    await user.type(
      screen.getByLabelText(/^venue$/i),
      'Pune Arena'
    );

    await clickSearch(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectGetRequest(1, '/events/search', {
        venue: 'Pune Arena',
      });

      expect(
        screen.queryByText('Tech Conference')
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByText('Music Festival')
    ).toBeInTheDocument();
  });

  it('filters events by category', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[1]]);

    await user.type(
      screen.getByLabelText(/^category$/i),
      'Music'
    );

    await clickSearch(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectGetRequest(1, '/events/search', {
        category: 'Music',
      });

      expect(
        screen.queryByText('Tech Conference')
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByText('Music Festival')
    ).toBeInTheDocument();
  });

  it('filters events by date range', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[0]]);

    const startDate = `${futureYear}-06-01`;
    const endDate = `${futureYear}-06-30`;

    await user.type(
      screen.getByLabelText(/^start date$/i),
      startDate
    );

    await user.type(
      screen.getByLabelText(/^end date$/i),
      endDate
    );

    await clickSearch(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectGetRequest(1, '/events/search', {
        startDate,
        endDate,
      });

      expect(
        screen.queryByText('Music Festival')
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByText('Tech Conference')
    ).toBeInTheDocument();
  });

  it('filters events by price range', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[0]]);

    await user.type(
      screen.getByLabelText(/^min price$/i),
      '0'
    );

    await user.type(
      screen.getByLabelText(/^max price$/i),
      '500'
    );

    await clickSearch(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectGetRequest(1, '/events/search', {
        minPrice: '0',
        maxPrice: '500',
      });

      expect(
        screen.queryByText('Music Festival')
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByText('Tech Conference')
    ).toBeInTheDocument();
  });

  it('sends all seven query parameters when filters are combined', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[0]]);

    const filters = {
      name: 'Tech Conference',
      venue: 'Nagpur Convention Centre',
      category: 'Technology',
      startDate: `${futureYear}-06-01`,
      endDate: `${futureYear}-06-30`,
      minPrice: '100',
      maxPrice: '500',
    };

    await user.type(
      screen.getByLabelText(/^name$/i),
      filters.name
    );

    await user.type(
      screen.getByLabelText(/^venue$/i),
      filters.venue
    );

    await user.type(
      screen.getByLabelText(/^category$/i),
      filters.category
    );

    await user.type(
      screen.getByLabelText(/^start date$/i),
      filters.startDate
    );

    await user.type(
      screen.getByLabelText(/^end date$/i),
      filters.endDate
    );

    await user.type(
      screen.getByLabelText(/^min price$/i),
      filters.minPrice
    );

    await user.type(
      screen.getByLabelText(/^max price$/i),
      filters.maxPrice
    );

    await clickSearch(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectGetRequest(1, '/events/search', filters);

      expect(
        screen.queryByText('Music Festival')
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByText('Tech Conference')
    ).toBeInTheDocument();
  });

  it('shows an empty state when no events match the search', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([]);

    await user.type(
      screen.getByLabelText(/^name$/i),
      'Nonexistent Event'
    );

    await clickSearch(user);

    expect(
      await screen.findByText(/no matching events/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Tech Conference')
    ).not.toBeInTheDocument();

    expect(
      screen.queryByText('Music Festival')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectGetRequest(1, '/events/search', {
      name: 'Nonexistent Event',
    });
  });

  it('displays the backend error when searching fails', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse(
      {
        error: {
          code: 'INVALID_QUERY',
          message: 'Unable to search events',
        },
      },
      400
    );

    await user.type(
      screen.getByLabelText(/^name$/i),
      'Tech'
    );

    await clickSearch(user);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Unable to search events');

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectGetRequest(1, '/events/search', {
      name: 'Tech',
    });
  });

  it('clears filters and fetches upcoming events again', async () => {
    const user = await renderLoadedDashboard();

    mockApiResponse([events[0]]);

    const nameInput = screen.getByLabelText(/^name$/i);
    const minPriceInput = screen.getByLabelText(/^min price$/i);

    await user.type(nameInput, 'Tech');
    await user.type(minPriceInput, '100');

    await clickSearch(user);

    await waitFor(() => {
      expect(
        screen.queryByText('Music Festival')
      ).not.toBeInTheDocument();
    });

    expectGetRequest(1, '/events/search', {
      name: 'Tech',
      minPrice: '100',
    });

    mockApiResponse(events);

    await user.click(
      screen.getByRole('button', {
        name: /^clear filters$/i,
      })
    );

    expect(
      await screen.findByText('Music Festival')
    ).toBeInTheDocument();

    expect(nameInput).toHaveValue('');
    expect(minPriceInput).toHaveValue(null);

    expect(
      screen.getByText('Tech Conference')
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(3);

    expectGetRequest(2, '/events');
  });
});