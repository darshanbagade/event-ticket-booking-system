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

import AdminPanel from '../AdminPanel';
import { AuthProvider } from '../../context/AuthContext';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const fetchMock = vi.fn();

const testToken = 'test-admin-jwt-token';

const adminUser = {
  id: 'admin-123',
  name: 'Admin User',
  email: 'admin@example.com',
  role: 'admin',
};

const regularUser = {
  id: 'user-123',
  name: 'Regular User',
  email: 'user@example.com',
  role: 'user',
};

const futureYear = new Date().getFullYear() + 1;

const existingEvent = {
  id: 'event-001',
  eventCode: 'EVT001',
  name: 'Tech Conference',
  venue: 'Nagpur Convention Centre',
  category: 'Technology',
  date: `${futureYear}-06-15T10:00:00.000Z`,
  price: 499,
  availableSeats: 100,
};

const anotherEvent = {
  id: 'event-002',
  eventCode: 'EVT002',
  name: 'Music Festival',
  venue: 'Pune Arena',
  category: 'Music',
  date: `${futureYear}-07-20T12:00:00.000Z`,
  price: 999,
  availableSeats: 50,
};

const newEventForm = {
  eventCode: 'EVT003',
  name: 'Startup Summit',
  venue: 'Mumbai Convention Centre',
  category: 'Business',
  date: `${futureYear}-08-10T10:00`,
  price: '799',
  availableSeats: '150',
};

const newEventPayload = {
  ...newEventForm,
  date: new Date(newEventForm.date).toISOString(),
  price: 799,
  availableSeats: 150,
};

