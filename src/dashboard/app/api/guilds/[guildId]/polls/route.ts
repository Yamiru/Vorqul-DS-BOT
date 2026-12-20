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
import { requireGuildManager, sameOrigin, verifyChannelInGuild } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';
import { buildPoll } from '@shared/panelDesign';

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await props.params;
  if (!sameOrigin(request)) return NextResponse.json({ error: 'cross_origin' }, { status: 403 });
  const auth = await requireGuildManager(guildId);
  if (!auth.ok) return auth.response!;
  if (!rateLimit(`write:${clientIp(request)}`, 15, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  const botToken = process.env.DISCORD_TOKEN;
  if (!botToken) return NextResponse.json({ error: 'Bot token not configured' }, { status: 500 });

  try {
    const body = await request.json();
    const channel = String(body?.channel || '');
    const payload = buildPoll(body || {});
    if (!channel || !payload) {
      return NextResponse.json({ error: 'Pick a channel, write a question and 2 to 10 answers.' }, { status: 400 });
    }
    if (!(await verifyChannelInGuild(guildId, channel, botToken))) {
      return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
    }

    const response = await fetch(`https://discord.com/api/v10/channels/${channel}/messages`, {
      method: 'POST',
      headers: { Authorization: `Bot ${botToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      console.error('Discord API error:', await response.json().catch(() => response.status));
      return NextResponse.json({ error: 'Discord refused the poll. Check the bot permissions in that channel.' }, { status: response.status });
    }

    logAudit(guildId, auth.session?.user?.email || auth.session?.user?.name || 'unknown', 'poll_create', `Posted a poll to #${channel}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error posting the poll:', error);
    return NextResponse.json({ error: 'Failed to post the poll' }, { status: 500 });
  }
}
