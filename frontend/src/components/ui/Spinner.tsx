export interface SpinnerProps {
  size?: 'sm' | 'md';
  label?: string;
}

export function Spinner({ size = 'md', label = 'Loading' }: SpinnerProps) {
  const dimension = size === 'sm' ? 'h-4 w-4 border-2' : 'h-6 w-6 border-2';

  return (
    <span
      role="status"
      aria-label={label}
      className={`inline-block shrink-0 animate-spin rounded-full border-current border-r-transparent ${dimension}`}
    />
  );
}
