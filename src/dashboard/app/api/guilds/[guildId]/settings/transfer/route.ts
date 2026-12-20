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
import { requireGuildAdmin } from '@/lib/guildAuth';
import { getDashboardSettings, patchSettings } from '@/lib/guildSettings';
import { validateSettingsPatch } from '@/lib/validateSettings';
import { recordSettingsChange } from '@/lib/settingsHistory';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';
import { remapIds, type IdNames } from '@shared/support';

// Never moved: who may use this panel, and the webhook address with its secret.
const SKIP = ['guildId', '_id', 'managerRoleId', 'panelAccess', 'webhooks'];

const portable = (settings: Record<string, any>) =>
  Object.fromEntries(Object.entries(settings).filter(([key]) => !SKIP.includes(key)));

/** Channel and role ids of a server with the names used to match them elsewhere. */
async function idNames(guildId: string): Promise<IdNames | null> {
  const get = async (path: string) => {
    const res = await fetch(`https://discord.com/api/v10/guilds/${guildId}/${path}`, {
      headers: { Authorization: `Bot ${process.env.DISCORD_TOKEN}` },
      cache: 'no-store',
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok ? res.json() : null;
  };
  const [channels, roles] = await Promise.all([get('channels').catch(() => null), get('roles').catch(() => null)]);
  if (!channels || !roles) return null;
  return Object.fromEntries([
    ...channels.map((c: any) => [c.id, `channel ${c.type} ${c.name}`]),
    ...roles.map((r: any) => [r.id, `role ${r.name}`]),
  ]);
}

const unreachable = () => NextResponse.json({ error: 'Could not read the channels and roles of this server.' }, { status: 502 });

export async function GET(_request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildAdmin(guildId);
  if (!auth.ok) return auth.response!;

  const names = await idNames(guildId);
  if (!names) return unreachable();
  const body = JSON.stringify({ type: 'vorqul-settings', version: 1, names, settings: portable(getDashboardSettings(guildId)) }, null, 2);
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="vorqul-settings-${guildId}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildAdmin(guildId);
  if (!auth.ok) return auth.response!;
  if (!rateLimit(`settings-transfer:${clientIp(request)}`, 5, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  const file = await request.json().catch(() => null);
  if (file?.type !== 'vorqul-settings' || !file.settings || !file.names) {
    return NextResponse.json({ error: 'This is not a Vorqul settings file.' }, { status: 400 });
  }
  const names = await idNames(guildId);
  if (!names) return unreachable();

  const validation = validateSettingsPatch(portable(remapIds(file.settings, file.names, names) as Record<string, any>));
  if (!validation.ok || !validation.data) {
    return NextResponse.json({ error: validation.error || 'Invalid settings' }, { status: 400 });
  }

  const actor = auth.session?.user?.email || auth.session?.user?.name || 'unknown';
  recordSettingsChange(guildId, actor, getDashboardSettings(guildId), validation.data);
  patchSettings(guildId, validation.data);
  logAudit(guildId, actor, 'settings_import', 'Imported settings from a file');
  return NextResponse.json({ success: true });
}
