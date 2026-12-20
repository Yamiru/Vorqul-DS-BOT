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

import { parseCustomEmoji } from '@shared/emoji';
import { applyDesign, TICKET_PANEL } from '@shared/panelDesign';
import { NextRequest, NextResponse } from 'next/server';
import { requireGuildManager, verifyChannelInGuild } from '@/lib/guildAuth';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';

export async function POST(request: NextRequest, props: { params: Promise<{ guildId: string }> }) {
  const params = await props.params;
  const __auth = await requireGuildManager(params.guildId);
  if (!__auth.ok) return __auth.response!;

  if (!rateLimit(`write:${clientIp(request)}`, 15, 60_000)) {
    return NextResponse.json({ error: 'Too many requests, slow down.' }, { status: 429 });
  }

  try {
    const { guildId } = params;
    const botToken = process.env.DISCORD_TOKEN;

    if (!botToken) {
      return NextResponse.json({ error: 'Bot token not configured' }, { status: 500 });
    }

    const body = await request.json();
    const {
      panelChannel,
      panelTitle,
      panelDescription,
      panelColor,
      buttonText,
      categoryId,
      categories
    } = body;

    if (!panelChannel) {
      return NextResponse.json({ error: 'Panel channel is required' }, { status: 400 });
    }

    if (!(await verifyChannelInGuild(guildId, panelChannel, botToken))) {
      return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
    }

    const _c = panelColor ? parseInt(panelColor.replace('#', ''), 16) : TICKET_PANEL.color;
    const colorDecimal = Number.isNaN(_c) ? TICKET_PANEL.color : _c;

    const embed: any = {
      title: (panelTitle && panelTitle.trim()) || TICKET_PANEL.title,
      description: (panelDescription && panelDescription.trim()) || TICKET_PANEL.description,
      color: colorDecimal,
      footer: {
        text: TICKET_PANEL.footer
      },
      timestamp: new Date().toISOString()
    };

    const cats: any[] = Array.isArray(categories) ? categories.filter((c: any) => c && c.label) : [];
    let components: any[];

    if (cats.length > 0) {
      const rows: any[] = [];
      for (let i = 0; i < cats.length && rows.length < 5; i += 5) {
        const chunk = cats.slice(i, i + 5);
        rows.push({
          type: 1,
          components: chunk.map((c: any, j: number) => {
            const idx = i + j;
            const btn: any = {
              type: 2,
              style: 1,
              label: String(c.label).slice(0, 80),
              custom_id: `ticket_create_${guildId}_cat${idx}`
            };
            if (c.emoji && String(c.emoji).trim()) btn.emoji = parseCustomEmoji(String(c.emoji).trim()) || { name: String(c.emoji).trim() };
            return btn;
          })
        });
      }
      components = rows;
    } else {
      components = [
        {
          type: 1,
          components: [
            {
              type: 2,
              style: 1,
              label: (buttonText && buttonText.trim()) || TICKET_PANEL.button,
              custom_id: `ticket_create_${guildId}_${categoryId || 'default'}`
            }
          ]
        }
      ];
    }

    const response = await fetch(`https://discord.com/api/v10/channels/${panelChannel}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json'
      },
      // Category buttons have their own names.
      body: JSON.stringify(applyDesign({ embeds: [embed], components }, cats.length ? { ...body.design, button: '' } : body.design))
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Discord API error:', error);
      return NextResponse.json({ error: 'Failed to send message', details: error }, { status: response.status });
    }

    const message = await response.json();

    const actor = __auth.session?.user?.email || __auth.session?.user?.name || 'unknown';
    logAudit(guildId, actor, 'tickets_deploy', `Deployed a ticket panel to #${panelChannel}`);

    return NextResponse.json({
      success: true,
      messageId: message.id,
      channelId: panelChannel
    });
  } catch (error) {
    console.error('Error deploying ticket panel:', error);
    return NextResponse.json({ error: 'Failed to deploy ticket panel' }, { status: 500 });
  }
}
