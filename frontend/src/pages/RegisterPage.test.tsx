import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { axe } from 'vitest-axe';
import * as authApi from '../api/auth';
import { AuthProvider } from '../context/AuthContext';
import { clearSession } from '../utils/storage';
import { RegisterPage } from './RegisterPage';

function renderRegister() {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/register']}>
        <Routes>
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/login" element={<div>Login Target</div>} />
          <Route path="/events" element={<div>Dashboard Target</div>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('RegisterPage', () => {
  beforeEach(() => {
    clearSession();
    vi.restoreAllMocks();
  });

  it('should render registration fields, set document title, autofocus name, 44px password toggle, and pass axe check', async () => {
    const user = userEvent.setup();
    const { container } = renderRegister();

    expect(document.title).toBe('Create account | Box Office');
    const nameInput = screen.getByLabelText(/^name$/i);
    expect(nameInput).toHaveFocus();
    expect(nameInput).toHaveAttribute('autocomplete', 'name');
    expect(screen.getByLabelText(/^email$/i)).toHaveAttribute('autocomplete', 'email');
    const passwordInput = screen.getByLabelText(/^password$/i);
    expect(passwordInput).toHaveAttribute('type', 'password');
    expect(passwordInput).toHaveAttribute('autocomplete', 'new-password');

    expect(screen.getByText(/8 to 72 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one letter/i)).toBeInTheDocument();
    expect(screen.getByText(/at least one digit/i)).toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: /show password/i });
    expect(toggle).toHaveClass('h-11', 'w-11');
    await user.click(toggle);
    expect(passwordInput).toHaveAttribute('type', 'text');

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should validate name, email format, password rules, and confirm password match', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'registerApi');
    renderRegister();

    await user.type(screen.getByLabelText(/^name$/i), 'A');
    await user.type(screen.getByLabelText(/^email$/i), 'bad-email');
    await user.type(screen.getByLabelText(/^password$/i), 'short');
    await user.type(screen.getByLabelText(/confirm password/i), 'mismatch');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    expect(screen.getByText(/name must be 2 to 60 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password does not meet all rules/i)).toBeInTheDocument();
    expect(screen.getByText(/passwords do not match/i)).toBeInTheDocument();
    expect(registerSpy).not.toHaveBeenCalled();
  });

  it('should update live password checklist indicators as password satisfies rules', async () => {
    const user = userEvent.setup();
    renderRegister();

    const lengthRule = screen.getByText(/8 to 72 characters/i);
    const letterRule = screen.getByText(/at least one letter/i);
    const digitRule = screen.getByText(/at least one digit/i);

    expect(lengthRule).toHaveAttribute('data-met', 'false');
    await user.type(screen.getByLabelText(/^password$/i), 'Pass1234');

    expect(lengthRule).toHaveAttribute('data-met', 'true');
    expect(letterRule).toHaveAttribute('data-met', 'true');
    expect(digitRule).toHaveAttribute('data-met', 'true');
  });

  it('should show 409 error under email field and never send role in register API call', async () => {
    const user = userEvent.setup();
    const registerSpy = vi.spyOn(authApi, 'registerApi').mockRejectedValue(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: new AxiosHeaders(),
        config: { headers: new AxiosHeaders() },
        data: { error: { code: 'EMAIL_ALREADY_REGISTERED', message: 'Email already registered' } },
      }),
    );

    renderRegister();
    await user.type(screen.getByLabelText(/^name$/i), 'Anas Ali');
    await user.type(screen.getByLabelText(/^email$/i), 'anas@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password1');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() =>
      expect(screen.getByLabelText(/^email$/i)).toHaveAccessibleDescription(
        'This email is already registered',
      ),
    );
    expect(registerSpy).toHaveBeenCalledWith({
      name: 'Anas Ali',
      email: 'anas@example.com',
      password: 'Password1',
    });
  });

  it('should log user in and redirect to dashboard upon successful registration', async () => {
    const user = userEvent.setup();
    vi.spyOn(authApi, 'registerApi').mockResolvedValue({
      user: {
        id: 'u-1',
        name: 'Anas Ali',
        email: 'anas@example.com',
        role: 'user',
        createdAt: '2026-12-20T10:00:00.000Z',
      },
      token: 'jwt-123',
    });

    renderRegister();
    await user.type(screen.getByLabelText(/^name$/i), 'Anas Ali');
    await user.type(screen.getByLabelText(/^email$/i), 'anas@example.com');
    await user.type(screen.getByLabelText(/^password$/i), 'Password1');
    await user.type(screen.getByLabelText(/confirm password/i), 'Password1');
    await user.click(screen.getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(screen.getByText('Dashboard Target')).toBeInTheDocument());
  });
});