const createdEvent = {
  id: 'event-003',
  ...newEventPayload,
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

function mockNoContentResponse() {
  fetchMock.mockResolvedValueOnce(
    new Response(null, { status: 204 })
  );
}

// Render the real admin page with routing and authentication.
function renderAdminPanel({ user = adminUser } = {}) {
  if (user) {
    localStorage.setItem('token', testToken);
    localStorage.setItem('user', JSON.stringify(user));
  }

  const userActions = userEvent.setup();

  render(
    <MemoryRouter initialEntries={['/admin']}>
      <AuthProvider>
        <Routes>
          <Route path="/admin" element={<AdminPanel />} />

          <Route
            path="/login"
            element={<h1>Login Page</h1>}
          />

          <Route
            path="/"
            element={<h1>Upcoming Events</h1>}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

  return userActions;
}

// Wait for the initial events request to complete.
async function renderLoadedAdmin(
  events = [existingEvent, anotherEvent]
) {
  mockApiResponse(events);

  const user = renderAdminPanel();

  await screen.findByRole('heading', {
    name: events[0].name,
    level: 2,
    exact: true,
  });

  return user;
}

// Scope assertions and actions to a specific event card.
function getEventCard(eventName = existingEvent.name) {
  const heading = screen.getByRole('heading', {
    name: eventName,
    level: 2,
    exact: true,
  });

  const card = heading.closest('article');

  expect(card).not.toBeNull();

  return within(card);
}

// Verify the endpoint, HTTP method, JWT and optional JSON body.
function expectApiRequest(
  callIndex,
  endpoint,
  method,
  body
) {
  const [url, options] = fetchMock.mock.calls[callIndex];

  expect(url).toBe(`${API_URL}${endpoint}`);
  expect(options.method || 'GET').toBe(method);

  const headers = new Headers(options.headers);

  expect(headers.get('Authorization')).toBe(
    `Bearer ${testToken}`
  );

  if (body !== undefined) {
    expect(headers.get('Content-Type')).toContain(
      'application/json'
    );

    expect(JSON.parse(options.body)).toEqual(body);
  }
}

async function openCreateModal(user) {
  await user.click(
    screen.getByRole('button', {
      name: /^create event$/i,
    })
  );

  return within(await screen.findByRole('dialog'));
}

async function openEditModal(
  user,
  eventName = existingEvent.name
) {
  await user.click(
    getEventCard(eventName).getByRole('button', {
      name: /^edit$/i,
    })
  );

  return within(await screen.findByRole('dialog'));
}

async function openAddSeatsModal(
  user,
  eventName = existingEvent.name
) {
  await user.click(
    getEventCard(eventName).getByRole('button', {
      name: /^add seats$/i,
    })
  );

  return within(await screen.findByRole('dialog'));
}

// Fill the event form using accessible field labels.
async function fillEventForm(
  user,
  modal,
  values = newEventForm
) {
  const fields = {
    eventCode: /^event code$/i,
    name: /^name$/i,
    venue: /^venue$/i,
    category: /^category$/i,
    date: /^date$/i,
    price: /^price$/i,
    availableSeats: /^available seats$/i,
  };

  for (const [key, label] of Object.entries(fields)) {
    const input = modal.getByLabelText(label);

    await user.clear(input);

    if (values[key] !== '') {
      await user.type(input, String(values[key]));
    }
  }
}

async function submitCreateEvent(user, modal) {
  await user.click(
    modal.getByRole('button', {
      name: /^create event$/i,
    })
  );
}

async function submitUpdateEvent(user, modal) {
  await user.click(
    modal.getByRole('button', {
      name: /^save changes$/i,
    })
  );
}

// Delete requires explicit confirmation.
async function confirmDelete(
  user,
  eventName = existingEvent.name
) {
  await user.click(
    getEventCard(eventName).getByRole('button', {
      name: /^delete$/i,
    })
  );

  const modal = within(
    await screen.findByRole('dialog')
  );

  await user.click(
    modal.getByRole('button', {
      name: /^confirm delete$/i,
    })
  );
}

async function enterSeats(user, modal, seats) {
  const input = modal.getByRole('spinbutton', {
    name: /^seats$/i,
  });

  await user.clear(input);

  if (seats !== '') {
    await user.type(input, String(seats));
  }
}

async function submitAddSeats(user, modal) {
  await user.click(
    modal.getByRole('button', {
      name: /^add seats$/i,
    })
  );
}

beforeEach(() => {
  fetchMock.mockReset();

  vi.stubGlobal('fetch', fetchMock);

  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Admin Panel Authentication and Authorization', () => {
  it('redirects unauthenticated users to login without fetching events', async () => {
    renderAdminPanel({ user: null });

    expect(
      await screen.findByRole('heading', {
        name: /^login page$/i,
      })
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('redirects regular users to the events dashboard', async () => {
    renderAdminPanel({ user: regularUser });

    expect(
      await screen.findByRole('heading', {
        name: /^upcoming events$/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', {
        name: /^create event$/i,
      })
    ).not.toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('Admin Events Dashboard', () => {
  it('fetches existing events with the admin JWT token', async () => {
    await renderLoadedAdmin();

    expect(
      screen.getByRole('heading', {
        name: /^manage events$/i,
        level: 1,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectApiRequest(0, '/events', 'GET');
  });

  it('renders the details of each existing event', async () => {
    const events = [existingEvent, anotherEvent];

    await renderLoadedAdmin(events);

    for (const event of events) {
      const card = getEventCard(event.name);

      expect(
        card.getByText(event.eventCode)
      ).toBeInTheDocument();

      expect(
        card.getByRole('heading', {
          name: event.name,
          level: 2,
        })
      ).toBeInTheDocument();

      expect(
        card.getByText(event.venue)
      ).toBeInTheDocument();

      expect(
        card.getByText(event.category)
      ).toBeInTheDocument();

      expect(
        card.getByText(formatDate(event.date), {
          exact: false,
        })
      ).toBeInTheDocument();

      expect(
        card.getByText(formatPrice(event.price))
      ).toBeInTheDocument();

      expect(
        card.getByText(
          new RegExp(`\\b${event.availableSeats}\\s+seats\\b`, 'i')
        )
      ).toBeInTheDocument();
    }
  });

  it('renders create, edit, delete and add seats controls', async () => {
    await renderLoadedAdmin();

    expect(
      screen.getByRole('button', {
        name: /^create event$/i,
      })
    ).toBeEnabled();

    const card = getEventCard();

    for (const action of [/^edit$/i, /^delete$/i, /^add seats$/i]) {
      expect(
        card.getByRole('button', { name: action })
      ).toBeEnabled();
    }
  });

  it('shows an empty state when there are no events', async () => {
    mockApiResponse([]);

    renderAdminPanel();

    expect(
      await screen.findByText(/no events/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('article')
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('button', {
        name: /^create event$/i,
      })
    ).toBeEnabled();

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expectApiRequest(0, '/events', 'GET');
  });

  it('displays the backend error when loading events fails', async () => {
    mockApiResponse(
      {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Unable to load events',
        },
      },
      500
    );

    renderAdminPanel();

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Unable to load events');

    expect(
      screen.queryByRole('article')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe('Create Event', () => {
  it('opens the create event modal with all required fields', async () => {
    const user = await renderLoadedAdmin();

    const modal = await openCreateModal(user);

    const labels = [
      /^event code$/i,
      /^name$/i,
      /^venue$/i,
      /^category$/i,
      /^date$/i,
      /^price$/i,
      /^available seats$/i,
    ];

    for (const label of labels) {
      expect(
        modal.getByLabelText(label)
      ).toBeInTheDocument();
    }

    expect(
      modal.getByRole('button', {
        name: /^create event$/i,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('rejects an empty event form', async () => {
    const user = await renderLoadedAdmin();

    const modal = await openCreateModal(user);

    await submitCreateEvent(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();
  });

  it.each([
    ['event code', 'eventCode'],
    ['name', 'name'],
    ['venue', 'venue'],
    ['category', 'category'],
    ['date', 'date'],
    ['price', 'price'],
    ['available seats', 'availableSeats'],
  ])('rejects an empty %s field', async (_, field) => {
    const user = await renderLoadedAdmin();

    const modal = await openCreateModal(user);

    await fillEventForm(user, modal, {
      ...newEventForm,
      [field]: '',
    });

    await submitCreateEvent(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();
  });

  it.each([
    ['negative price', { price: '-100' }],
    ['negative available seats', { availableSeats: '-5' }],
    ['decimal available seats', { availableSeats: '2.5' }],
    ['whitespace-only name', { name: '   ' }],
  ])('rejects %s', async (_, invalidValues) => {
    const user = await renderLoadedAdmin();

    const modal = await openCreateModal(user);

    await fillEventForm(user, modal, {
      ...newEventForm,
      ...invalidValues,
    });

    await submitCreateEvent(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();
  });

  it('creates an event using the exact backend payload and JWT token', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse(createdEvent, 201);

    const modal = await openCreateModal(user);

    await fillEventForm(user, modal);

    await submitCreateEvent(user, modal);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectApiRequest(
        1,
        '/events',
        'POST',
        newEventPayload
      );
    });

    expect(
      await screen.findByRole('heading', {
        name: createdEvent.name,
        level: 2,
      })
    ).toBeInTheDocument();
  });

  it('adds the newly created event without removing existing events', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse(createdEvent, 201);

    const modal = await openCreateModal(user);

    await fillEventForm(user, modal);

    await submitCreateEvent(user, modal);

    await screen.findByRole('heading', {
      name: createdEvent.name,
      level: 2,
    });

    const card = getEventCard(createdEvent.name);

    expect(
      card.getByText(createdEvent.eventCode)
    ).toBeInTheDocument();

    expect(
      card.getByText(formatPrice(createdEvent.price))
    ).toBeInTheDocument();

    expect(
      card.getByText(/\b150 seats\b/i)
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: existingEvent.name,
        level: 2,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: anotherEvent.name,
        level: 2,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('displays the backend error when the event code already exists', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse(
      {
        error: {
          code: 'DUPLICATE_EVENT_CODE',
          message: 'Event code already exists',
        },
      },
      409
    );

    const modal = await openCreateModal(user);

    await fillEventForm(user, modal, {
      ...newEventForm,
      eventCode: existingEvent.eventCode,
    });

    await submitCreateEvent(user, modal);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Event code already exists');

    expect(
      screen.queryByRole('heading', {
        name: newEventForm.name,
        level: 2,
      })
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectApiRequest(1, '/events', 'POST', {
      ...newEventPayload,
      eventCode: existingEvent.eventCode,
    });
  });
  it('rejects creating an event with a past date', async () => {
    const user = await renderLoadedAdmin();
    const modal = await openCreateModal(user);
    const pastYear = new Date().getFullYear() - 1;

    await fillEventForm(user, modal, {
      ...newEventForm,
      date: `${pastYear}-06-15T10:00`,
    });

    await submitCreateEvent(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(modal.getByText(/date must be in the future/i)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});

describe('Update Event', () => {
  it('opens the edit modal with the existing event details', async () => {
    const user = await renderLoadedAdmin();

    const modal = await openEditModal(user);

    expect(
      modal.getByLabelText(/^event code$/i)
    ).toHaveValue(existingEvent.eventCode);

    expect(
      modal.getByLabelText(/^name$/i)
    ).toHaveValue(existingEvent.name);

    expect(
      modal.getByLabelText(/^venue$/i)
    ).toHaveValue(existingEvent.venue);

    expect(
      modal.getByLabelText(/^category$/i)
    ).toHaveValue(existingEvent.category);

    expect(
      modal.getByLabelText(/^price$/i)
    ).toHaveValue(existingEvent.price);

    expect(
      modal.getByLabelText(/^available seats$/i)
    ).toHaveValue(existingEvent.availableSeats);

    const dateInput = modal.getByLabelText(/^date$/i);

    expect(dateInput.value).not.toBe('');

    expect(
      new Date(dateInput.value).toISOString()
    ).toBe(existingEvent.date);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends a PUT request with the updated event details and JWT token', async () => {
    const user = await renderLoadedAdmin();

    const updatedEvent = {
      ...existingEvent,
      name: 'Advanced Tech Conference',
      venue: 'Nagpur Exhibition Centre',
      price: 699,
    };

    mockApiResponse(updatedEvent);

    const modal = await openEditModal(user);

    const nameInput = modal.getByLabelText(/^name$/i);
    const venueInput = modal.getByLabelText(/^venue$/i);
    const priceInput = modal.getByLabelText(/^price$/i);

    await user.clear(nameInput);
    await user.type(nameInput, updatedEvent.name);

    await user.clear(venueInput);
    await user.type(venueInput, updatedEvent.venue);

    await user.clear(priceInput);
    await user.type(priceInput, String(updatedEvent.price));

    await submitUpdateEvent(user, modal);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectApiRequest(
        1,
        `/events/${existingEvent.id}`,
        'PUT'
      );
    });

    const [, options] = fetchMock.mock.calls[1];

    expect(JSON.parse(options.body)).toMatchObject({
      name: updatedEvent.name,
      venue: updatedEvent.venue,
      price: updatedEvent.price,
    });

    expect(
      await screen.findByRole('heading', {
        name: updatedEvent.name,
        level: 2,
      })
    ).toBeInTheDocument();
  });

  it('updates the event card without changing other events', async () => {
    const user = await renderLoadedAdmin();

    const updatedEvent = {
      ...existingEvent,
      name: 'Updated Tech Conference',
      price: 899,
    };

    mockApiResponse(updatedEvent);

    const modal = await openEditModal(user);

    const nameInput = modal.getByLabelText(/^name$/i);
    const priceInput = modal.getByLabelText(/^price$/i);

    await user.clear(nameInput);
    await user.type(nameInput, updatedEvent.name);

    await user.clear(priceInput);
    await user.type(priceInput, String(updatedEvent.price));

    await submitUpdateEvent(user, modal);

    await screen.findByRole('heading', {
      name: updatedEvent.name,
      level: 2,
    });

    const card = getEventCard(updatedEvent.name);

    expect(
      card.getByText(formatPrice(updatedEvent.price))
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: existingEvent.name,
        level: 2,
      })
    ).not.toBeInTheDocument();

    expect(
      getEventCard(anotherEvent.name).getByText(
        formatPrice(anotherEvent.price)
      )
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('rejects invalid updated event details', async () => {
    const user = await renderLoadedAdmin();

    const modal = await openEditModal(user);

    await user.clear(
      modal.getByLabelText(/^name$/i)
    );

    await submitUpdateEvent(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();
  });

  it('displays the backend error without changing the existing event', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse(
      {
        error: {
          code: 'DUPLICATE_EVENT_CODE',
          message: 'Event code already exists',
        },
      },
      409
    );

    const modal = await openEditModal(user);

    const codeInput = modal.getByLabelText(/^event code$/i);
    const nameInput = modal.getByLabelText(/^name$/i);

    await user.clear(codeInput);
    await user.type(codeInput, anotherEvent.eventCode);

    await user.clear(nameInput);
    await user.type(nameInput, 'Failed Event Update');

    await submitUpdateEvent(user, modal);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent('Event code already exists');

    const card = getEventCard();

    expect(
      card.getByText(existingEvent.eventCode)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: 'Failed Event Update',
        level: 2,
      })
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectApiRequest(
      1,
      `/events/${existingEvent.id}`,
      'PUT'
    );
  });
  it('rejects updating an event to a past date', async () => {
    const user = await renderLoadedAdmin();
    const modal = await openEditModal(user);
    const pastYear = new Date().getFullYear() - 1;
    const dateInput = modal.getByLabelText(/^date$/i);

    await user.clear(dateInput);
    await user.type(dateInput, `${pastYear}-06-15T10:00`);

    await submitUpdateEvent(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(modal.getByText(/date must be in the future/i)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(
      getEventCard().getByText(formatDate(existingEvent.date), { exact: false })
    ).toBeInTheDocument();
  });
});

describe('Delete Event', () => {
  it('opens a confirmation dialog before deleting an event', async () => {
    const user = await renderLoadedAdmin();

    await user.click(
      getEventCard().getByRole('button', {
        name: /^delete$/i,
      })
    );

    const modal = within(
      await screen.findByRole('dialog')
    );

    expect(
      modal.getByText(existingEvent.name, {
        exact: false,
      })
    ).toBeInTheDocument();

    expect(
      modal.getByRole('button', {
        name: /^confirm delete$/i,
      })
    ).toBeEnabled();

    // Opening the confirmation must not delete the event.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not delete the event when confirmation is cancelled', async () => {
    const user = await renderLoadedAdmin();

    await user.click(
      getEventCard().getByRole('button', {
        name: /^delete$/i,
      })
    );

    const modal = within(
      await screen.findByRole('dialog')
    );

    await user.click(
      modal.getByRole('button', {
        name: /^cancel$/i,
      })
    );

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument();

    expect(
      screen.getByRole('heading', {
        name: existingEvent.name,
        level: 2,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends a DELETE request with the correct event ID and JWT token', async () => {
    const user = await renderLoadedAdmin();

    mockNoContentResponse();

    await confirmDelete(user);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectApiRequest(
        1,
        `/events/${existingEvent.id}`,
        'DELETE'
      );
    });

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: existingEvent.name,
          level: 2,
        })
      ).not.toBeInTheDocument();
    });
  });

  it('removes only the deleted event from the list', async () => {
    const user = await renderLoadedAdmin();

    mockNoContentResponse();

    await confirmDelete(user);

    await waitFor(() => {
      expect(
        screen.queryByRole('heading', {
          name: existingEvent.name,
          level: 2,
        })
      ).not.toBeInTheDocument();
    });

    expect(
      screen.getByRole('heading', {
        name: anotherEvent.name,
        level: 2,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('shows the empty state after deleting the last event', async () => {
    const user = await renderLoadedAdmin([
      existingEvent,
    ]);

    mockNoContentResponse();

    await confirmDelete(user);

    expect(
      await screen.findByText(/no events/i)
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('article')
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('displays the backend error without removing the event', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse(
      {
        error: {
          code: 'EVENT_HAS_BOOKINGS',
          message: 'Cannot delete an event with active bookings',
        },
      },
      409
    );

    await confirmDelete(user);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Cannot delete an event with active bookings'
    );

    expect(
      getEventCard().getByText(existingEvent.eventCode)
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectApiRequest(
      1,
      `/events/${existingEvent.id}`,
      'DELETE'
    );
  });
});

describe('Add Event Seats', () => {
  it('opens the add seats modal with a numeric seat input', async () => {
    const user = await renderLoadedAdmin();

    const modal = await openAddSeatsModal(user);

    expect(
      modal.getByRole('spinbutton', {
        name: /^seats$/i,
      })
    ).toBeInTheDocument();

    expect(
      modal.getByRole('button', {
        name: /^add seats$/i,
      })
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['zero', '0'],
    ['negative', '-5'],
    ['decimal', '2.5'],
    ['empty', ''],
  ])('rejects a %s seat quantity', async (_, seats) => {
    const user = await renderLoadedAdmin();

    const modal = await openAddSeatsModal(user);

    await enterSeats(user, modal, seats);

    await submitAddSeats(user, modal);

    expect(fetchMock).toHaveBeenCalledTimes(1);

    expect(
      screen.getByRole('dialog')
    ).toBeInTheDocument();

    expect(
      getEventCard().getByText(/\b100 seats\b/i)
    ).toBeInTheDocument();
  });

  it('sends the exact add seats request with a positive integer and JWT token', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse({
      ...existingEvent,
      availableSeats: 125,
    });

    const modal = await openAddSeatsModal(user);

    await enterSeats(user, modal, 25);

    await submitAddSeats(user, modal);

    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);

      expectApiRequest(
        1,
        `/events/${existingEvent.id}/add-seats`,
        'POST',
        { seats: 25 }
      );
    });

    await waitFor(() => {
      expect(
        getEventCard().getByText(/\b125 seats\b/i)
      ).toBeInTheDocument();
    });
  });

  it('updates available seats without changing other events', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse({
      ...existingEvent,
      availableSeats: 130,
    });

    const modal = await openAddSeatsModal(user);

    await enterSeats(user, modal, 30);

    await submitAddSeats(user, modal);

    await waitFor(() => {
      expect(
        getEventCard().getByText(/\b130 seats\b/i)
      ).toBeInTheDocument();
    });

    expect(
      getEventCard().queryByText(/\b100 seats\b/i)
    ).not.toBeInTheDocument();

    expect(
      getEventCard(anotherEvent.name).getByText(
        /\b50 seats\b/i
      )
    ).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('allows the admin to add seats to a sold-out event', async () => {
    const soldOutEvent = {
      ...existingEvent,
      availableSeats: 0,
    };

    const user = await renderLoadedAdmin([
      soldOutEvent,
    ]);

    expect(
      getEventCard().getByText(/\b0 seats\b/i)
    ).toBeInTheDocument();

    mockApiResponse({
      ...soldOutEvent,
      availableSeats: 20,
    });

    const modal = await openAddSeatsModal(user);

    await enterSeats(user, modal, 20);

    await submitAddSeats(user, modal);

    await waitFor(() => {
      expect(
        getEventCard().getByText(/\b20 seats\b/i)
      ).toBeInTheDocument();
    });

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectApiRequest(
      1,
      `/events/${soldOutEvent.id}/add-seats`,
      'POST',
      { seats: 20 }
    );
  });

  it('displays the backend error without increasing available seats', async () => {
    const user = await renderLoadedAdmin();

    mockApiResponse(
      {
        error: {
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Unable to add seats to this event',
        },
      },
      500
    );

    const modal = await openAddSeatsModal(user);

    await enterSeats(user, modal, 25);

    await submitAddSeats(user, modal);

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to add seats to this event'
    );

    expect(
      getEventCard().getByText(/\b100 seats\b/i)
    ).toBeInTheDocument();

    expect(
      getEventCard().queryByText(/\b125 seats\b/i)
    ).not.toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);

    expectApiRequest(
      1,
      `/events/${existingEvent.id}/add-seats`,
      'POST',
      { seats: 25 }
    );
  });
});