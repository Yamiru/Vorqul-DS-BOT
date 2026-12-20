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

import { Client, Events, Interaction, TextChannel, EmbedBuilder, MessageFlags } from 'discord.js';
import { GuildSettings } from '../../utils/models.js';
import { getDatabase } from '../../utils/database.js';
import { EmbedHelper } from '../../utils/embedHelper.js';
import { withLock } from '../../utils/moderation.js';
import { logger } from '../../utils/logger.js';
import { botText } from '../../utils/customTexts.js';

const event = {
  name: Events.InteractionCreate,
  execute: async (client: Client, interaction: Interaction) => {
    if (!interaction.isModalSubmit() || interaction.customId !== 'apply_submit' || !interaction.guildId) return;

    try {
      const guildId = interaction.guildId;
      const settings = await GuildSettings.findOne({ guildId });
      const appConfig: any = (settings as any)?.applications || {};

      if (!appConfig.enabled) {
        await interaction.reply({ embeds: [EmbedHelper.error(botText(guildId, 'applications.offTitle'), botText(guildId, 'applications.off'))], flags: MessageFlags.Ephemeral });
        return;
      }

      const db = getDatabase();
      const maxApps = appConfig.maxPerUser || 1;
      const questions: string[] = Array.isArray(appConfig.questions) && appConfig.questions.length > 0
        ? appConfig.questions.slice(0, 5)
        : [botText(guildId, 'applications.defaultQuestion')];

      const answers: { question: string; answer: string }[] = [];
      for (let i = 0; i < questions.length; i++) {
        const value = interaction.fields.getTextInputValue(`answer_${i}`);
        if (value !== undefined) answers.push({ question: String(questions[i]), answer: value });
      }

      // The limit check and the insert run together: two quick submits must not both pass it.
      const id = await withLock(`apply:${guildId}:${interaction.user.id}`, async () => {
        const pending = await db.find('applications', { guild_id: guildId, user_id: interaction.user.id, status: 'pending' });
        if (pending.length >= maxApps) return null;
        return db.insert('applications', {
          guild_id: guildId,
          channel_id: appConfig.channel || null,
          user_id: interaction.user.id,
          position: 'Application',
          answers,
          status: 'pending'
        });
      });
      if (id === null) {
        await interaction.reply({ embeds: [EmbedHelper.error(botText(guildId, 'applications.pendingTitle'), botText(guildId, 'applications.pending', { max: maxApps }))], flags: MessageFlags.Ephemeral });
        return;
      }

      const reviewChannelId = appConfig.reviewChannel || appConfig.channel;
      if (reviewChannelId) {
        const channel = await client.channels.fetch(reviewChannelId).catch(() => null) as TextChannel | null;
        if (channel?.isTextBased() && channel.guildId === guildId) {
          const embed = new EmbedBuilder()
            .setTitle(botText(guildId, 'applications.review.title', { id }))
            .setColor(0x3498db)
            .setDescription(botText(guildId, 'applications.review.from', { user: `<@${interaction.user.id}> (${interaction.user.tag})` }))
            .addFields(answers.slice(0, 25).map((a) => ({
              name: String(a.question).slice(0, 256) || '\u200b',
              value: String(a.answer).slice(0, 1024) || '\u200b'
            })))
            .setFooter({ text: botText(guildId, 'applications.review.footer', { id }) })
            .setTimestamp();
          await channel.send({ embeds: [embed] }).catch((err) => logger.error('apply:reviewPost failed', err));
        }
      }

      const custom = String(appConfig.successText || '').trim().slice(0, 1000);
      const successText = custom ? custom.split('{id}').join(String(id)) : botText(guildId, 'applications.sent', { id });
      await interaction.reply({ embeds: [EmbedHelper.success(botText(guildId, 'applications.sentTitle'), successText)], flags: MessageFlags.Ephemeral });
    } catch (err) {
      logger.error('applyInteraction error:', err as Error);
      try {
        if (interaction.isRepliable() && !interaction.replied && !interaction.deferred) {
          await interaction.reply({ embeds: [EmbedHelper.error('Error', botText(interaction.guildId, 'applications.failed'))], flags: MessageFlags.Ephemeral });
        }
      } catch (error) {
        logger.debug('applyInteraction: suppressed error', error);
      }
    }
  }
};

export default event;
