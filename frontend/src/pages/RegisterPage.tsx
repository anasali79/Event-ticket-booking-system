import { Check, Eye, EyeOff } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { getErrorCode, getErrorMessage } from '../api/errors';
import { AuthShell } from '../components/layout/AuthShell';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';

interface RegisterErrors {
  name?: string;
  email?: string;
  password?: string;
  confirmPassword?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function RegisterPage() {
  useDocumentTitle('Create account');
  const { isAuthenticated, register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<RegisterErrors>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to="/events" replace />;
  }

  const lengthMet = password.length >= 8 && password.length <= 72;
  const letterMet = /[A-Za-z]/.test(password);
  const digitMet = /\d/.test(password);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerError('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    const nextErrors: RegisterErrors = {};

    if (trimmedName.length < 2 || trimmedName.length > 60) {
      nextErrors.name = 'Name must be 2 to 60 characters';
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      nextErrors.email = 'Enter a valid email address';
    }
    if (!lengthMet || !letterMet || !digitMet) {
      nextErrors.password = 'Password does not meet all rules';
    }
    if (confirmPassword !== password) {
      nextErrors.confirmPassword = 'Passwords do not match';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFieldErrors(nextErrors);
      return;
    }

    setFieldErrors({});
    setSubmitting(true);
    try {
      await register(trimmedName, trimmedEmail, password);
      navigate('/events', { replace: true });
    } catch (error) {
      if (getErrorCode(error) === 'EMAIL_ALREADY_REGISTERED') {
        setFieldErrors({ email: 'This email is already registered' });
      } else {
        setServerError(getErrorMessage(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell title="Create account">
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
          label="Name"
          type="text"
          name="name"
          autoComplete="name"
          autoFocus
          value={name}
          error={fieldErrors.name}
          onChange={(event) => setName(event.target.value)}
        />

        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          value={email}
          error={fieldErrors.email}
          onChange={(event) => setEmail(event.target.value)}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="new-password"
          value={password}
          error={fieldErrors.password}
          onChange={(event) => setPassword(event.target.value)}
          rightAdornment={
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((prev) => !prev)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-stub hover:text-ink"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          }
        />

        <ul aria-label="Password requirements" className="flex flex-col gap-1 text-xs">
          {[
            { label: '8 to 72 characters', met: lengthMet },
            { label: 'At least one letter', met: letterMet },
            { label: 'At least one digit', met: digitMet },
          ].map((rule) => (
            <li
              key={rule.label}
              className={`flex items-center gap-1.5 ${rule.met ? 'font-semibold text-confirmed' : 'text-muted'}`}
            >
              <Check className={`h-3.5 w-3.5 ${rule.met ? 'opacity-100' : 'opacity-35'}`} aria-hidden="true" />
              <span data-met={String(rule.met)}>{rule.label}</span>
            </li>
          ))}
        </ul>

        <Input
          label="Confirm password"
          type={showPassword ? 'text' : 'password'}
          name="confirmPassword"
          autoComplete="new-password"
          value={confirmPassword}
          error={fieldErrors.confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
        />

        <Button type="submit" loading={submitting} className="mt-2 w-full">
          Create account
        </Button>

        <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-sm text-muted">
          <span>Already have an account?</span>
          <Link
            to="/login"
            className="inline-flex min-h-[44px] items-center font-semibold text-accent-2 underline underline-offset-4"
          >
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
}

export default RegisterPage;
