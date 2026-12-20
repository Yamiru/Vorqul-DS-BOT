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

import { Client, TextChannel } from 'discord.js';
import { CronJob } from 'cron';
import { logger } from '../../utils/logger.js';
import { getDatabase } from '../../utils/database.js';
import { EmbedHelper } from '../../utils/embedHelper.js';

class ReminderScheduler {
  private client: Client;
  private job: CronJob;

  constructor(client: Client) {
    this.client = client;
    this.job = new CronJob('* * * * *', () => {
      this.checkReminders().catch((err) => logger.error('Reminder check failed:', err as Error));
    });
  }

  start(): void {
    this.job.start();
    logger.info('Reminder scheduler started');
  }

  private running = false;

  private async checkReminders(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const db = getDatabase();
      const pending: any[] = await db.find('reminders', { sent: 0 });
      const now = Date.now();

      for (const reminder of pending) {
        if (!reminder.remind_at) continue;
        const dueAt = new Date(reminder.remind_at).getTime();
        if (Number.isNaN(dueAt) || dueAt > now) continue;

        // Keep the reminder when delivery failed for a transient reason, so it is retried next minute.
        if (await this.sendReminder(reminder)) {
          await db.delete('reminders', { id: reminder.id });
        }
      }
    } finally {
      this.running = false;
    }
  }

  /** true = delivered or can never be delivered (drop it), false = retry later. */
  private async sendReminder(reminder: any): Promise<boolean> {
    try {
      const channel = (this.client.channels.cache.get(reminder.channel_id) ??
        (await this.client.channels.fetch(reminder.channel_id).catch((error: any) => {
          if (error?.code === 10003 || error?.code === 50001) return null;
          throw error;
        }))) as TextChannel | null | undefined;

      if (!channel?.isTextBased()) {
        logger.warn(`Reminder channel not found: ${reminder.channel_id}`);
        return true;
      }

      const createdAt = reminder.created_at ? new Date(reminder.created_at) : new Date();
      const embed = EmbedHelper.info('⏰ Reminder', reminder.message).setFooter({
        text: `Reminder set at ${createdAt.toLocaleString()}`
      });

      await channel.send({
        content: `<@${reminder.user_id}>`,
        embeds: [embed],
        allowedMentions: { users: [String(reminder.user_id)] }
      });
      return true;
    } catch (error) {
      logger.error('Error sending reminder:', error as Error);
      // Permission/unknown-channel errors never heal on their own: drop instead of retrying every minute.
      return [10003, 50001, 50013].includes((error as any)?.code);
    }
  }
}

let scheduler: ReminderScheduler | null = null;

export function initReminderScheduler(client: Client): void {
  if (scheduler) return;
  scheduler = new ReminderScheduler(client);
  scheduler.start();
}

export default ReminderScheduler;
