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

import { Client } from 'discord.js';
import {
  recordMessage,
  recordJoin,
  recordLeave,
  recordCommand,
  recordVoiceMinutes
} from '../modules/statsTracker.js';
import { recordQuest, touchStreak } from '../modules/activity.js';
import { logger } from '../../utils/logger.js';

const voiceJoins = new Map<string, number>();

export default function statsCollector(client: Client): void {
  client.on('messageCreate', (message: any) => {
    try {
      if (!message.guild || message.author?.bot) return;
      const ch = message.channel;
      recordMessage(message.guild.id, ch.id, ch.name || '', message.author.id, message.author.username || '');
      void recordQuest(message.guild.id, message.author.id, ['messages', 'messages_weekly']);
      void touchStreak(message.guild.id, message.author.id);
    } catch (error) {
        logger.debug('statsCollector: suppressed error', error);
      }
  });

  client.on('messageReactionAdd', (reaction: any, user: any) => {
    const guildId = reaction.message?.guildId;
    if (guildId && !user.bot) void recordQuest(guildId, user.id, ['reactions']);
  });

  client.on('guildMemberAdd', (member: any) => {
    try {
      if (member.guild) recordJoin(member.guild.id);
    } catch (error) {
      logger.debug('statsCollector: suppressed error', error);
    }
  });

  client.on('guildMemberRemove', (member: any) => {
    try {
      if (member.guild) recordLeave(member.guild.id);
    } catch (error) {
      logger.debug('statsCollector: suppressed error', error);
    }
  });

  client.on('interactionCreate', (interaction: any) => {
    try {
      if (interaction.isChatInputCommand?.() && interaction.guildId) {
        recordCommand(interaction.guildId, interaction.commandName);
        void recordQuest(interaction.guildId, interaction.user.id, ['commands']);
      }
    } catch (error) {
        logger.debug('statsCollector: suppressed error', error);
      }
  });

  client.on('voiceStateUpdate', (oldState: any, newState: any) => {
    try {
      const guildId = (newState.guild || oldState.guild)?.id;
      const userId = newState.id || oldState.id;
      if (!guildId || !userId) return;
      const key = `${guildId}|${userId}`;
      const wasIn = !!oldState.channelId;
      const isIn = !!newState.channelId;

      const record = (start: number) => {
        const minutes = Math.round((Date.now() - start) / 60000);
        recordVoiceMinutes(guildId, minutes);
        void recordQuest(guildId, userId, ['voice', 'voice_weekly'], minutes);
      };

      if (!wasIn && isIn) {
        voiceJoins.set(key, Date.now());
      } else if (wasIn && !isIn) {
        const start = voiceJoins.get(key);
        if (start) { record(start); voiceJoins.delete(key); }
      } else if (wasIn && isIn && oldState.channelId !== newState.channelId) {
        const start = voiceJoins.get(key);
        if (start) record(start);
        voiceJoins.set(key, Date.now());
      }
    } catch (error) {
        logger.debug('statsCollector: suppressed error', error);
      }
  });
}
