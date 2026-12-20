/*!
 * Vorqul DS BOT
 * Author:  Yamiru
 * Email:   soulstrikedevs@gmail.com
 * Project: https://vorqul.com
 * Repo:    https://github.com/Yamiru/Vorqul-DS-BOT
 *
 * Copyright (c) Yamiru.com All rights reserved.
 * Proprietary software. Reading and running this file is permitted only as
 * stated in LICENSE. Copying, modification, and redistribution are prohibited.
 * Keep this header and LICENSE intact.
 */

const path = require('path');

// The class names are old, the values follow the theme variables in globals.css.
const palette = {
  dark: 'var(--surface)', darker: 'var(--bg)', light: 'var(--raised)', lighter: 'var(--border)',
  blurple: 'var(--accent)', green: 'var(--ok)', yellow: 'var(--warn)', red: 'var(--danger)',
  fuchsia: 'var(--link)', white: 'var(--text)', text: 'var(--text)', muted: 'var(--muted)',
};

module.exports = {
  darkMode: 'class',

  content: [
    path.join(__dirname, 'app/**/*.{js,ts,jsx,tsx,mdx}'),
    path.join(__dirname, 'components/**/*.{js,ts,jsx,tsx,mdx}'),
  ],
  safelist: [
    { pattern: /^(bg|text|border|hover:bg|hover:text|focus:border|placeholder)-discord-(dark|darker|light|lighter|blurple|green|yellow|red|fuchsia|white|text|muted)$/ },
    'bg-opacity-80', 'hover:bg-opacity-80', 'focus:outline-none',
  ],
  theme: {
    extend: {
      colors: { discord: palette },
      fontFamily: { sans: ['var(--font)'] },
    },
  },
  plugins: [],
};
