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

import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { isSetupCheckBlocked } from '@/lib/setupCheck';
import { buildEnvFileContent, writeEnvFileExclusive } from '@/lib/setupEnv';
import { sameOrigin } from '@/lib/guildAuth';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  if (process.env.VORQUL_SETUP_MODE !== '1' || isSetupCheckBlocked()) {
    return NextResponse.json({ error: 'Setup is locked.' }, { status: 404 });
  }

  if (!sameOrigin(request)) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  const given = Buffer.from(request.headers.get('x-setup-token') || '');
  const want = Buffer.from(process.env.VORQUL_SETUP_TOKEN || '');
  if (!want.length || given.length !== want.length || !crypto.timingSafeEqual(given, want)) {
    return NextResponse.json(
      { error: 'Invalid setup token. Use the one printed in the server console.' },
      { status: 403 }
    );
  }

  if (!rateLimit(`setup-save:${clientIp(request)}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
    }
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const built = buildEnvFileContent(body);
  if (!built.ok) {
    return NextResponse.json({ error: (built as { error: string }).error }, { status: 400 });
  }

  try {
    writeEnvFileExclusive((built as { content: string }).content);
  } catch (err: any) {
    if (err?.code === 'EEXIST') {
      return NextResponse.json({ error: 'Setup is already completed (.env exists).' }, { status: 404 });
    }
    return NextResponse.json({ error: 'Failed to write .env file.' }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
