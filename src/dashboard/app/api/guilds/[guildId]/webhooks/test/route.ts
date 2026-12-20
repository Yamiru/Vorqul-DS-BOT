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
import { requireGuildManager } from '@/lib/guildAuth';
import { getDashboardSettings } from '@/lib/guildSettings';
import { assertPublicUrl, safePostJson } from '@shared/safeUrl';
import { vorqulUserAgent } from '@shared/vorqul';

export async function POST(_request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const auth = await requireGuildManager(params.guildId);
  if (!auth.ok) return auth.response!;

  const settings: any = getDashboardSettings(params.guildId);
  const wh = settings?.webhooks;
  if (!wh?.url) {
    return NextResponse.json({ ok: false, error: 'No webhook URL configured.' }, { status: 400 });
  }

  const bodyObj = {
    event: 'test',
    guildId: params.guildId,
    timestamp: new Date().toISOString(),
    data: { message: 'This is a test event from your Vorqul dashboard.' }
  };
  const raw = JSON.stringify(bodyObj);

  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'User-Agent': vorqulUserAgent('webhook-test') };
  if (wh.secret) headers['X-Vorqul-Signature'] = 'sha256=' + crypto.createHmac('sha256', wh.secret).update(raw).digest('hex');

  let target: URL;
  try {
    target = await assertPublicUrl(String(wh.url), { httpsOnly: true });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err?.message || 'Invalid webhook URL' }, { status: 400 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const res = await safePostJson(target, headers, raw);
    clearTimeout(timer);
    return NextResponse.json({ ok: res.ok, status: res.status });
  } catch {
    return NextResponse.json({ ok: false, error: 'Request failed' }, { status: 502 });
  }
}
