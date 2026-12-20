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
import { verifyKey } from '@/lib/apiKeys';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { loadRows } from '@/lib/tables';

function bearer(req: NextRequest): string {
  const h = req.headers.get('authorization') || '';
  return h.toLowerCase().startsWith('bearer ') ? h.slice(7).trim() : '';
}

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const gid = params.guildId;
  if (!rateLimit(`apiv1:${clientIp(request)}`, 60, 60_000)) {
    return NextResponse.json({ error: 'Rate limit exceeded' }, { status: 429 });
  }
  if (!verifyKey(gid, bearer(request))) {
    return NextResponse.json({ error: 'Invalid or missing API key' }, { status: 401 });
  }

  const daily = await loadRows('analytics_daily', gid);
  const last30 = daily.sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(-30);
  const sum = (k: string) => last30.reduce((s, r) => s + (r[k] || 0), 0);

  const roles = await loadRows('analytics_roles', gid);
  const memberTotal = roles.length ? Math.max(...roles.map(r => r.member_total || 0)) : null;

  return NextResponse.json({
    guildId: gid,
    memberTotal,
    period: 'last_30_days',
    totals: {
      messages: sum('messages'),
      joins: sum('joins'),
      leaves: sum('leaves'),
      commands: sum('commands'),
      voiceMinutes: sum('voice_minutes')
    },
    generatedAt: new Date().toISOString()
  });
}
