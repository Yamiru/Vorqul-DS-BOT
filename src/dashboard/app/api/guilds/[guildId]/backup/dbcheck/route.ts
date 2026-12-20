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
import { requireBotOwner } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';
import { openStore, dataPath } from '@/lib/dbStore';
import { checkDatabase, repairDatabase } from '../../../../../../../shared/dbCheck';

// The database is shared by all servers, so only a bot owner may check or repair it.
async function guard(request: NextRequest, guildId: string, limit: number) {
  if (!/^\d{5,25}$/.test(guildId)) return { response: NextResponse.json({ error: 'Invalid guild id' }, { status: 400 }) };
  const auth = await requireBotOwner(guildId, request);
  if (!auth.ok) return { response: auth.response! };
  if (!rateLimit(`dbcheck:${clientIp(request)}`, limit, 60_000)) {
    return { response: NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 }) };
  }
  const store = openStore();
  if (!store) return { response: NextResponse.json({ error: 'unsupported', message: 'The panel can check JSON and MySQL storage only.' }, { status: 409 }) };
  return { store, actor: auth.session?.user?.email || auth.session?.user?.name || 'unknown' };
}

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const g = await guard(request, guildId, 10);
  if (!g.store) return g.response;
  try {
    return NextResponse.json(await checkDatabase(g.store), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('dbcheck failed:', error);
    return NextResponse.json({ error: 'check_failed' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const g = await guard(request, guildId, 3);
  if (!g.store) return g.response;
  try {
    const result = await repairDatabase(g.store, dataPath());
    logAudit(guildId, g.actor!, 'database_repair', `Database repair: ${result.fixed.length} problem type(s) fixed, ${result.remaining.length} left`);
    return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    console.error('dbrepair failed:', error);
    return NextResponse.json({ error: 'repair_failed' }, { status: 500 });
  }
}
