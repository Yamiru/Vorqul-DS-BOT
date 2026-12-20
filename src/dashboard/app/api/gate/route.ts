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


import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { requestIsHttps } from '@/lib/requestProtocol';
import { dashboardIsRestricted } from '@/lib/auth';
import { readVersion } from '@shared/version';

import { GATE_COOKIE, gateToken } from '@/lib/gate';

export async function GET() {
  return NextResponse.json({
    enabled: !!(process.env.DASHBOARD_PASSWORD || ''),
    restricted: dashboardIsRestricted(),
    version: readVersion()
  });
}

export async function POST(req: NextRequest) {
  const password = process.env.DASHBOARD_PASSWORD || '';

  if (!password) return NextResponse.json({ ok: true });

  if (!rateLimit(`gate:${clientIp(req)}`, 20, 60_000) || !rateLimit('gate:global', 300, 60_000)) {
    return NextResponse.json({ ok: false, error: 'Too many attempts, slow down and try again in a minute.' }, { status: 429 });
  }

  let submitted: string;
  try {
    const body = await req.json();
    submitted = String(body?.password || '');
  } catch {
    submitted = '';
  }

  const a = Buffer.from(submitted);
  const b = Buffer.from(password);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);

  if (!ok) return NextResponse.json({ ok: false }, { status: 401 });

  const isHttps = requestIsHttps(req.headers, req.nextUrl.protocol);

  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, await gateToken(password), {
    httpOnly: true,
    sameSite: 'lax',
    secure: isHttps,
    path: '/',
    maxAge: 60 * 60 * 24 * 30
  });
  return res;
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(GATE_COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
  return res;
}
