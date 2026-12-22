/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        petlink: {
          green: {
            50: '#F0F9F3',
            100: '#E1EFE6',
            200: '#C2DFCE',
            300: '#95C7A9',
            400: '#63AA7B',
            500: '#3D8C57',
            600: '#2E7D47', // Principal CTA
            700: '#246538',
            800: '#1B4D2B',
            900: '#1E3F2A', // Footer y Hero CTAs
            950: '#142B1D',
          },
          mint: '#E8F5EE',
          sage: '#E1EFE6',
          sand: {
            50: '#FAF8F5',
            100: '#F5EFEB', // Alert banner
            200: '#EAE1D7',
          },
          amber: {
            50: '#FFFDF5',
            100: '#FEF3C7', // Se busca badge
            800: '#92400E',
            900: '#78350F',
          },
          gray: {
            surface: '#F9FAFB',
            muted: '#6B7280',
            border: '#E5E7EB',
            heading: '#111827',
          }
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'Roboto', 'sans-serif'],
      },
      borderRadius: {
        '2xl': '1rem',
        '3xl': '1.5rem',
      }
    },
  },
  plugins: [],
}
