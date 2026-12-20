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
import { getDashboardSettings, patchSettings } from '@/lib/guildSettings';
import { dropAccessKeys, requireGuildManager } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { validateSettingsPatch } from '@/lib/validateSettings';
import { logAudit } from '@/lib/audit';
import { recordSettingsChange } from '@/lib/settingsHistory';
import { maskSettingsSecrets, restoreMaskedSecrets } from '@shared/secretsMask';

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const { guildId } = params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  try {
    return NextResponse.json(maskSettingsSecrets(getDashboardSettings(guildId)));
  } catch (error) {
    console.error('Error fetching guild settings:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const { guildId } = params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  if (!rateLimit(`settings:${clientIp(request)}`, 60, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  try {
    const rawUpdates = await request.json();

    const validation = validateSettingsPatch(rawUpdates);
    if (!validation.ok || !validation.data) {
      return NextResponse.json({ error: validation.error || 'Invalid settings payload' }, { status: 400 });
    }

    const updates = validation.data;
    delete updates._id;
    delete updates.guildId;
    // Written only by the bot (ids of the channels it created); the copy the page loaded would be stale.
    if (updates.modules && typeof updates.modules === 'object') delete (updates.modules as Record<string, unknown>).channelStatsState;

    const before = getDashboardSettings(guildId);
    restoreMaskedSecrets(before, updates);

    const safe = await dropAccessKeys(guildId, updates);
    // Same trail as PATCH /settings, so a change made here can be seen and reverted too.
    const actor = auth.session?.user?.email || auth.session?.user?.name || 'unknown';
    recordSettingsChange(guildId, actor, before, safe);
    const merged = patchSettings(guildId, safe);
    logAudit(guildId, actor, 'config_update', `Updated: ${Object.keys(safe).slice(0, 12).join(', ')}`);
    return NextResponse.json({ ...maskSettingsSecrets(merged), guildId });
  } catch (error) {
    console.error('Error updating guild settings:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
