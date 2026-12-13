import { type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Spinner } from './Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'ghost';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  loading?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-ink border border-accent hover:bg-accent-hover',
  secondary: 'bg-stock text-ink border border-field-edge hover:bg-stub',
  danger: 'bg-cancelled text-accent-ink border border-cancelled hover:opacity-90',
  ghost: 'bg-transparent text-ink border border-transparent hover:bg-stub',
};

export function Button({
  variant = 'primary',
  loading = false,
  disabled,
  className = '',
  type = 'button',
  children,
  ...rest
}: ButtonProps) {
  const isDisabled = Boolean(disabled || loading);

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={[
        'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control px-4 py-2 text-base font-semibold',
        'transition-[background-color,border-color,color,opacity,transform] duration-micro ease-out',
        'disabled:cursor-not-allowed disabled:opacity-55',
        VARIANT_CLASSES[variant],
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {loading && <Spinner size="sm" label="Loading" />}
      <span>{children}</span>
    </button>
  );
}
