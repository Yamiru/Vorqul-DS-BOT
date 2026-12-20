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

import ms from 'ms';
import { GuildMember, PermissionFlagsBits, PermissionsBitField } from 'discord.js';

const DANGEROUS_ROLE_PERMISSIONS: Record<string, bigint> = {
  Administrator: PermissionFlagsBits.Administrator,
  'Ban Members': PermissionFlagsBits.BanMembers,
  'Kick Members': PermissionFlagsBits.KickMembers,
  'Manage Guild': PermissionFlagsBits.ManageGuild,
  'Manage Roles': PermissionFlagsBits.ManageRoles,
  'Manage Channels': PermissionFlagsBits.ManageChannels,
  'Manage Webhooks': PermissionFlagsBits.ManageWebhooks,
  'Manage Messages': PermissionFlagsBits.ManageMessages,
  'Manage Guild Expressions': PermissionFlagsBits.ManageGuildExpressions,
  'Moderate Members': PermissionFlagsBits.ModerateMembers,
  'Mention Everyone': PermissionFlagsBits.MentionEveryone,
};

export function getDangerousRolePermissions(permissions: PermissionsBitField | bigint | string): string[] {
  const bits = new PermissionsBitField(permissions as any);
  return Object.entries(DANGEROUS_ROLE_PERMISSIONS)
    .filter(([, flag]) => bits.has(flag))
    .map(([name]) => name);
}

/** Why this member may not offer `role` as a self-assignable role (above the bot or above their own top role), or null. */
export function roleHierarchyProblem(
  guild: { ownerId: string; members: { me: { roles: { highest: { position: number } } } | null } },
  member: { id: string; roles: unknown } | null,
  role: { position: number }
): string | null {
  const me = guild.members.me;
  if (me && role.position >= me.roles.highest.position) return 'That role is above my highest role, so I cannot assign it.';
  const top = (member?.roles as any)?.highest?.position;
  if (member && member.id !== guild.ownerId && typeof top === 'number' && role.position >= top) {
    return 'That role is not below your highest role.';
  }
  return null;
}

/**
 * For roles the bot hands out on its own. Dashboard delegates can pick those roles,
 * so one with moderator or admin rights would let them promote themselves.
 */
/** Gives the reward roles earned at `level` and removes the others unless rewards stack. */
export async function syncLevelRoles(
  member: GuildMember,
  config: { roleRewards: { level: number; roleId: string }[]; stackRoles: boolean },
  level: number
): Promise<void> {
  const earned = config.roleRewards.filter((reward) => reward.level <= level);
  if (earned.length === 0) return;

  const keep = config.stackRoles ? earned : [earned[earned.length - 1]];
  const keepIds = new Set(keep.map((reward) => reward.roleId));

  for (const reward of keep) {
    if (!member.roles.cache.has(reward.roleId)) await addSafeRole(member, reward.roleId);
  }
  if (config.stackRoles) return;
  for (const reward of config.roleRewards) {
    if (!keepIds.has(reward.roleId) && member.roles.cache.has(reward.roleId)) await member.roles.remove(reward.roleId);
  }
}

export async function addSafeRole(member: GuildMember, roleId: string, reason?: string): Promise<void> {
  const role = member.guild?.roles.cache.get(roleId);
  const dangerous = role?.permissions ? getDangerousRolePermissions(role.permissions) : [];
  if (dangerous.length > 0) {
    throw new Error(`Refusing to auto-assign role ${role!.name}: it has ${dangerous.join(', ')}`);
  }
  await member.roles.add(roleId, reason);
}

export function parseTime(input: string): number | null {
  const parsed = ms(input);
  return parsed !== undefined ? parsed : null;
}

export function formatDuration(milliseconds: number): string {
  const seconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (days > 0) {
    return `${days}d ${hours % 24}h`;
  }
  if (hours > 0) {
    return `${hours}h ${minutes % 60}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${seconds % 60}s`;
  }
  return `${seconds}s`;
}

export function formatNumber(num: number): string {
  return new Intl.NumberFormat('en-US').format(num);
}

export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency
  }).format(amount);
}

export function formatPercentage(value: number, decimals = 2): string {
  return `${value >= 0 ? '+' : ''}${value.toFixed(decimals)}%`;
}

export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength - 3) + '...';
}

export function chunk<T>(array: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < array.length; i += size) {
    chunks.push(array.slice(i, i + size));
  }
  return chunks;
}

export function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function isValidUrl(string: string): boolean {
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
}

export function escapeMarkdown(text: string): string {
  return text.replace(/([*_`~|\\])/g, '\\$1');
}

export function progressBar(current: number, total: number, length = 10): string {
  const progress = Math.round((current / total) * length);
  const empty = length - progress;
  return '█'.repeat(progress) + '░'.repeat(empty);
}

export function ordinal(n: number): string {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}

export function relativeTime(date: Date): string {
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  if (diff < 60000) return 'just now';
  if (diff < 3600000) return `${Math.floor(diff / 60000)} minutes ago`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)} hours ago`;
  if (diff < 604800000) return `${Math.floor(diff / 86400000)} days ago`;
  return date.toLocaleDateString();
}

export const discordTimestamp = {
  short: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:t>`,
  long: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:T>`,
  shortDate: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:d>`,
  longDate: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:D>`,
  shortDateTime: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:f>`,
  longDateTime: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:F>`,
  relative: (date: Date) => `<t:${Math.floor(date.getTime() / 1000)}:R>`
};
