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

import { botText } from '../../utils/customTexts.js';
import { Guild, GuildMember, Message, PermissionFlagsBits, TextChannel } from 'discord.js';
import { publicTranscriptLink } from './publicTranscript.js';
import { logger } from '../../utils/logger.js';

const MAX_MESSAGES = 1000;

export function supportRoleIds(settings: any): string[] {
  const tickets = settings?.tickets || {};
  const ids = new Set<string>(Array.isArray(tickets.supportRoles) ? tickets.supportRoles.map(String) : []);
  for (const cat of Array.isArray(tickets.categories) ? tickets.categories : []) {
    for (const id of Array.isArray(cat?.supportRoles) ? cat.supportRoles : []) ids.add(String(id));
  }
  return [...ids];
}

export function isTicketStaff(member: GuildMember | null | undefined, settings: any): boolean {
  if (!member) return false;
  if (member.permissions.has(PermissionFlagsBits.ManageChannels)) return true;
  return supportRoleIds(settings).some((id) => member.roles.cache.has(id));
}

export function canUseTicket(member: GuildMember | null | undefined, settings: any, ownerId?: string | null): boolean {
  if (!member) return false;
  return (!!ownerId && member.id === ownerId) || isTicketStaff(member, settings);
}

function describe(message: Message): string {
  const parts: string[] = [];
  if (message.content) parts.push(message.content.replace(/\r?\n/g, '\n    '));
  for (const embed of message.embeds) {
    const bits = [embed.title, embed.description, ...embed.fields.map((f) => `${f.name}: ${f.value}`)].filter(Boolean);
    if (bits.length) parts.push(`[embed] ${bits.join(' | ').replace(/\r?\n/g, ' ')}`);
  }
  for (const attachment of message.attachments.values()) parts.push(`[file] ${attachment.url}`);
  return parts.join('\n    ') || '[no text content]';
}

export async function buildTicketTranscript(channel: TextChannel, byTag: string, closed: boolean) {
  const collected: Message[] = [];
  let before: string | undefined;
  while (collected.length < MAX_MESSAGES) {
    const amount = Math.min(100, MAX_MESSAGES - collected.length);
    const batch = await channel.messages.fetch({ limit: amount, before });
    collected.push(...batch.values());
    if (batch.size < amount) break;
    before = collected[collected.length - 1].id;
  }
  collected.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const lines = collected.map((m) => `[${m.createdAt.toISOString()}] ${m.author.tag}: ${describe(m)}`);
  const text = [
    `# Ticket transcript: ${channel.name}`,
    `Server: ${channel.guild.name} (${channel.guild.id})`,
    `${closed ? 'Closed' : 'Generated'} by: ${byTag}`,
    `Generated: ${new Date().toISOString()}`,
    `Messages: ${collected.length}${collected.length >= MAX_MESSAGES ? ` (the newest ${MAX_MESSAGES} only)` : ''}`,
    '', '---', '',
    ...lines,
  ].join('\n');
  return { text, count: collected.length, name: `transcript-${channel.name}.txt` };
}

export type TranscriptResult = { ok: true; link: string | null } | { ok: false; reason: string };

const NEEDED: [bigint, string][] = [
  [PermissionFlagsBits.ViewChannel, 'View Channel'],
  [PermissionFlagsBits.SendMessages, 'Send Messages'],
  [PermissionFlagsBits.AttachFiles, 'Attach Files'],
];

export async function dmTicketTranscript(guild: Guild, channel: TextChannel, settings: any, ownerId: string | null | undefined, byTag: string): Promise<void> {
  if (settings?.tickets?.dmTranscript !== true || !ownerId) return;
  try {
    const owner = await guild.client.users.fetch(ownerId);
    const transcript = await buildTicketTranscript(channel, byTag, true);
    await owner.send({
      content: botText(guild.id, 'tickets.dmTranscript', { channel: channel.name, server: guild.name }),
      files: [{ attachment: Buffer.from(transcript.text, 'utf-8'), name: transcript.name }],
      allowedMentions: { parse: [] },
    });
  } catch (error) {
    logger.debug(`ticket transcript DM failed: ${(error as Error)?.message || error}`);
  }
}

export async function postTicketTranscript(guild: Guild, channel: TextChannel, settings: any, byTag: string, byId: string): Promise<TranscriptResult> {
  const targetId = settings?.tickets?.transcriptChannel;
  if (!targetId) return { ok: false, reason: 'No transcript channel is set in the dashboard (Tickets).' };

  try {
    const target = await guild.channels.fetch(String(targetId)).catch(() => null);
    if (!target || !target.isTextBased() || !('send' in target)) {
      return { ok: false, reason: 'The transcript channel no longer exists.' };
    }

    const me = guild.members.me;
    const missing = me
      ? NEEDED.filter(([flag]) => !target.permissionsFor(me)?.has(flag)).map(([, name]) => name)
      : [];
    if (missing.length) return { ok: false, reason: `I am missing ${missing.join(', ')} in <#${target.id}>.` };

    const readable = me ? channel.permissionsFor(me)?.has(PermissionFlagsBits.ReadMessageHistory) : true;
    if (!readable) return { ok: false, reason: `I cannot read the history of <#${channel.id}> (Read Message History).` };

    const transcript = await buildTicketTranscript(channel, byTag, true);
    const link = await publicTranscriptLink(channel, byTag, settings);
    await (target as TextChannel).send({
      content: `📝 Transcript for **${channel.name}** (${transcript.count} messages, closed by <@${byId}>)${link ? `\n🔗 ${link}` : ''}`,
      files: [{ attachment: Buffer.from(transcript.text, 'utf-8'), name: transcript.name }],
      allowedMentions: { parse: [] },
    });
    return { ok: true, link };
  } catch (error) {
    logger.warn(`ticket transcript failed: ${(error as Error)?.message || error}`);
    return { ok: false, reason: 'Discord refused the transcript message. Check my permissions in the transcript channel.' };
  }
}
