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

export const PANEL_SECTIONS: Record<string, string[]> = {
  welcome: ['welcomeChannel', 'welcomeMessage', 'welcomeEmbed', 'welcomeDM', 'welcomeCard', 'goodbyeChannel', 'goodbyeMessage', 'goodbyeEmbed', 'autoRole'],
  automod: ['automod', 'antiraid'],
  logging: ['logs', 'logChannels'],
  warnings: ['warningActions', 'immunityRoles', 'moderation'],
  appeals: ['appealInfo'],
  leveling: ['leveling'],
  economy: ['economy'],
  tickets: ['tickets'],
  orders: ['orders'],
  modmail: ['modmail'],
  suggestions: ['suggestions'],
  starboard: ['starboard'],
  counting: ['counting'],
  reputation: ['reputation'],
  birthday: ['birthday'],
  confessions: ['confessions'],
  giveaways: ['giveaways'],
  tempchannels: ['tempChannels'],
  autoresponse: ['autoResponses'],
  feeds: ['feeds', 'autoPublish'],
  tags: ['tags'],
  reminders: ['reminders'],
  sticky: ['sticky'],
  verification: ['verification'],
  reactionroles: ['reactionRoles', 'savedReactionRoles'],
  socials: ['socials'],
  games: ['games'],
  crypto: ['crypto', 'stocks'],
  applications: ['applications'],
};

export interface PanelAccessRule {
  roleId: string;
  sections: string[];
}

const SNOWFLAKE = /^\d{5,25}$/;

export function cleanRules(input: unknown): PanelAccessRule[] {
  if (!Array.isArray(input)) return [];
  const out: PanelAccessRule[] = [];
  for (const raw of input.slice(0, 50)) {
    const roleId = String((raw as any)?.roleId ?? '');
    if (!SNOWFLAKE.test(roleId)) continue;
    const sections = Array.isArray((raw as any)?.sections)
      ? [...new Set<string>((raw as any).sections.map((s: unknown) => String(s)))].filter((s) => s in PANEL_SECTIONS)
      : [];
    out.push({ roleId, sections });
  }
  return out;
}

export function sectionsFor(rules: unknown, roleIds: Iterable<string>): string[] {
  const roles = new Set(roleIds);
  const sections = new Set<string>();
  for (const rule of cleanRules(rules)) {
    if (!roles.has(rule.roleId)) continue;
    for (const s of rule.sections) sections.add(s);
  }
  return [...sections];
}

export function keysForSections(sections: string[]): Set<string> {
  const keys = new Set<string>();
  for (const s of sections) for (const k of PANEL_SECTIONS[s] || []) keys.add(k);
  return keys;
}

export function filterToKeys(body: Record<string, unknown>, allowed: Set<string>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) if (allowed.has(key)) out[key] = value;
  return out;
}

export function changedKeys(before: Record<string, unknown>, after: Record<string, unknown>): string[] {
  return Object.keys(after).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
}

export interface HistoryEntry {
  id: string;
  guild_id: string;
  actor: string;
  at: string;
  keys: string[];
  before: Record<string, unknown>;
}

export const HISTORY_PER_GUILD = 20;
export const HISTORY_MAX_VALUE_BYTES = 100_000;

export function pruneHistory(rows: HistoryEntry[], guildId: string): HistoryEntry[] {
  const mine = rows.filter((r) => r.guild_id === guildId);
  const drop = new Set(mine.slice(0, Math.max(0, mine.length - HISTORY_PER_GUILD)).map((r) => r.id));
  return rows.filter((r) => !drop.has(r.id));
}

export function snapshotKeys(before: Record<string, unknown>, keys: string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const k of keys) {
    const text = JSON.stringify(before[k] ?? null);
    if (text.length <= HISTORY_MAX_VALUE_BYTES) out[k] = before[k];
  }
  return out;
}
