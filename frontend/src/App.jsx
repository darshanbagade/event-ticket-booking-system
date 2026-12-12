import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  Outlet,
} from 'react-router-dom';

import { AuthProvider, useAuth } from './context/AuthContext';

import Navbar from './components/Navbar';

import Login from './pages/Login';
import Register from './pages/Register';
import EventsDashboard from './pages/EventsDashboard';
import MyBookings from './pages/MyBookings';
import AdminPanel from './pages/AdminPanel';

// Restrict routes to authenticated users.
function ProtectedRoute() {
  const { isAuthenticated } = useAuth();

  return isAuthenticated
    ? <Outlet />
    : <Navigate to="/login" replace />;
}

// Restrict admin routes to administrators.
function AdminRoute() {
  const { isAdmin } = useAuth();

  return isAdmin
    ? <Outlet />
    : <Navigate to="/" replace />;
}

// Prevent authenticated users from revisiting auth pages.
function GuestRoute() {
  const { isAuthenticated } = useAuth();

  return isAuthenticated
    ? <Navigate to="/" replace />
    : <Outlet />;
}

function AppRoutes() {
  return (
    <>
      <Navbar />

      <Routes>
        {/* Public authentication routes */}
        <Route element={<GuestRoute />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
        </Route>

        {/* Authenticated routes */}
        <Route element={<ProtectedRoute />}>
          <Route
            path="/"
            element={<EventsDashboard />}
          />

          <Route
            path="/my-bookings"
            element={<MyBookings />}
          />

          {/* Admin-only routes */}
          <Route element={<AdminRoute />}>
            <Route
              path="/admin"
              element={<AdminPanel />}
            />
          </Route>
        </Route>

        <Route
          path="*"
          element={<Navigate to="/" replace />}
        />
      </Routes>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}