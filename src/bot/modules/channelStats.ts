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

import { ChannelType, Client, Guild, PermissionFlagsBits, VoiceChannel, CategoryChannel } from 'discord.js';
import { logger } from '../../utils/logger.js';
import { GuildSettings } from '../../utils/models.js';
import { suppress } from '../../utils/suppress.js';
import { getModuleConfig, moduleEnabled } from '../../shared/settingsSchema.js';
import { normalizeStatsConfig, formatStatName, StatMetric } from '../../shared/channelStats.js';

const TICK_MS = 60_000;
const MEMBER_FETCH_COOLDOWN_MS = 5 * 60_000;
const BAN_COUNT_TTL_MS = 15 * 60_000;

interface State {
  categoryId?: string;
  channels?: Record<string, string>;
}

const lastRename = new Map<string, number>();
const lastMemberFetch = new Map<string, number>();
const banCache = new Map<string, { at: number; count: number }>();
const warned = new Set<string>();

const presenceIntent = () => process.env.PRESENCE_INTENT === 'true';

function warnOnce(key: string, message: string) {
  if (warned.has(key)) return;
  warned.add(key);
  logger.warn(message);
}

async function countBans(guild: Guild): Promise<number | null> {
  const cached = banCache.get(guild.id);
  if (cached && Date.now() - cached.at < BAN_COUNT_TTL_MS) return cached.count;
  if (!guild.members.me?.permissions.has(PermissionFlagsBits.BanMembers)) {
    warnOnce(`${guild.id}:bans`, `[channelStats] ${guild.name}: the bot needs Ban Members to count banned users.`);
    return null;
  }
  try {
    let count = 0;
    let after: string | undefined;
    for (let page = 0; page < 20; page++) {
      const batch = await guild.bans.fetch({ limit: 1000, after });
      count += batch.size;
      if (batch.size < 1000) break;
      after = batch.last()?.user.id;
    }
    banCache.set(guild.id, { at: Date.now(), count });
    return count;
  } catch (error) {
    logger.warn(`[channelStats] ${guild.name}: could not count bans: ${(error as Error).message}`);
    return null;
  }
}

async function metricValue(guild: Guild, metric: StatMetric): Promise<number | null> {
  switch (metric) {
    case 'members':
      return guild.memberCount;
    case 'humans':
    case 'bots': {
      if (guild.members.cache.size < guild.memberCount && Date.now() - (lastMemberFetch.get(guild.id) || 0) >= MEMBER_FETCH_COOLDOWN_MS) {
        lastMemberFetch.set(guild.id, Date.now());
        await guild.members.fetch().catch(suppress('channelStats:members'));
      }
      const bots = guild.members.cache.filter((m) => m.user.bot).size;
      return metric === 'bots' ? bots : Math.max(0, guild.memberCount - bots);
    }
    case 'online':
      if (!presenceIntent()) return null; // without the Presence intent every count would be 0
      return guild.members.cache.filter((m) => ['online', 'idle', 'dnd'].includes(m.presence?.status ?? '')).size;
    case 'voice':
      return guild.voiceStates.cache.filter((v) => !!v.channelId).size;
    case 'boosts':
      return guild.premiumSubscriptionCount ?? 0;
    case 'boostTier':
      return guild.premiumTier ?? 0;
    case 'channels':
      return guild.channels.cache.size;
    case 'roles':
      return guild.roles.cache.size;
    case 'bans':
      return countBans(guild);
  }
}

