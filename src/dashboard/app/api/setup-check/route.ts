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
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { requestIsHttps } from '@/lib/requestProtocol';
import { evaluateSetup, callbackUrl, isSetupCheckBlocked } from '@/lib/setupCheck';

export const dynamic = 'force-dynamic';

const CACHE_MS = 60_000;
let cache: { expires: number; tokenValid: boolean | null; secretValid: boolean | null; applicationId: string | null; redirectUris: string[] | null } | null = null;

async function probeDiscord() {
  const now = Date.now();
  if (cache && now < cache.expires) return cache;

  const token = (process.env.DISCORD_TOKEN || '').trim();
  const clientId = (process.env.DISCORD_CLIENT_ID || '').trim();
  const secret = (process.env.DISCORD_CLIENT_SECRET || '').trim();

  let tokenValid: boolean | null = null;
  let applicationId: string | null = null;
  let redirectUris: string[] | null = null;
  if (token) {
    try {
      const res = await fetch('https://discord.com/api/v10/applications/@me', {
        headers: { Authorization: `Bot ${token}` },
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) {
        const app: any = await res.json();
        tokenValid = true;
        applicationId = typeof app?.id === 'string' ? app.id : null;
        redirectUris = Array.isArray(app?.redirect_uris) ? app.redirect_uris.map(String) : null;
      } else if (res.status === 401) {
        tokenValid = false;
      }
    } catch {
      tokenValid = null;
    }
  }

  let secretValid: boolean | null = null;
  if (clientId && secret) {
    try {
      const res = await fetch('https://discord.com/api/v10/oauth2/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Authorization: 'Basic ' + Buffer.from(`${clientId}:${secret}`).toString('base64')
        },
        body: 'grant_type=client_credentials&scope=identify',
        signal: AbortSignal.timeout(5000)
      });
      if (res.ok) secretValid = true;
      else if (res.status === 401) secretValid = false;
    } catch {
      secretValid = null;
    }
  }

  cache = { expires: now + CACHE_MS, tokenValid, secretValid, applicationId, redirectUris };
  return cache;
}

export async function GET(request: NextRequest) {
  if (isSetupCheckBlocked()) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }
  if (!rateLimit(`setup-check:${clientIp(request)}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || request.nextUrl.host;
  const origin = `${requestIsHttps(request.headers, request.nextUrl.protocol) ? 'https' : 'http'}://${host}`;
  const probe = await probeDiscord();

  const checks = evaluateSetup({ env: process.env, origin, ...probe });
  let expectedOrigin = origin;
  try {
    if (process.env.NEXTAUTH_URL) expectedOrigin = new URL(process.env.NEXTAUTH_URL).origin;
  } catch {
    expectedOrigin = origin;
  }

  return NextResponse.json({ checks, redirectUri: callbackUrl(expectedOrigin) });
}
