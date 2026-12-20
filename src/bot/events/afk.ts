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

import { Client, Events, Message } from 'discord.js';
import { AfkStatus, GuildSettings } from '../../utils/models.js';
import { isModuleEnabled } from '../../shared/settingsSchema.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';

const GRACE_MS = 10_000;
const MAX_MENTIONS_CHECKED = 5;
const NO_PINGS = { parse: [] as never[], repliedUser: false };

async function handle(message: Message): Promise<void> {
  if (message.author.bot || !message.guild) return;
  const guildId = message.guild.id;

  const settings = await GuildSettings.findOne({ guildId });
  if (!isModuleEnabled(settings, 'afk', true)) return;

  const own: any = await AfkStatus.findOne({ guildId, odId: message.author.id });
  if (own && Date.now() - new Date(own.created_at || 0).getTime() > GRACE_MS) {
    await AfkStatus.deleteOne({ guildId, odId: message.author.id });
    const reply = await message.reply({ content: 'Welcome back, your AFK status was removed.', allowedMentions: NO_PINGS }).catch(() => null);
    if (reply) setTimeout(() => { reply.delete().catch(suppress('afk')); }, 5000);
  }

  const mentioned = [...message.mentions.users.values()]
    .filter((u) => u.id !== message.author.id && !u.bot)
    .slice(0, MAX_MENTIONS_CHECKED);
  const lines: string[] = [];
  for (const user of mentioned) {
    const status: any = await AfkStatus.findOne({ guildId, odId: user.id });
    if (!status) continue;
    const since = Math.floor(new Date(status.created_at || Date.now()).getTime() / 1000);
    lines.push(`💤 **${user.username}** is AFK: ${String(status.reason || 'AFK').slice(0, 200)} (<t:${since}:R>)`);
  }
  if (lines.length > 0) {
    await message.reply({ content: lines.join('\n'), allowedMentions: NO_PINGS }).catch(suppress('afk'));
  }
}

export default function registerAfk(client: Client): void {
  client.on(Events.MessageCreate, (message) => {
    handle(message).catch((error) => logger.debug('afk: suppressed error', error));
  });
}
