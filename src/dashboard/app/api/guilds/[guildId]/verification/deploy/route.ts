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
import { patchSettings } from '@/lib/guildSettings';
import { rateLimit, clientIp } from '@/lib/rateLimit';
import { logAudit } from '@/lib/audit';

const DEFAULT_COLOR = 5763719;
const DEFAULT_FOOTER = 'Vorqul DS BOT • Verification System';
const CHECK = '✅';

const str = (value: unknown, max: number) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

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
    const { channelId, roleId, color, type } = body;
    const format = body.format === 'text' ? 'text' : 'embed';
    const title = str(body.title, 256);
    const rulesTitle = str(body.rulesTitle, 256);
    const rulesText = str(body.rulesText, 3500);
    const buttonText = str(body.buttonText, 80);
    const footer = typeof body.footer === 'string' ? str(body.footer, 200) : DEFAULT_FOOTER;
    let message = str(body.message, 3500) || 'Click the button below to verify and gain access to the server.';

    if (!channelId) {
      return NextResponse.json({ error: 'Channel is required' }, { status: 400 });
    }
    if (!roleId) {
      return NextResponse.json({ error: 'Pick the role members get after verifying' }, { status: 400 });
    }

    if (!(await verifyChannelInGuild(guildId, channelId, botToken))) {
      return NextResponse.json({ error: 'Channel does not belong to this guild' }, { status: 403 });
    }

    const parsed = typeof color === 'string' && /^#?[0-9a-f]{6}$/i.test(color.trim()) ? parseInt(color.trim().replace('#', ''), 16) : DEFAULT_COLOR;

    if (type === 'captcha') message += '\n\nUse `/verify` to get your code, then send it with `/verify code:<your code>`.';

    let components: any[] = [];
    if (type === 'button' || !type) {
      components = [{
        type: 1,
        components: [{
          type: 2,
          style: 3,
          label: buttonText || 'Verify',
          custom_id: `verify_${guildId}_${roleId}`
        }]
      }];
    }

    const payload: any = { components, allowed_mentions: { parse: ['users', 'roles'] } };
    if (format === 'text') {
      const parts = [
        rulesTitle && `## ${rulesTitle}`, rulesText,
        title && `## ${title}`, message,
      ].filter(Boolean);
      payload.content = parts.join('\n\n').slice(0, 2000);
    } else {
      const embeds: any[] = [];
      if (rulesTitle || rulesText) {
        embeds.push({ title: rulesTitle || undefined, description: rulesText || undefined, color: parsed });
      }
      const verify: any = { title: title || 'Verification', description: message, color: parsed };
      if (footer) verify.footer = { text: footer };
      embeds.push(verify);
      payload.embeds = embeds;
    }

    const response = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      console.error('Discord API error:', error);
      return NextResponse.json({ error: 'Discord refused the message. Check the bot permissions in that channel.', details: error }, { status: response.status });
    }

    const msg = await response.json();

    if (type === 'reaction') {
      const reacted = await fetch(`https://discord.com/api/v10/channels/${channelId}/messages/${msg.id}/reactions/${encodeURIComponent(CHECK)}/@me`, {
        method: 'PUT',
        headers: { Authorization: `Bot ${botToken}` }
      });
      if (!reacted.ok) console.error('Could not add the verification reaction:', reacted.status);
    }

    patchSettings(guildId, {
      verification: { enabled: true, type: type || 'button', channelId, roleId, messageId: msg.id },
      modules: { verification: { enabled: true } },
    });

    const actor = __auth.session?.user?.email || __auth.session?.user?.name || 'unknown';
    logAudit(guildId, actor, 'verification_deploy', `Deployed a verification panel to #${channelId}`);

    return NextResponse.json({
      success: true,
      messageId: msg.id,
      channelId
    });
  } catch (error) {
    console.error('Error deploying verification:', error);
    return NextResponse.json({ error: 'Failed to deploy verification' }, { status: 500 });
  }
}
