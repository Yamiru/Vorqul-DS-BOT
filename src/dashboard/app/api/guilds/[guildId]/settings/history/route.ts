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
import { dropAccessKeys, requireGuildManager, sameOrigin } from '@/lib/guildAuth';
import { getDashboardSettings, replaceSettingsKeys } from '@/lib/guildSettings';
import { getSettingsHistoryEntry, listSettingsHistory, recordSettingsChange } from '@/lib/settingsHistory';
import { logAudit } from '@/lib/audit';
import { rateLimit, clientIp } from '@/lib/rateLimit';

export async function GET(_request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;
  return NextResponse.json({ history: listSettingsHistory(guildId) });
}

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  if (!sameOrigin(request)) return NextResponse.json({ error: 'cross_origin' }, { status: 403 });
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;
  if (!rateLimit(`settings-revert:${clientIp(request)}`, 10, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const entry = getSettingsHistoryEntry(guildId, String(body?.id || ''));
  if (!entry) return NextResponse.json({ error: 'not_found' }, { status: 404 });

  const before = getDashboardSettings(guildId);
  const actor = auth.session?.user?.email || auth.session?.user?.name || 'unknown';
  const restore = await dropAccessKeys(guildId, entry.before);
  recordSettingsChange(guildId, actor, before, restore);
  replaceSettingsKeys(guildId, restore);
  logAudit(guildId, actor, 'config_revert', `Reverted: ${Object.keys(restore).slice(0, 12).join(', ')}`);

  return NextResponse.json({ success: true, keys: Object.keys(restore) });
}
