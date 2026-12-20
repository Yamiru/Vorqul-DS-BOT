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

import { Client, EmbedBuilder, GuildMember, TextChannel } from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { GuildSettings } from '../../utils/models.js';
import { addSafeRole } from '../../utils/helpers.js';
import { logger } from '../../utils/logger.js';

interface TeamRow {
  name: string;
  roles: string[] | string;
  points: number;
}

interface TeamSettingsRow {
  guild_id: string;
  log_channel_id?: string | null;
  stats_channel_id?: string | null;
  interval_minutes?: number;
  last_posted_at?: string | null;
  auto_points_enabled?: boolean | number;
  points_per_messages?: number;
  voice_role_id?: string | null;
  voice_min_minutes?: number;
}

function normalizeRoles(raw: unknown): string[] {
  if (Array.isArray(raw)) return [...new Set(raw.map(String).filter(Boolean))];
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? [...new Set(parsed.map(String).filter(Boolean))] : [];
    } catch {
      return [];
    }
  }
  return [];
}

export async function buildTeamLeaderboardEmbed(guildId: string): Promise<EmbedBuilder | null> {
  const teams = await getDatabase().find<TeamRow>('teams', { guild_id: guildId }, { orderBy: 'points DESC' });
  if (teams.length === 0) return null;

  const medals = ['🥇', '🥈', '🥉'];
  const lines = teams.map((t, i) => {
    const roles = normalizeRoles(t.roles);
    const roleMentions = roles.length ? roles.map((id) => `<@&${id}>`).join(', ') : '*no roles*';
    return `${medals[i] || `**#${i + 1}**`} **${t.name}** — **${Number(t.points) || 0} pts**\n└ Roles: ${roleMentions}`;
  });

  return new EmbedBuilder()
    .setColor(0xf59e0b)
    .setTitle('🏆 Team Leaderboard')
    .setDescription(lines.join('\n\n').slice(0, 4096))
    .setTimestamp();
}

export async function logTeamChange(client: Client, guildId: string, description: string): Promise<void> {
  try {
    const cfg = await getDatabase().findOne<TeamSettingsRow>('team_settings', { guild_id: guildId });
    if (!cfg?.log_channel_id) return;
    const guild = client.guilds.cache.get(guildId);
    const ch = guild?.channels.cache.get(cfg.log_channel_id) as TextChannel | undefined;
    if (!ch || !('send' in ch)) return;

    await ch.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('🏆 Team Change Log')
          .setDescription(description)
          .setTimestamp(),
      ],
    });
  } catch (error) {
    logger.debug('teamReporter: logTeamChange failed', error);
  }
}

export async function postTeamStats(client: Client, guildId: string, channelId?: string | null): Promise<boolean> {
  try {
    const db = getDatabase();
    const cfg = await db.findOne<TeamSettingsRow>('team_settings', { guild_id: guildId });
    const targetId = channelId || cfg?.stats_channel_id || cfg?.log_channel_id;
    if (!targetId) return false;

    const guild = client.guilds.cache.get(guildId);
    const ch = guild?.channels.cache.get(targetId) as TextChannel | undefined;
    if (!ch || !('send' in ch)) return false;

    const embed = await buildTeamLeaderboardEmbed(guildId);
    if (!embed) return false;

    await ch.send({ embeds: [embed] });
    await db.upsert(
      'team_settings',
      { guild_id: guildId, last_posted_at: new Date().toISOString() },
      ['guild_id']
    );
    return true;
  } catch (error) {
    logger.debug('teamReporter: postTeamStats failed', error);
    return false;
  }
}

let statsTimer: NodeJS.Timeout | null = null;

export function startTeamStatsScheduler(client: Client): void {
  if (statsTimer) return;

  statsTimer = setInterval(async () => {
    try {
      const configs = await getDatabase().find<TeamSettingsRow>('team_settings', {});
      const now = Date.now();
      for (const cfg of configs) {
        const mins = Number(cfg.interval_minutes) || 0;
        if (mins <= 0) continue;
        const targetChannel = cfg.stats_channel_id || cfg.log_channel_id;
        if (!targetChannel) continue;

        const last = cfg.last_posted_at ? Date.parse(cfg.last_posted_at) : 0;
        if (!last || now - last >= mins * 60_000) {
          await postTeamStats(client, cfg.guild_id, targetChannel);
        }
      }
    } catch (error) {
      logger.debug('teamReporter: scheduler error', error);
    }
  }, 60_000);
  statsTimer.unref?.();
}

const activityMsgCounts = new Map<string, number>();

export async function awardTeamActivityPoint(guildId: string, member: GuildMember | null): Promise<void> {
  if (!member || member.user.bot) return;
  try {
    const db = getDatabase();
    const cfg = await db.findOne<TeamSettingsRow>('team_settings', { guild_id: guildId });
    if (!cfg?.auto_points_enabled) return;
    const gs = await GuildSettings.findOne({ guildId }).catch(() => null);
    if (gs?.modules?.teams === false) return;

    const threshold = Math.max(5, Number(cfg.points_per_messages) || 25);
    const key = `${guildId}:${member.id}`;
    const count = (activityMsgCounts.get(key) || 0) + 1;
    if (count < threshold) {
      activityMsgCounts.set(key, count);
      if (activityMsgCounts.size > 10_000) activityMsgCounts.clear();
      return;
    }
    activityMsgCounts.set(key, 0);

    const teams = await db.find<TeamRow>('teams', { guild_id: guildId });
    for (const tm of teams) {
      const roles = normalizeRoles(tm.roles);
      if (roles.some((rid) => member.roles.cache.has(rid))) {
        await db.increment('teams', { points: 1 }, { guild_id: guildId, name: tm.name });
      }
    }
  } catch (error) {
    logger.debug('teamReporter: awardTeamActivityPoint failed', error);
  }
}

export async function checkVoiceRewardRole(member: GuildMember | null, guildId: string): Promise<void> {
  if (!member || member.user.bot) return;
  try {
    const db = getDatabase();
    const cfg = await db.findOne<TeamSettingsRow>('team_settings', { guild_id: guildId });
    const roleId = cfg?.voice_role_id;
    const minMinutes = Number(cfg?.voice_min_minutes) || 0;
    if (!roleId || minMinutes <= 0 || member.roles.cache.has(roleId)) return;

    const stat = await db.findOne<{ total_time?: number }>('voice_stats', {
      guild_id: guildId,
      user_id: member.id,
    });
    if (Math.floor((Number(stat?.total_time) || 0) / 60) < minMinutes) return;

    const role = member.guild.roles.cache.get(roleId);
    if (role) {
      await addSafeRole(member, role.id, `Reached ${minMinutes} voice minutes`).catch(() => {});
    }
  } catch (error) {
    logger.debug('teamReporter: checkVoiceRewardRole failed', error);
  }
}
