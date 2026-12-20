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

import type { TextChannel } from 'discord.js';
import { resolvePublicPages, saveTranscript } from '../../shared/publicPages.js';
import { logger } from '../../utils/logger.js';

export async function publicTranscriptLink(channel: TextChannel, closedBy: string, settings: any): Promise<string | null> {
  if (!resolvePublicPages(settings).transcripts) return null;
  // Without a public base URL the link would be a bare path nobody can open.
  if (!process.env.NEXTAUTH_URL) return null;

  try {
    const fetched = await channel.messages.fetch({ limit: 100 });
    const messages = [...fetched.values()].reverse().map((m) => ({
      at: m.createdAt.toISOString(),
      author: m.author.username,
      content: m.content.slice(0, 2000),
      attachments: [...m.attachments.values()].map((a) => a.url).slice(0, 10)
    }));

    const token = saveTranscript(process.env.DATA_PATH || './data', {
      guildId: channel.guildId,
      channelName: channel.name,
      closedBy,
      createdAt: new Date().toISOString(),
      messages
    });

    const base = (process.env.NEXTAUTH_URL || '').replace(/\/+$/, '');
    return `${base}/p/t/${token}`;
  } catch (error) {
    logger.warn(`public transcript failed: ${(error as Error)?.message || error}`);
    return null;
  }
}
