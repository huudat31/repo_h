import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      borderRadius: { store: 'var(--store-radius)' },
      colors: {
        store: Object.fromEntries(['ink', 'muted', 'surface', 'panel', 'border', 'primary', 'primary-hover', 'sale'].map((token) => [token, `rgb(var(--store-${token}) / <alpha-value>)`])),
        primary: {
          50: '#eff6ff',
          100: '#dbeafe',
          500: '#3b82f6',
          600: '#2563eb',
          700: '#1d4ed8',
        },
      },
    },
  },
  plugins: [],
};

export default config;
