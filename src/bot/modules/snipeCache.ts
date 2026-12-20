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

import { Message, PartialMessage } from 'discord.js';

export interface SnipedMessage {
  authorTag: string;
  authorAvatar: string;
  content: string;
  deletedAt: number;
  attachmentUrl?: string;
}

const TTL_MS = 10 * 60_000;
const snipes = new Map<string, SnipedMessage>();

export function recordDeletedMessage(message: Message | PartialMessage): void {
  if (!message.guild || message.author?.bot) return;
  const content = message.content?.trim() || '';
  const attachmentUrl = message.attachments?.first()?.url;
  if (!content && !attachmentUrl) return;

  snipes.set(message.channel.id, {
    authorTag: message.author?.username || 'Unknown',
    authorAvatar: message.author?.displayAvatarURL() || '',
    content: content.slice(0, 1500),
    deletedAt: Date.now(),
    attachmentUrl,
  });

  if (snipes.size > 1000) {
    const now = Date.now();
    for (const [k, v] of snipes) {
      if (now - v.deletedAt > TTL_MS) snipes.delete(k);
    }
  }
}

export function getSnipedMessage(channelId: string): SnipedMessage | null {
  const entry = snipes.get(channelId);
  if (!entry) return null;
  if (Date.now() - entry.deletedAt > TTL_MS) {
    snipes.delete(channelId);
    return null;
  }
  return entry;
}
