/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Surface scale
        'surface':                  '#f5f3ee',
        'surface-dim':              '#e7e2d9',
        'surface-bright':           '#faf9f6',
        'surface-container-lowest': '#fffefa',
        'surface-container-low':    '#f0ede6',
        'surface-container':        '#e9e5dc',
        'surface-container-high':   '#ded9cf',
        'surface-container-highest':'#d2ccc0',
        'surface-variant':          '#e4dfd5',
        'surface-tint':             '#205295',

        // On-surface
        'on-surface':               '#17202a',
        'on-surface-variant':       '#5d625f',
        'inverse-surface':          '#17202a',
        'inverse-on-surface':       '#f7f4ed',

        // Outline
        'outline':                  '#77766e',
        'outline-variant':          '#d9d4c9',
        'outline-subtle':           '#ebe7de',

        // Primary
        'primary':                  '#205295',
        'on-primary':               '#ffffff',
        'primary-container':        '#17406f',
        'on-primary-container':     '#f5f7ff',
        'primary-fixed':            '#dce9f8',
        'primary-fixed-dim':        '#b8cde8',
        'on-primary-fixed':         '#10294a',
        'on-primary-fixed-variant': '#205295',
        'inverse-primary':          '#b8cde8',

        // Secondary
        'secondary':                '#515f74',
        'on-secondary':             '#ffffff',
        'secondary-container':      '#d5e3fc',
        'on-secondary-container':   '#57657a',
        'secondary-fixed':          '#d5e3fc',
        'secondary-fixed-dim':      '#b9c7df',
        'on-secondary-fixed':       '#0d1c2e',
        'on-secondary-fixed-variant':'#3a485b',

        // Tertiary
        'tertiary':                 '#824500',
        'on-tertiary':              '#ffffff',
        'tertiary-container':       '#a65900',
        'on-tertiary-container':    '#ffede1',
        'tertiary-fixed':           '#ffdcc3',
        'tertiary-fixed-dim':       '#ffb77d',
        'on-tertiary-fixed':        '#2f1500',
        'on-tertiary-fixed-variant':'#6e3900',

        // Error
        'error':                    '#ba1a1a',
        'on-error':                 '#ffffff',
        'error-container':          '#ffdad6',
        'on-error-container':       '#93000a',

        // Background
        'background':               '#f8f9ff',
        'on-background':            '#0b1c30',
      },
      borderRadius: {
        DEFAULT: '0.25rem',
        lg:      '0.5rem',
        xl:      '0.75rem',
        '2xl':   '1rem',
        full:    '9999px',
      },
      spacing: {
        'space-xs': '0.25rem',
        'space-sm': '0.5rem',
        'space-md': '1rem',
        'space-lg': '1.5rem',
        'space-xl': '2rem',
        'gutter':   '1rem',
        'margin':   '1.5rem',
      },
      fontFamily: {
        sans:         ['Manrope', 'ui-sans-serif', 'system-ui'],
        'headline-lg':['Source Serif 4', 'Georgia', 'serif'],
        'body-md':    ['Manrope'],
        'label-sm':   ['Manrope'],
      },
      fontSize: {
        'headline-lg': ['32px', { lineHeight: '40px', fontWeight: '600' }],
        'body-md':     ['16px', { lineHeight: '24px', fontWeight: '400' }],
        'label-sm':    ['12px', { lineHeight: '16px', fontWeight: '500' }],
      },
      boxShadow: {
        'card': '0 1px 1px rgba(23, 32, 42, .04), 0 8px 24px -18px rgba(23, 32, 42, .24)',
        'card-hover': '0 12px 32px -20px rgba(23, 32, 42, .32)',
        'subtle': '0 1px 2px rgba(23, 32, 42, .06)',
        'glow': '0 0 20px -3px rgba(32, 82, 149, 0.22)',
        'glow-emerald': '0 0 16px -2px rgba(16, 185, 129, 0.22)',
      },
    },
  },
  safelist: [
    // Status badge dynamic classes
    'bg-primary-fixed', 'text-primary',
    'bg-surface-container-highest',
    'bg-surface-container-high',
    'bg-amber-50', 'text-amber-800',
    'bg-purple-50', 'text-purple-700',
    'bg-surface-container', 'text-secondary',
    'bg-emerald-50', 'text-emerald-700',
    // Score colors
    'text-primary-container',
  ],
  plugins: [],
}
