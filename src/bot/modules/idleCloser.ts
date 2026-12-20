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

import { Client, EmbedBuilder, Guild, TextChannel } from 'discord.js';
import { mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import config from '../../config/config.json' with { type: 'json' };
import { GuildSettings, Order, Ticket } from '../../utils/models.js';
import { botText } from '../../utils/customTexts.js';
import { logger } from '../../utils/logger.js';
import { suppress } from '../../utils/suppress.js';
import { isModuleEnabled } from '../../shared/settingsSchema.js';
import { autoCloseConfig, idleAction } from '../../shared/support.js';
import { autoCloseOrder, orderConfig } from './orders.js';
import { buildTicketTranscript, dmTicketTranscript, postTicketTranscript } from './ticketTranscript.js';

const CHECK_MS = 60 * 60 * 1000;
// The footer is how the bot recognises its own reminder, so nothing extra is stored.
const MARK = 'auto-close';

async function channelOf(guild: Guild, id: string): Promise<TextChannel | null> {
  const channel = await guild.channels.fetch(id).catch(() => null);
  return channel?.isTextBased() ? (channel as TextChannel) : null;
}

async function decide(channel: TextChannel, openedAt: string | Date, cfg: ReturnType<typeof autoCloseConfig>) {
  let last = new Date(openedAt).getTime();
  let reminded = 0;
  for (const message of (await channel.messages.fetch({ limit: 100 })).values()) {
    if (!message.author.bot) last = Math.max(last, message.createdTimestamp);
    else if (message.author.id === channel.client.user.id && message.embeds[0]?.footer?.text === MARK) {
      reminded = Math.max(reminded, message.createdTimestamp);
    }
  }
  return idleAction(cfg, last, reminded, Date.now());
}

function remind(channel: TextChannel, userId: string, text: string) {
  return channel.send({
    content: `<@${userId}>`,
    embeds: [new EmbedBuilder().setColor(config.bot.embedColor as `#${string}`).setDescription(text).setFooter({ text: MARK })],
    allowedMentions: { users: [userId] },
  });
}

async function closeIdleTicket(channel: TextChannel, ticket: any, settings: any) {
  const guild = channel.guild;
  const botTag = channel.client.user.tag;
  // A copy goes to disk first: the channel is deleted, with or without a transcript channel.
  const transcript = await buildTicketTranscript(channel, botTag, true);
  const dir = join(process.env.DATA_PATH || './data', 'ticket-transcripts', guild.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `ticket-${ticket.ticketNumber}-${Date.now()}.txt`), transcript.text, 'utf-8');

  ticket.status = 'closed';
  ticket.closedBy = channel.client.user.id;
  ticket.closedAt = new Date();
  await ticket.save();

  // The ticket is already closed in the database and the copy is on disk, so a failed DM or post must not keep the channel open forever.
  await dmTicketTranscript(guild, channel, settings, ticket.odId, botTag).catch(suppress('idleCloser'));
  if (settings.tickets.transcriptChannel) await postTicketTranscript(guild, channel, settings, botTag, channel.client.user.id).catch(suppress('idleCloser'));
  await channel.delete('Ticket closed after inactivity');
}

export async function checkIdle(client: Client): Promise<void> {
  const settingsCache = new Map<string, any>();
  const settingsOf = async (guildId: string) => {
    if (!settingsCache.has(guildId)) settingsCache.set(guildId, await GuildSettings.findOne({ guildId }));
    return settingsCache.get(guildId);
  };

  for (const ticket of await Ticket.active()) {
    const guild = client.guilds.cache.get(ticket.guildId);
    if (!guild) continue;
    try {
      const settings = await settingsOf(guild.id);
      const cfg = autoCloseConfig(settings?.tickets?.autoClose);
      if (!cfg.enabled || !settings.tickets.enabled || !isModuleEnabled(settings, 'tickets', true)) continue;
      const channel = await channelOf(guild, ticket.channelId);
      if (!channel) continue;
      const action = await decide(channel, ticket.createdAt, cfg);
      if (action === 'remind') await remind(channel, ticket.odId, botText(guild.id, 'tickets.idleReminder', { days: cfg.remindDays, closeDays: cfg.closeDays }));
      if (action === 'close') await closeIdleTicket(channel, ticket, settings);
    } catch (error) {
      logger.warn(`Idle check of ticket #${ticket.ticketNumber} failed: ${(error as Error)?.message || error}`);
    }
  }

  for (const order of await Order.active()) {
    const guild = client.guilds.cache.get(order.guild_id);
    // Work in progress can be quiet for weeks, so it is never closed.
    if (!guild || order.status === 'in_progress') continue;
    try {
      const settings = await settingsOf(guild.id);
      const cfg = autoCloseConfig(settings?.orders?.autoClose);
      if (!cfg.enabled || !orderConfig(settings).enabled) continue;
      const channel = await channelOf(guild, order.channel_id);
      if (!channel) continue;
      const action = await decide(channel, order.created_at, cfg);
      if (action === 'remind') await remind(channel, order.customer_id, botText(guild.id, 'orders.idleReminder', { days: cfg.remindDays, closeDays: cfg.closeDays }));
      if (action === 'close') await autoCloseOrder(guild, order.number);
    } catch (error) {
      logger.warn(`Idle check of order #${order.number} failed: ${(error as Error)?.message || error}`);
    }
  }
}

export function startIdleCloser(client: Client): void {
  const timer = setInterval(() => { checkIdle(client).catch(suppress('idleCloser')); }, CHECK_MS);
  timer.unref?.();
}
