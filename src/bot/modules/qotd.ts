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

import { Client, EmbedBuilder, TextChannel } from 'discord.js';
import { getDatabase } from '../../utils/database.js';
import { logger } from '../../utils/logger.js';

export const QOTD_QUESTIONS = [
  'What is one small thing that made you smile today?',
  'If you could master any skill overnight, what would it be?',
  'What game, movie, or book do you wish you could experience for the first time again?',
  'Morning person or night owl — and why?',
  'What is an unpopular opinion you genuinely stand by?',
  'If you could travel anywhere in the world tomorrow, where would you go?',
  'What is the best piece of advice someone has ever given you?',
  'Which fictional universe would you want to live in?',
  'What song has been stuck in your head lately?',
  'Coffee, tea, or something else entirely?',
  'What hobby have you always wanted to try but haven\'t started yet?',
  'If you had a time machine for one day, would you go to the past or the future?',
  'What is your go-to comfort food after a long day?',
  'What is the coolest thing you\'ve built or accomplished recently?',
  'Dogs, cats, or an unusual pet?',
  'What is one goal you want to hit before the end of this year?',
  'Which season of the year is the absolute best?',
  'What is a movie everyone loves that you just couldn\'t get into?',
  'If you could have dinner with any historical figure, who would you pick?',
  'What was your favorite childhood video game or toy?',
];

export async function sendQotdForGuild(
  client: Client,
  config: { guild_id: string; channel_id: string; last_index?: number; create_thread?: boolean | number }
): Promise<boolean> {
  const guild = client.guilds.cache.get(config.guild_id);
  if (!guild) return false;

  const channel = guild.channels.cache.get(config.channel_id) as TextChannel | undefined;
  if (!channel || !('send' in channel)) return false;

  const nextIndex = ((Number(config.last_index) || 0) + 1) % QOTD_QUESTIONS.length;
  const question = QOTD_QUESTIONS[nextIndex];
  const today = new Date().toISOString().slice(0, 10);

  try {
    const msg = await channel.send({
      embeds: [
        new EmbedBuilder()
          .setColor(0x5865f2)
          .setTitle('💬 Question of the Day')
          .setDescription(question)
          .setFooter({ text: `QOTD · ${today}` }),
      ],
    });

    if (config.create_thread !== false && config.create_thread !== 0 && 'startThread' in msg) {
      await msg.startThread({ name: `QOTD - ${today}`, autoArchiveDuration: 1440 }).catch(() => {});
    }

    await getDatabase().update(
      'qotd_configs',
      { last_sent_date: today, last_index: nextIndex },
      { guild_id: config.guild_id }
    );
    return true;
  } catch (error) {
    logger.debug(`qotd: failed for guild ${config.guild_id}`, error);
    return false;
  }
}

let qotdTimer: NodeJS.Timeout | null = null;

export function startQotdScheduler(client: Client): void {
  if (qotdTimer) return;

  const tick = async () => {
    try {
      const now = new Date();
      const today = now.toISOString().slice(0, 10);
      const currentHour = now.getUTCHours();

      const configs = await getDatabase().find<any>('qotd_configs', { enabled: 1 });
      for (const cfg of configs) {
        if (cfg.last_sent_date === today) continue;
        if (Number(cfg.hour ?? 12) > currentHour) continue;
        await sendQotdForGuild(client, cfg);
      }
    } catch (error) {
      logger.debug('qotd: scheduler error', error);
    }
  };

  qotdTimer = setInterval(tick, 15 * 60_000);
  qotdTimer.unref?.();
}

export function stopQotdScheduler(): void {
  if (qotdTimer) {
    clearInterval(qotdTimer);
    qotdTimer = null;
  }
}
