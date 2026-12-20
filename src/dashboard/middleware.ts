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

import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

import { GATE_COOKIE, gateToken, safeEqual } from './lib/gate';

const ALLOW_PREFIXES = ['/gate', '/api/gate', '/p/'];
const SETUP_ALLOW_PREFIXES = ['/setup', '/api/setup', '/api/setup-check', '/gate', '/api/gate'];
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isSameOriginRequest(req: NextRequest): boolean {
  const host = (req.headers.get('x-forwarded-host') || req.headers.get('host') || '').split(',')[0].trim().toLowerCase();
  if (!host) return false;
  const origin = req.headers.get('origin');
  if (origin) {
    try {
      return new URL(origin).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  const referer = req.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).host.toLowerCase() === host;
    } catch {
      return false;
    }
  }
  return false;
}

export async function middleware(req: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD || '';
  const { pathname } = req.nextUrl;

  if (
    MUTATING_METHODS.has(req.method) &&
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/auth/') &&
    !pathname.startsWith('/api/v1/') &&
    !isSameOriginRequest(req)
  ) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  if (password && !ALLOW_PREFIXES.some(p => pathname.startsWith(p))) {
    const cookie = req.cookies.get(GATE_COOKIE)?.value;
    const expected = await gateToken(password);

    if (!cookie || !safeEqual(cookie, expected)) {
      const url = req.nextUrl.clone();
      url.pathname = '/gate';
      url.searchParams.set('next', pathname + (req.nextUrl.search || ''));
      return NextResponse.redirect(url);
    }
  }

  if (process.env.VORQUL_SETUP_MODE === '1' && !SETUP_ALLOW_PREFIXES.some(p => pathname.startsWith(p))) {
    const url = req.nextUrl.clone();
    url.pathname = '/setup';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|map|txt|woff|woff2|ttf)$).*)']
};
