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


const SEALED = Object.freeze({
  product: 'Vorqul DS BOT',
  site: 'https://vorqul.com',
  footer: 'vorqul.com',
  author: 'Yamiru',
  repo: 'https://github.com/Yamiru/Vorqul-DS-BOT',
  version: '2.0.0'
});

const instance = (process.env.NEXT_PUBLIC_BRAND_NAME || '').trim().slice(0, 40);

export const brand = Object.freeze({
  ...SEALED,
  instance,
  name: instance ? `${instance} · ${SEALED.product}` : SEALED.product,
  tagline:
    process.env.NEXT_PUBLIC_BRAND_TAGLINE ||
    'Sign in with Discord to access the dashboard'
});
