import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

import Login from '../Login';
import Register from '../Register';
import { AuthProvider } from '../../context/AuthContext';

const API_URL =
  import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const fetchMock = vi.fn();

const validUser = {
  name: 'Test User',
  email: 'test@example.com',
  password: 'Password123',
};

const authResponse = {
  token: 'test-jwt-token',
  user: {
    id: 'user-123',
    name: validUser.name,
    email: validUser.email,
    role: 'user',
  },
};

// Mock a successful or failed backend response.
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

// Render auth pages with routing and authentication context.
function renderAuthPage(path) {
  const user = userEvent.setup();

  render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route
            path="/"
            element={<h1>Upcoming Events</h1>}
          />
        </Routes>
      </AuthProvider>
    </MemoryRouter>
  );

  return user;
}

// Fill login form with valid credentials by default.
async function fillLoginForm(
  user,
  email = validUser.email,
  password = validUser.password
) {
  await user.type(screen.getByLabelText(/^email$/i), email);

  await user.type(
    screen.getByLabelText(/^password$/i),
    password
  );
}

// Fill registration form with valid details by default.
async function fillRegisterForm(
  user,
  {
    name = validUser.name,
    email = validUser.email,
    password = validUser.password,
  } = {}
) {
  await user.type(screen.getByLabelText(/^name$/i), name);

  await user.type(screen.getByLabelText(/^email$/i), email);

  await user.type(
    screen.getByLabelText(/^password$/i),
    password
  );
}

// Verify endpoint, HTTP method and exact request payload.
function expectAuthRequest(endpoint, payload) {
  expect(fetchMock).toHaveBeenCalledTimes(1);

  const [url, options] = fetchMock.mock.calls[0];

  expect(url).toBe(`${API_URL}${endpoint}`);
  expect(options.method).toBe('POST');

  const headers = new Headers(options.headers);

  expect(headers.get('Content-Type')).toContain(
    'application/json'
  );

  expect(JSON.parse(options.body)).toEqual(payload);
}

beforeEach(() => {
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Login Page', () => {
  it('renders email, password and login button', () => {
    renderAuthPage('/login');

    expect(
      screen.getByLabelText(/^email$/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/^password$/i)
    ).toHaveAttribute('type', 'password');

    expect(
      screen.getByRole('button', { name: /^login$/i })
    ).toBeInTheDocument();
  });

  it('shows validation errors when fields are empty', async () => {
    const user = renderAuthPage('/login');

    await user.click(
      screen.getByRole('button', { name: /^login$/i })
    );

    expect(
      await screen.findByText(/email is required/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/password is required/i)
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid email address', async () => {
    const user = renderAuthPage('/login');

    await fillLoginForm(user, 'invalid-email');

    await user.click(
      screen.getByRole('button', { name: /^login$/i })
    );

    expect(
      await screen.findByText(/invalid email/i)
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the login API with the exact credentials', async () => {
    mockApiResponse(authResponse);

    const user = renderAuthPage('/login');

    await fillLoginForm(user);

    await user.click(
      screen.getByRole('button', { name: /^login$/i })
    );

    await waitFor(() => {
      expectAuthRequest('/auth/login', {
        email: validUser.email,
        password: validUser.password,
      });
    });
  });

  it('displays the backend error message when login fails', async () => {
    mockApiResponse(
      {
        error: {
          code: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password',
        },
      },
      401
    );

    const user = renderAuthPage('/login');

    await fillLoginForm(user);

    await user.click(
      screen.getByRole('button', { name: /^login$/i })
    );

    expect(
      await screen.findByText('Invalid email or password')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: /upcoming events/i,
      })
    ).not.toBeInTheDocument();
  });

  it('redirects to upcoming events after successful login', async () => {
    mockApiResponse(authResponse);

    const user = renderAuthPage('/login');

    await fillLoginForm(user);

    await user.click(
      screen.getByRole('button', { name: /^login$/i })
    );

    expect(
      await screen.findByRole('heading', {
        name: /upcoming events/i,
      })
    ).toBeInTheDocument();
  });
});

describe('Register Page', () => {
  it('renders name, email, password and register button', () => {
    renderAuthPage('/register');

    expect(
      screen.getByLabelText(/^name$/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/^email$/i)
    ).toBeInTheDocument();

    expect(
      screen.getByLabelText(/^password$/i)
    ).toHaveAttribute('type', 'password');

    expect(
      screen.getByRole('button', { name: /^register$/i })
    ).toBeInTheDocument();
  });

  it('shows validation errors when fields are empty', async () => {
    const user = renderAuthPage('/register');

    await user.click(
      screen.getByRole('button', { name: /^register$/i })
    );

    expect(
      await screen.findByText(/name is required/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/email is required/i)
    ).toBeInTheDocument();

    expect(
      screen.getByText(/password is required/i)
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects an invalid email address', async () => {
    const user = renderAuthPage('/register');

    await fillRegisterForm(user, {
      email: 'invalid-email',
    });

    await user.click(
      screen.getByRole('button', { name: /^register$/i })
    );

    expect(
      await screen.findByText(/invalid email/i)
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('rejects a password shorter than 6 characters', async () => {
    const user = renderAuthPage('/register');

    await fillRegisterForm(user, {
      password: '12345',
    });

    await user.click(
      screen.getByRole('button', { name: /^register$/i })
    );

    expect(
      await screen.findByText(/at least 6 characters/i)
    ).toBeInTheDocument();

    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('calls the register API with the exact user details', async () => {
    mockApiResponse(authResponse, 201);

    const user = renderAuthPage('/register');

    await fillRegisterForm(user);

    await user.click(
      screen.getByRole('button', { name: /^register$/i })
    );

    await waitFor(() => {
      expectAuthRequest('/auth/register', {
        name: validUser.name,
        email: validUser.email,
        password: validUser.password,
      });
    });
  });

  it('displays the backend error message when registration fails', async () => {
    mockApiResponse(
      {
        error: {
          code: 'EMAIL_ALREADY_EXISTS',
          message: 'Email already registered',
        },
      },
      409
    );

    const user = renderAuthPage('/register');

    await fillRegisterForm(user);

    await user.click(
      screen.getByRole('button', { name: /^register$/i })
    );

    expect(
      await screen.findByText('Email already registered')
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('heading', {
        name: /upcoming events/i,
      })
    ).not.toBeInTheDocument();
  });

  it('redirects to upcoming events after successful registration', async () => {
    mockApiResponse(authResponse, 201);

    const user = renderAuthPage('/register');

    await fillRegisterForm(user);

    await user.click(
      screen.getByRole('button', { name: /^register$/i })
    );

    expect(
      await screen.findByRole('heading', {
        name: /upcoming events/i,
      })
    ).toBeInTheDocument();
  });
});