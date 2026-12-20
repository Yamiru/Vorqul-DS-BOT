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
import { requireGuildManager, verifyChannelInGuild } from '@/lib/guildAuth';
import { getDashboardSettings } from '@/lib/guildSettings';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';
import { applyDesign } from '@shared/panelDesign';
import { panelBase, type PanelKind } from '@/lib/panelBase';

const BUTTONS: Record<PanelKind, string> = {
  applications: 'apply_start',
  suggestions: 'suggest_start',
  appeals: 'appeal_start',
};

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string; kind: string }> }) {
  const { guildId, kind } = await props.params;
  if (!Object.hasOwn(BUTTONS, kind)) return NextResponse.json({ error: 'Unknown panel' }, { status: 404 });

  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  if (!rateLimit(`write:${clientIp(request)}`, 15, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return NextResponse.json({ error: 'Bot token not configured' }, { status: 500 });

  try {
    const settings: any = getDashboardSettings(guildId);
    const { title, description, button, color } = panelBase(kind as PanelKind, settings);
    let target: string;
    if (kind === 'appeals') {
      const body = await request.json().catch(() => ({}));
      target = String(body?.channel || '');
      if (!target || !settings?.moderation?.appealsChannel) {
        return NextResponse.json({ error: 'Pick the staff appeals channel and a panel channel, and save first.' }, { status: 400 });
      }
    } else {
      target = settings?.[kind]?.channel || '';
      if (!settings?.[kind]?.enabled || !target) {
        return NextResponse.json({ error: 'Turn it on, pick a channel and save first.' }, { status: 400 });
      }
    }
    if (!(await verifyChannelInGuild(guildId, target, botToken))) {
      return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
    }

    const response = await fetch(`https://discord.com/api/v10/channels/${target}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(applyDesign({
        embeds: [{ title, description, color }],
        components: [{ type: 1, components: [{ type: 2, style: 1, custom_id: BUTTONS[kind as PanelKind], label: button }] }],
      }, kind === 'appeals' ? settings?.appealInfo?.design : settings?.[kind]?.design)),
    });

    if (!response.ok) {
      console.error('Discord API error:', await response.json().catch(() => response.status));
      return NextResponse.json({ error: 'Discord refused the message. Check the bot permissions in that channel.' }, { status: response.status });
    }

    logAudit(guildId, auth.session?.user?.email || auth.session?.user?.name || 'unknown', `${kind}_panel`, `Posted the ${kind} panel to #${target}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error posting the panel:', error);
    return NextResponse.json({ error: 'Failed to post the panel' }, { status: 500 });
  }
}
