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

export const STAT_METRICS = [
  'members', 'humans', 'bots', 'online', 'voice', 'boosts', 'boostTier', 'channels', 'roles', 'bans'
] as const;
export type StatMetric = (typeof STAT_METRICS)[number];

export interface StatItem {
  metric: StatMetric;
  enabled: boolean;
  name: string;
}

export interface StatsConfig {
  categoryName: string;
  /** false: new counter channels are created at the top level, with no category. */
  useCategory: boolean;
  locked: boolean;
  intervalMinutes: number;
  items: StatItem[];
}

export const DEFAULT_NAMES: Record<StatMetric, string> = {
  members: '👥 Members: {count}',
  humans: '🙂 Humans: {count}',
  bots: '🤖 Bots: {count}',
  online: '🟢 Online: {count}',
  voice: '🔊 In voice: {count}',
  boosts: '💎 Boosts: {count}',
  boostTier: '🚀 Boost level: {count}',
  channels: '📺 Channels: {count}',
  roles: '🏷️ Roles: {count}',
  bans: '🔨 Banned: {count}'
};

const ON_BY_DEFAULT = new Set<StatMetric>(['members', 'online', 'bans']);

export const DEFAULT_INTERVAL_MINUTES = 30;
export const MIN_INTERVAL_MINUTES = 5; // Discord allows 2 channel renames per 10 minutes

/** Fill in whatever is missing so the bot and the dashboard always see every metric once, in a fixed order. */
export function normalizeStatsConfig(raw: any): StatsConfig {
  const given = new Map<string, any>();
  if (raw && Array.isArray(raw.items)) for (const it of raw.items) if (it && typeof it.metric === 'string') given.set(it.metric, it);

  const interval = Number(raw?.intervalMinutes);
  return {
    categoryName: String(raw?.categoryName ?? '').trim().slice(0, 90) || '📊 Server Stats',
    useCategory: raw?.useCategory !== false,
    locked: raw?.locked !== false,
    intervalMinutes: Math.min(1440, Math.max(MIN_INTERVAL_MINUTES, Number.isFinite(interval) && raw?.intervalMinutes !== '' && raw?.intervalMinutes !== null ? Math.round(interval) : DEFAULT_INTERVAL_MINUTES)),
    items: STAT_METRICS.map((metric) => {
      const it = given.get(metric);
      const name = typeof it?.name === 'string' ? it.name.trim().slice(0, 90) : '';
      return {
        metric,
        enabled: typeof it?.enabled === 'boolean' ? it.enabled : ON_BY_DEFAULT.has(metric),
        name: name || DEFAULT_NAMES[metric]
      };
    })
  };
}

/** Channel names are 1-100 characters; a template without {count} is used as it is. */
export function formatStatName(template: string, value: number | string): string {
  const text = String(template).replace(/\{count\}/gi, String(value)).trim().slice(0, 100);
  return text || String(value);
}
