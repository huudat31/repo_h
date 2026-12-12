import type { Config } from 'tailwindcss';

const storeTokens = [
  'primary',
  'primary-hover',
  'secondary',
  'accent',
  'accent-ink',
  'surface',
  'panel',
  'subtle',
  'ink',
  'muted',
  'border',
  'border-strong',
  'success',
  'warning',
  'error',
  'sale',
] as const;

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      borderRadius: {
        store: 'var(--store-radius)',
      },
      colors: {
        store: Object.fromEntries(
          storeTokens.map((token) => [token, `rgb(var(--store-${token}) / <alpha-value>)`]),
        ),
        primary: {
          50: '#f3f7f4',
          100: '#e9efe8',
          200: '#d0dfd4',
          500: '#356b56',
          600: '#254d3d',
          700: '#1b3d30',
          800: '#143025',
        },
      },
    },
  },
  plugins: [],
};

export default config;
