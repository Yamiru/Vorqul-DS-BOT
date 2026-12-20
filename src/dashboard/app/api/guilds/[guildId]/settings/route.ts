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
import { dropAccessKeys, requireGuildAccess, requireGuildAdmin } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';
import { validateSettingsPatch } from '@/lib/validateSettings';
import { recordSettingsChange } from '@/lib/settingsHistory';
import { filterToKeys, keysForSections } from '@shared/panelAccess';
import { expandShortcodes } from '@shared/emoji';
import { fetchGuildEmojis } from '@/lib/guildEmojis';
import { maskSettingsSecrets, restoreMaskedSecrets } from '@shared/secretsMask';

export async function GET(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const { guildId } = params;
  const auth = await requireGuildAccess(guildId);
  if (!auth.ok) return auth.response!;

  try {
    const settings = maskSettingsSecrets(getDashboardSettings(guildId));
    if (!auth.sections) {
      const admin = (await requireGuildAdmin(guildId)).ok;
      return NextResponse.json(admin ? settings : { ...settings, _canEditAccess: false });
    }

    const visible = filterToKeys(settings, keysForSections(auth.sections));
    return NextResponse.json({
      ...visible,
      guildId,
      language: settings.language,
      modules: settings.modules,
      _access: { sections: auth.sections },
      _canEditAccess: false
    });
  } catch (error) {
    console.error('Error fetching settings:', error);
    return NextResponse.json({ error: 'Failed to fetch settings' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const { guildId } = params;
  const auth = await requireGuildAccess(guildId);
  if (!auth.ok) return auth.response!;

  if (!rateLimit(`settings:${clientIp(request)}`, 60, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  try {
    const rawBody = await request.json();

    const validation = validateSettingsPatch(rawBody);
    if (!validation.ok || !validation.data) {
      return NextResponse.json({ error: validation.error || 'Invalid settings payload' }, { status: 400 });
    }

    let body = validation.data;
    delete body._id;
    delete body.guildId;
    delete body._access;
    delete body._canEditAccess;
    // Written only by the bot (ids of the channels it created); the copy the page loaded would be stale.
    if (body.modules && typeof body.modules === 'object') delete (body.modules as Record<string, unknown>).channelStatsState;
    if (auth.sections) body = filterToKeys(body, keysForSections(auth.sections));
    body = await dropAccessKeys(guildId, body);

    if (/:\w{2,32}:/.test(JSON.stringify(body))) body = expandShortcodes(body, await fetchGuildEmojis(guildId));

    const before = getDashboardSettings(guildId);
    restoreMaskedSecrets(before, body);
    const actor = auth.session?.user?.email || auth.session?.user?.name || 'unknown';
    recordSettingsChange(guildId, actor, before, body);

    const merged = patchSettings(guildId, body);
    const changed = Object.keys(body).slice(0, 12).join(', ');
    logAudit(guildId, actor, 'config_update', changed ? `Updated: ${changed}` : 'Updated settings');
    console.log(`[Settings] Updated for guild ${guildId}, language: ${merged.language}`);
    return NextResponse.json({ success: true, language: merged.language });
  } catch (error) {
    console.error('Error updating settings:', error);
    return NextResponse.json({ error: 'Failed to update settings' }, { status: 500 });
  }
}
