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

import { ActionRowBuilder, ButtonBuilder, ButtonStyle, Client, EmbedBuilder, TextChannel } from 'discord.js';
import { CronJob } from 'cron';
import { getDatabase } from '../../utils/database.js';
import { i18n } from '../../utils/i18n.js';
import { logger } from '../../utils/logger.js';

export const REMIND_BEFORE_MS = 15 * 60_000;
const ANSWERS = ['going', 'maybe', 'no'] as const;
export type Answer = (typeof ANSWERS)[number];

// Accepts "90m", "3h", "2d" from now, or "YYYY-MM-DD HH:MM" in UTC. Returns null for anything else or a past time.
export function parseStart(input: string, now = Date.now()): Date | null {
  const text = input.trim().toLowerCase();
  const relative = /^(\d{1,4})\s*(m|h|d)$/.exec(text);
  let time = NaN;

  if (relative) {
    time = now + Number(relative[1]) * { m: 60_000, h: 3_600_000, d: 86_400_000 }[relative[2] as 'm' | 'h' | 'd'];
  } else {
    const absolute = /^(\d{4}-\d\d-\d\d)[ t](\d\d:\d\d)$/.exec(text);
    if (absolute) {
      time = Date.parse(`${absolute[1]}T${absolute[2]}:00Z`);
      // Date.parse rolls 31 February over to March.
      if (!Number.isNaN(time) && !new Date(time).toISOString().startsWith(absolute[1])) return null;
    }
  }

  return Number.isNaN(time) || time <= now ? null : new Date(time);
}

export function usersWith(row: any, answer: Answer): string[] {
  return Object.entries(row.rsvps || {}).filter(([, value]) => value === answer).map(([id]) => id);
}

function userList(ids: string[]): string {
  if (ids.length === 0) return '-';
  const shown = ids.slice(0, 30).map(id => `<@${id}>`).join(' ');
  return ids.length > 30 ? `${shown} +${ids.length - 30}` : shown;
}

export function eventEmbed(row: any, guildId: string): EmbedBuilder {
  const unix = Math.floor(new Date(row.starts_at).getTime() / 1000);
  const embed = new EmbedBuilder()
    .setTitle(`📅 ${row.name}`)
    .setColor(0x1a8c99)
    .addFields({ name: i18n.t('events.startsField', guildId), value: `<t:${unix}:F> (<t:${unix}:R>)` });

  if (row.description) embed.setDescription(row.description);

  for (const answer of ANSWERS) {
    const ids = usersWith(row, answer);
    embed.addFields({ name: `${i18n.t(`events.button.${answer}`, guildId)} (${ids.length})`, value: userList(ids), inline: true });
  }
  return embed;
}

export function eventButtons(guildId: string): ActionRowBuilder<ButtonBuilder> {
  const styles = { going: ButtonStyle.Success, maybe: ButtonStyle.Secondary, no: ButtonStyle.Danger };
  return new ActionRowBuilder<ButtonBuilder>().addComponents(ANSWERS.map(answer => new ButtonBuilder()
    .setCustomId(`event_rsvp_${answer}`)
    .setLabel(i18n.t(`events.button.${answer}`, guildId))
    .setStyle(styles[answer])));
}

export async function sendDueReminders(client: Client, now = Date.now()): Promise<void> {
  const db = getDatabase();
  const pending: any[] = await db.find('server_events', { reminded: 0 });

  for (const row of pending) {
    const starts = new Date(row.starts_at).getTime();
    if (Number.isNaN(starts) || starts - now > REMIND_BEFORE_MS) continue;

    // Marked first, so a failing channel is not retried every minute.
    await db.update('server_events', { reminded: 1 }, { id: row.id });
    if (starts <= now) continue;

    try {
      const channel = await client.channels.fetch(row.channel_id) as TextChannel;
      const users = [...usersWith(row, 'going'), ...usersWith(row, 'maybe')].slice(0, 80);
      const time = `${Math.max(1, Math.round((starts - now) / 60_000))} min`;
      await channel.send({
        content: `${i18n.t('events.reminder', row.guild_id, { name: row.name, time })}\n${users.map(id => `<@${id}>`).join(' ')}`,
        allowedMentions: { users }
      });
    } catch (error) {
      logger.debug('serverEvents: reminder not sent', error);
    }
  }
}

let job: CronJob | null = null;

export function initEventReminders(client: Client): void {
  if (job) return;
  job = new CronJob('* * * * *', () => {
    sendDueReminders(client).catch(error => logger.error('Event reminders failed:', error as Error));
  });
  job.start();
}
