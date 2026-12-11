import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Ticket, ArrowUpRight, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const navLinkClass = ({ isActive }) =>
  `rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
    isActive
      ? 'bg-lime text-forest'
      : 'text-forest/70 hover:bg-mint hover:text-forest'
  }`;

export default function Navbar() {
  const { isAuthenticated, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <header className="mx-auto max-w-7xl px-4 pt-5 sm:px-6">
      <nav
        aria-label="Main navigation"
        className="flex flex-wrap items-center justify-between gap-4
                   rounded-3xl bg-white px-5 py-3
                   shadow-sm md:rounded-full"
      >
        {/* Brand */}
        <Link
          to="/"
          className="flex items-center gap-2 text-xl font-bold
                     tracking-tight text-forest"
        >
          <Ticket size={27} strokeWidth={1.8} />
          SeatCraft
        </Link>

        {/* Authenticated navigation */}
        {isAuthenticated && (
          <div
            className="order-last flex w-full flex-wrap items-center
                       justify-center gap-1 md:order-none md:w-auto"
          >
            <NavLink to="/" end className={navLinkClass}>
              Events
            </NavLink>

            <NavLink to="/my-bookings" className={navLinkClass}>
              My Bookings
            </NavLink>

            {isAdmin && (
              <NavLink to="/admin" className={navLinkClass}>
                Admin
              </NavLink>
            )}
          </div>
        )}

        {/* Navigation actions */}
        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <Link
                to="/"
                className="hidden items-center gap-3 rounded-full
                           bg-forest py-2 pl-4 pr-2 text-sm
                           font-semibold text-white sm:inline-flex"
              >
                Explore

                <span
                  className="flex size-7 items-center justify-center
                             rounded-full bg-lime text-forest"
                >
                  <ArrowUpRight size={16} />
                </span>
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                aria-label="Logout"
                title="Logout"
                className="rounded-full p-3 text-forest
                           transition-colors hover:bg-mint"
              >
                <LogOut size={19} />
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={navLinkClass}>
                Login
              </NavLink>

              <Link
                to="/register"
                className="inline-flex items-center gap-3 rounded-full
                           bg-forest py-2 pl-4 pr-2 text-sm
                           font-semibold text-white"
              >
                Register

                <span
                  className="flex size-7 items-center justify-center
                             rounded-full bg-lime text-forest"
                >
                  <ArrowUpRight size={16} />
                </span>
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}