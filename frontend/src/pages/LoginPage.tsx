import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { getErrorMessage } from '../api/errors';
import { AuthShell } from '../components/layout/AuthShell';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

interface FromLocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

export function LoginPage() {
  useDocumentTitle('Sign in');
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as FromLocationState | null;
  const redirectTarget = state?.from?.pathname
    ? `${state.from.pathname}${state.from.search ?? ''}`
    : '/events';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={redirectTarget} replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError('');

    const nextErrors: { email?: string; password?: string } = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = 'Email is required';
    }
    if (!password) {
      nextErrors.password = 'Password is required';
    }

    if (nextErrors.email || nextErrors.password) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await login(trimmedEmail, password);
      navigate(redirectTarget, { replace: true });
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Sign in">
      <form noValidate onSubmit={(event) => void handleSubmit(event)} className="flex flex-col gap-4">
        {serverError ? (
          <div
            role="alert"
            aria-live="polite"
            className="rounded-control border border-cancelled-border bg-cancelled-bg px-3 py-2 text-sm font-semibold text-cancelled"
          >
            {serverError}
          </div>
        ) : null}

        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          autoFocus
          value={email}
          error={fieldErrors.email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <Input
          label="Password"
          type="password"
          name="password"
          autoComplete="current-password"
          value={password}
          error={fieldErrors.password}
          onChange={(event) => setPassword(event.target.value)}
        />

        <Button type="submit" loading={submitting} className="mt-2 w-full">
          Sign in
        </Button>

        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <span>New to Box Office?</span>
          <Link
            to="/register"
            className="inline-flex min-h-[44px] items-center font-semibold text-accent-2 underline underline-offset-4"
          >
            Create account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default LoginPage;