async function syncGuild(client: Client, guild: Guild): Promise<void> {
  const settings: any = await GuildSettings.findOne({ guildId: guild.id });
  if (!settings || !moduleEnabled(settings.modules?.channelStats, false)) return;

  const me = guild.members.me;
  if (!me?.permissions.has(PermissionFlagsBits.ManageChannels)) {
    warnOnce(`${guild.id}:perm`, `[channelStats] ${guild.name}: the bot needs Manage Channels.`);
    return;
  }

  const cfg = normalizeStatsConfig(getModuleConfig(settings, 'channelStats'));
  const state: State = { ...(settings.modules?.channelStatsState || {}), channels: { ...(settings.modules?.channelStatsState?.channels || {}) } };
  let dirty = false;

  const overwrites = [
    { id: guild.roles.everyone.id, allow: [PermissionFlagsBits.ViewChannel], deny: cfg.locked ? [PermissionFlagsBits.Connect] : [] },
    { id: client.user!.id, allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.ManageChannels, PermissionFlagsBits.Connect] }
  ];

  let category = state.categoryId ? guild.channels.cache.get(state.categoryId) : undefined;
  if (category && category.type !== ChannelType.GuildCategory) category = undefined;
  if (cfg.useCategory && category && category.name !== cfg.categoryName && Date.now() - (lastRename.get(`${guild.id}:category`) || 0) >= cfg.intervalMinutes * 60_000) {
    lastRename.set(`${guild.id}:category`, Date.now());
    await category.setName(cfg.categoryName, 'Channel stats').catch(suppress('channelStats:category'));
  }

  // The category is made only when a counter has to be created. Counters that already exist are never
  // moved, so channels the owner took out of the category (or a deleted category) cause nothing new.
  const ensureCategory = async (): Promise<CategoryChannel | undefined> => {
    if (!cfg.useCategory) return undefined;
    if (category) return category as CategoryChannel;
    const made = await guild.channels
      .create({ name: cfg.categoryName, type: ChannelType.GuildCategory, position: 0, permissionOverwrites: overwrites, reason: 'Channel stats' })
      .catch((error) => {
        logger.warn(`[channelStats] ${guild.name}: could not create the category: ${(error as Error).message}`);
        return undefined;
      });
    if (made) {
      category = made;
      state.categoryId = made.id;
      dirty = true;
    }
    return made;
  };

  for (const item of cfg.items) {
    const existing = state.channels![item.metric] ? guild.channels.cache.get(state.channels![item.metric]) : undefined;

    if (!item.enabled) {
      if (state.channels![item.metric]) {
        // Only channels this module created are listed in the state, so only those are removed.
        if (existing) await existing.delete('Channel stats: switched off').catch(suppress('channelStats:delete'));
        delete state.channels![item.metric];
        dirty = true;
      }
      continue;
    }

    const value = await metricValue(guild, item.metric);
    if (value === null) continue;
    const name = formatStatName(item.name, value);

    if (!existing || existing.type !== ChannelType.GuildVoice) {
      const parent = await ensureCategory();
      if (cfg.useCategory && !parent) continue;
      const created = await guild.channels
        .create({ name, type: ChannelType.GuildVoice, ...(parent ? { parent } : {}), permissionOverwrites: overwrites, reason: 'Channel stats' })
        .catch((error) => {
          logger.warn(`[channelStats] ${guild.name}: could not create ${item.metric}: ${(error as Error).message}`);
          return undefined;
        });
      if (created) {
        state.channels![item.metric] = created.id;
        lastRename.set(`${guild.id}:${item.metric}`, Date.now());
        dirty = true;
      }
      continue;
    }

    const key = `${guild.id}:${item.metric}`;
    if (existing.name === name || Date.now() - (lastRename.get(key) || 0) < cfg.intervalMinutes * 60_000) continue;
    lastRename.set(key, Date.now());
    await (existing as VoiceChannel).setName(name, 'Channel stats').catch((error) => {
      logger.warn(`[channelStats] ${guild.name}: could not rename ${item.metric}: ${(error as Error).message}`);
    });
  }

  if (dirty) {
    // Re-read right before writing so a dashboard save made during this tick is not overwritten.
    const fresh: any = await GuildSettings.findOne({ guildId: guild.id });
    await GuildSettings.updateOne(
      { guildId: guild.id },
      { $set: { modules: { ...(fresh?.modules || settings.modules || {}), channelStatsState: state } } },
      { upsert: true }
    );
  }
}

export { syncGuild as _syncGuildForTests };

let timer: NodeJS.Timeout | null = null;
let running = false;

export function initChannelStats(client: Client): void {
  if (timer) clearInterval(timer);
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      for (const guild of client.guilds.cache.values()) {
        await syncGuild(client, guild).catch((error) => logger.warn(`[channelStats] ${guild.name}: ${(error as Error).message}`));
      }
    } finally {
      running = false;
    }
  };
  timer = setInterval(() => void tick(), TICK_MS);
  timer.unref?.();
  void tick();
  logger.info('Channel stats started');
}

export function stopChannelStats(): void {
  if (timer) clearInterval(timer);
  timer = null;
}
