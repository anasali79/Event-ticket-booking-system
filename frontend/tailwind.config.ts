import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      inherit: 'inherit',
      paper: 'var(--color-paper)',
      'paper-2': 'var(--color-paper-2)',
      'paper-3': 'var(--color-paper-3)',
      stock: 'var(--color-stock)',
      stub: 'var(--color-stub)',
      ink: 'var(--color-ink)',
      'ink-2': 'var(--color-ink-2)',
      muted: 'var(--color-muted)',
      rule: 'var(--color-rule)',
      'field-edge': 'var(--color-field-edge)',
      edge: 'var(--color-edge)',
      fringe: 'var(--color-fringe)',
      accent: {
        DEFAULT: 'var(--color-accent)',
        hover: 'var(--color-accent-hover)',
        deep: 'var(--color-accent-deep)',
        ink: 'var(--color-accent-ink)',
        2: 'var(--color-accent-2)',
        3: 'var(--color-accent-3)',
      },
      mint: {
        DEFAULT: 'var(--color-mint)',
        deep: 'var(--color-mint-deep)',
      },
      sand: 'var(--color-sand)',
      'hill-1': 'var(--color-hill-1)',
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
      card: 'var(--shadow-card)',
      'inset-input': 'var(--shadow-inset-input)',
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
      '2xl': ['var(--text-2xl)', { lineHeight: '1.08' }],
      section: ['var(--text-section)', { lineHeight: '1.06' }],
      display: ['var(--text-display)', { lineHeight: '1.04' }],
    },
    borderRadius: {
      none: '0px',
      control: 'var(--radius-control)',
      stock: 'var(--radius-stock)',
      ticket: 'var(--radius-ticket)',
      card: 'var(--radius-card)',
      full: '9999px',
    },
    transitionTimingFunction: {
      out: 'var(--ease-out)',
      in: 'var(--ease-in)',
      snap: 'var(--ease-snap)',
      spring: 'var(--ease-spring)',
    },
    transitionDuration: {
      micro: 'var(--dur-micro)',
      short: 'var(--dur-short)',
      long: 'var(--dur-long)',
    },
    extend: {
      maxWidth: {
        container: '1440px',
        measure: '65ch',
        auth: '440px',
      },
    },
  },
  plugins: [],
};

export default config;
