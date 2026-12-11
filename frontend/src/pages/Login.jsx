import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ticket, ArrowUpRight, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const inputClass =
  'w-full rounded-xl border border-forest/15 bg-white px-4 py-3 ' +
  'text-sm text-forest outline-none transition-colors ' +
  'placeholder:text-forest/35 focus:border-emerald focus:ring-2 ' +
  'focus:ring-emerald/10';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    email: '',
    password: '',
  });

  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  function handleChange(event) {
    const { name, value } = event.target;

    setForm((previous) => ({
      ...previous,
      [name]: value,
    }));

    setErrors((previous) => ({
      ...previous,
      [name]: '',
    }));

    setApiError('');
  }

  function validate() {
    const nextErrors = {};

    if (!form.email.trim()) {
      nextErrors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Invalid email address';
    }

    if (!form.password) {
      nextErrors.password = 'Password is required';
    }

    return nextErrors;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (isSubmitting) return;

    setApiError('');

    const validationErrors = validate();
    setErrors(validationErrors);

    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      await login({
        email: form.email.trim(),
        password: form.password,
      });

      navigate('/', { replace: true });
    } catch (error) {
      setApiError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-[calc(100dvh-100px)] items-center
                     justify-center px-4 py-12">
      <section
        aria-labelledby="login-heading"
        className="w-full max-w-md rounded-[28px] bg-white
                   p-7 shadow-sm sm:p-10"
      >
        <div
          className="mb-6 flex size-12 items-center justify-center
                     rounded-2xl bg-mint text-forest"
        >
          <Ticket size={25} strokeWidth={1.8} />
        </div>

        <h1
          id="login-heading"
          className="font-serif text-4xl font-semibold
                     tracking-tight text-forest"
        >
          Welcome back.
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-forest/60">
          Log in to discover events and manage your bookings.
        </p>

        {apiError && (
          <div
            role="alert"
            className="mt-6 flex items-start gap-2 rounded-xl
                       bg-red-50 p-3 text-sm text-red-700"
          >
            <AlertCircle size={18} className="shrink-0" />
            <span>{apiError}</span>
          </div>
        )}

        <form noValidate onSubmit={handleSubmit} className="mt-7 space-y-5">
          <div>
            <label
              htmlFor="email"
              className="mb-2 block text-sm font-semibold"
            >
              Email
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              value={form.email}
              onChange={handleChange}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'email-error' : undefined}
              className={inputClass}
              required
            />

            {errors.email && (
              <p id="email-error" className="mt-1.5 text-xs text-red-600">
                {errors.email}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-2 block text-sm font-semibold"
            >
              Password
            </label>

            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              value={form.password}
              onChange={handleChange}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? 'password-error' : undefined
              }
              className={inputClass}
              required
            />

            {errors.password && (
              <p id="password-error" className="mt-1.5 text-xs text-red-600">
                {errors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-between
                       rounded-full bg-forest py-2 pl-6 pr-2
                       font-semibold text-white transition-opacity
                       hover:opacity-90 disabled:opacity-60"
          >
            <span className="flex-1 text-center">
              {isSubmitting ? 'Logging in...' : 'Login'}
            </span>

            <span
              className="flex size-9 items-center justify-center
                         rounded-full bg-lime text-forest"
            >
              <ArrowUpRight size={19} aria-hidden="true" />
            </span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-forest/60">
          New to SeatCraft?{' '}
          <Link
            to="/register"
            className="font-semibold text-forest hover:underline"
          >
            Create an account
          </Link>
        </p>
      </section>
    </main>
  );
}