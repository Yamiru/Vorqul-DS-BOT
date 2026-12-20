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
import { ORDER_PANEL } from '@shared/orders';
import { applyDesign } from '@shared/panelDesign';

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;

  if (!rateLimit(`write:${clientIp(request)}`, 15, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return NextResponse.json({ error: 'Bot token not configured' }, { status: 500 });

  try {
    const { channel } = await request.json();
    if (!channel) return NextResponse.json({ error: 'Panel channel is required' }, { status: 400 });

    const saved: any = getDashboardSettings(guildId)?.orders;
    if (!saved?.enabled || !(saved?.staffRoleId || saved?.staffRoleIds?.length) || !saved?.logChannelId) {
      return NextResponse.json({ error: 'Turn orders on, pick a staff role and a log channel, and save first.' }, { status: 400 });
    }
    if (!(await verifyChannelInGuild(guildId, channel, botToken))) {
      return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
    }

    const { id, label, emoji } = ORDER_PANEL.button;
    const response = await fetch(`https://discord.com/api/v10/channels/${channel}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(applyDesign({
        embeds: [{
          title: ORDER_PANEL.title,
          description: ORDER_PANEL.description,
          color: 0x14707a,
          fields: ORDER_PANEL.fields,
        }],
        components: [{ type: 1, components: [{ type: 2, style: 1, custom_id: id, label, emoji: { name: emoji } }] }],
      }, saved.design)),
    });

    if (!response.ok) {
      console.error('Discord API error:', await response.json().catch(() => response.status));
      return NextResponse.json({ error: 'Discord refused the message. Check the bot permissions in that channel.' }, { status: response.status });
    }

    logAudit(guildId, auth.session?.user?.email || auth.session?.user?.name || 'unknown', 'orders_deploy', `Posted an order panel to #${channel}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error posting the order panel:', error);
    return NextResponse.json({ error: 'Failed to post the order panel' }, { status: 500 });
  }
}
