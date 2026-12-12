import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',
      paper: 'var(--color-paper)',
      stock: 'var(--color-stock)',
      stub: 'var(--color-stub)',
      ink: 'var(--color-ink)',
      muted: 'var(--color-muted)',
      rule: 'var(--color-rule)',
      'field-edge': 'var(--color-field-edge)',
      accent: {
        DEFAULT: 'var(--color-accent)',
        hover: 'var(--color-accent-hover)',
        ink: 'var(--color-accent-ink)',
      },
      focus: 'var(--color-focus)',
      confirmed: {
        DEFAULT: 'var(--color-confirmed)',
        bg: 'var(--color-confirmed-bg)',
        border: 'var(--color-confirmed-border)',
      },
      cancelled: {
        DEFAULT: 'var(--color-cancelled)',
        bg: 'var(--color-cancelled-bg)',
        border: 'var(--color-cancelled-border)',
      },
      'low-stock': {
        DEFAULT: 'var(--color-low-stock)',
        bg: 'var(--color-low-stock-bg)',
        border: 'var(--color-low-stock-border)',
      },
    },
    boxShadow: {
      none: 'none',
    },
    fontFamily: {
      display: ['var(--font-display)'],
      body: ['var(--font-body)'],
    },
    fontSize: {
      xs: ['var(--text-xs)', { lineHeight: '1.4' }],
      sm: ['var(--text-sm)', { lineHeight: '1.4' }],
      base: ['var(--text-base)', { lineHeight: '1.5' }],
      lg: ['var(--text-lg)', { lineHeight: '1.25' }],
      xl: ['var(--text-xl)', { lineHeight: '1.14' }],
      '2xl': ['var(--text-2xl)', { lineHeight: '1.12' }],
    },
    borderRadius: {
      none: '0px',
      control: 'var(--radius-control)',
      ticket: 'var(--radius-ticket)',
      full: '9999px',
    },
    transitionTimingFunction: {
      out: 'var(--ease-out)',
      in: 'var(--ease-in)',
    },
    transitionDuration: {
      micro: 'var(--dur-micro)',
      short: 'var(--dur-short)',
      long: 'var(--dur-long)',
    },
    extend: {
      maxWidth: {
        container: '1360px',
        measure: '65ch',
        auth: '420px',
      },
    },
  },
  plugins: [],
};

export default config;
