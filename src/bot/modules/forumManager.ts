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

import { Client, Events, ForumChannel, ThreadChannel } from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';

interface ForumRuleRow {
  guild_id: string;
  channel_id: string;
  auto_tags: Record<string, string> | string;
  stale_days: number;
}

function parseTags(raw: unknown): Record<string, string> {
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw as Record<string, string>;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
      return {};
    }
  }
  return {};
}

let staleTimer: NodeJS.Timeout | null = null;

export function startForumManager(client: Client): void {
  client.on(Events.ThreadCreate, async (thread: ThreadChannel, newlyCreated: boolean) => {
    if (!newlyCreated || !thread.guildId || !thread.parentId) return;
    const parent = thread.parent;
    if (!parent || !(parent instanceof ForumChannel)) return;

    try {
      const rule = await getDatabase().findOne<ForumRuleRow>('forum_rules', {
        guild_id: thread.guildId,
        channel_id: parent.id,
      });
      if (!rule) return;

      const autoTags = parseTags(rule.auto_tags);
      const titleLower = thread.name.toLowerCase();
      const matchedTagIds: string[] = [];

      for (const [keyword, tagName] of Object.entries(autoTags)) {
        if (!titleLower.includes(keyword.toLowerCase())) continue;
        const tag = parent.availableTags.find((t) => t.name.toLowerCase() === tagName.toLowerCase());
        if (tag && !thread.appliedTags.includes(tag.id)) {
          matchedTagIds.push(tag.id);
        }
      }

      if (matchedTagIds.length > 0) {
        const next = [...new Set([...thread.appliedTags, ...matchedTagIds])].slice(0, 5);
        await thread.setAppliedTags(next).catch(() => {});
      }
    } catch (error) {
      logger.debug('forumManager: ThreadCreate failed', error);
    }
  });

  if (staleTimer) return;
  staleTimer = setInterval(async () => {
    try {
      const rules = await getDatabase().find<ForumRuleRow>('forum_rules', {});
      const now = Date.now();
      for (const rule of rules) {
        const days = Number(rule.stale_days) || 0;
        if (days <= 0) continue;
        const guild = client.guilds.cache.get(rule.guild_id);
        const ch = guild?.channels.cache.get(rule.channel_id);
        if (!ch || !(ch instanceof ForumChannel)) continue;

        const active = await ch.threads.fetchActive().catch(() => null);
        if (!active) continue;
        const cutoff = now - days * 86_400_000;
        for (const thread of active.threads.values()) {
          if (thread.archived || thread.locked) continue;
          const lastActivity = thread.lastMessage?.createdTimestamp || thread.createdTimestamp || now;
          if (lastActivity < cutoff) {
            await thread.send(`🔒 Automatically archived after **${days} days** of inactivity.`).catch(() => {});
            await thread.setArchived(true, 'Stale forum thread').catch(() => {});
          }
        }
      }
    } catch (error) {
      logger.debug('forumManager: stale check failed', error);
    }
  }, 60 * 60_000);
  staleTimer.unref?.();
}
