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
import { GuildSettings } from '../../utils/models.js';
import { getDatabase } from '../../utils/database.js';
import { buildConfiguredMessage } from '../../utils/messageRender.js';
import { suppress } from '../../utils/suppress.js';
import { addSafeRole } from '../../utils/helpers.js';

interface BirthdayRow { guild_id: string; user_id: string; day: number; month: number; year?: number | null; }
interface ActiveRow { guild_id: string; user_id: string; role_id: string; date: string; }
interface TimezoneRow { guild_id: string; user_id: string; timezone: string; }

export class BirthdayScheduler {
  private client: Client;
  private job: CronJob;
  private announced = new Set<string>();

  constructor(client: Client) {
    this.client = client;

    this.job = new CronJob('0 * * * *', () => {
      this.run().catch(err => logger.error('Birthday run failed:', err as Error));
    });
  }

  start(): void {
    this.job.start();
    logger.info('Birthday scheduler started');
  }

  stop(): void {
    this.job.stop();
  }

  private localParts(now: Date, tz: string): { year: number; month: number; day: number; hour: number; dateKey: string } {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        hour12: false,
      }).formatToParts(now);
      const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value || '0', 10);
      const year = get('year');
      const month = get('month');
      const day = get('day');
      const hour = get('hour') % 24;
      return { year, month, day, hour, dateKey: `${year}-${month}-${day}` };
    } catch {
      const year = now.getUTCFullYear();
      const month = now.getUTCMonth() + 1;
      const day = now.getUTCDate();
      const hour = now.getUTCHours();
      return { year, month, day, hour, dateKey: `${year}-${month}-${day}` };
    }
  }

  async run(): Promise<void> {
    const db = getDatabase();
    const now = new Date();
    const currentYear = String(now.getUTCFullYear());
    for (const key of this.announced) {
      if (!key.endsWith(`:${currentYear}`)) this.announced.delete(key);
    }
    if (this.announced.size > 50_000) this.announced.clear();
    const tzRows = await db.find<TimezoneRow>('user_timezones', {});
    const tzMap = new Map<string, string>();
    for (const tz of tzRows) {
      if (tz.guild_id && tz.user_id && tz.timezone) {
        tzMap.set(`${tz.guild_id}:${tz.user_id}`, tz.timezone);
      }
    }

    const active = await db.find<ActiveRow>('birthday_active', {});
    for (const a of active) {
      const userTz = tzMap.get(`${a.guild_id}:${a.user_id}`) || 'UTC';
      const localToday = this.localParts(now, userTz).dateKey;
      if (a.date === localToday) continue;
      try {
        const guild = this.client.guilds.cache.get(a.guild_id);
        const member = guild ? await guild.members.fetch(a.user_id).catch(() => null) : null;
        if (member && a.role_id && member.roles.cache.has(a.role_id)) {
          await member.roles.remove(a.role_id).catch(suppress('birthdayScheduler'));
        }
      } catch (error) {
          logger.debug('birthdayScheduler: suppressed error', error);
        }
      await db.delete('birthday_active', { guild_id: a.guild_id, user_id: a.user_id });
    }

    for (const guild of this.client.guilds.cache.values()) {
      const settings = await GuildSettings.findOne({ guildId: guild.id });
      const cfg: any = (settings as any)?.birthday;
      if (!cfg || cfg.enabled !== true || !cfg.channel) continue;

      const channel = guild.channels.cache.get(cfg.channel) as TextChannel | undefined;
      if (!channel || typeof channel.send !== 'function') continue;

      const rows = await db.find<BirthdayRow>('birthdays', { guild_id: guild.id });

      for (const r of rows) {
        const userTz = tzMap.get(`${guild.id}:${r.user_id}`) || 'UTC';
        const local = this.localParts(now, userTz);
        if (r.day !== local.day || r.month !== local.month || local.hour !== 8) continue;

        const onceKey = `${guild.id}:${r.user_id}:${local.year}`;
        if (this.announced.has(onceKey)) continue;

        const member = await guild.members.fetch(r.user_id).catch(() => null);
        if (!member) continue;

        this.announced.add(onceKey);

        const age = r.year ? local.year - r.year : null;
        const vars = {
          user: member.toString(),
          username: member.user.username,
          server: guild.name,
          age: age != null ? String(age) : '',
          avatar: member.user.displayAvatarURL({ size: 256 }),
        };

        const rendered = buildConfiguredMessage(
          cfg.useEmbed ? 'embed' : 'plain',
          { content: cfg.message, message: cfg.message, description: cfg.message, color: cfg.color, title: cfg.title, image: cfg.image, footer: cfg.footer, thumbnail: '{avatar}' },
          vars,
          { plainText: cfg.message || '🎉 Happy birthday {user}! 🎂', description: cfg.message, color: 0xfee75c }
        );

        const opts: any = {};
        if (rendered.content) opts.content = rendered.content;
        if (rendered.embeds) opts.embeds = rendered.embeds;
        if (!opts.content && !opts.embeds) opts.content = `🎉 Happy birthday ${member}! 🎂`;
        await channel.send(opts).catch(suppress('birthdayScheduler'));

        if (cfg.role) {
          try {
            await addSafeRole(member, cfg.role);
            await db.upsert('birthday_active', { guild_id: guild.id, user_id: r.user_id, role_id: cfg.role, date: local.dateKey }, ['guild_id', 'user_id']);
          } catch (error) {
              logger.debug('birthdayScheduler: suppressed error', error);
            }
        }
      }
    }
  }
}

export function initBirthdayScheduler(client: Client): BirthdayScheduler {
  const scheduler = new BirthdayScheduler(client);
  scheduler.start();
  return scheduler;
}
